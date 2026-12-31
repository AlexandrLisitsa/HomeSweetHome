"""
Read a meter dial from photographs: align, crop, infer, assemble, confirm, gate.

    python -m service.reader --config config.json --meter gas a.jpg b.jpg

No HTTP and no globals live here. `app.py` owns the routes; this module owns the
arithmetic, so every step is reachable from a test that hands it a JPEG off disk
and never touches the network.

---------------------------------------------------------------------------
Why a digit CNN and not an OCR engine

A mechanical drum caught between positions is not a character. Tesseract and the
general OCR engines are trained on type, so a drum halfway between 6 and 7 comes
back as a confident 6, a confident 7, or nothing -- and it is precisely those
frames that decide whether the reading is right, because on an 8-drum index the
last drum is mid-transition most of the time.

jomjol's `dig-class100` models answer the question the drum actually poses. They
emit 100 classes, one per tenth, so that half-rolled drum reads 6.4 and the
fraction is signal rather than noise. `dig-class11` answers 0-9 plus an explicit
"cannot tell", which is also useful, just coarser. Both are supported below and
the choice is a filename in the config.

---------------------------------------------------------------------------
The carry rule and the gate live next door

`assemble()` and `gate()` are in digits.py, which imports nothing third-party.
That is deliberate: they are the two functions whose failure mode is
irreversible -- a misread that comes out as a DECREASE is taken by Home
Assistant as a meter reset, and correcting the value afterwards does not repair
it -- so they must be testable without OpenCV, numpy or a TFLite runtime
installed. digits.py carries the reasoning; this file only imports them.

---------------------------------------------------------------------------
Alignment

Every ROI is a fixed rectangle, which assumes the camera has not moved. It will
have. `align()` matches ORB features against a stored reference frame and warps
the new frame back onto it, so a nudged bracket costs nothing until it moves
far enough that the dial leaves the frame.

If alignment is enabled and fails, the default is to REJECT rather than fall
back to raw coordinates. Reading the wrong rectangles produces a confident
wrong number, which is worse than no number at all.
"""

from __future__ import annotations

import argparse
import json
import math
import os
import sys
import time

import cv2
import numpy as np

# The arithmetic lives in digits.py, which imports nothing third-party, so the
# tests that guard the irreversible failures run on a bare workstation.
from .digits import (LAST_DOWN_MARGIN, align_gate, assemble,  # noqa: F401  (re-exported)
                     check_upper_phase, circular_diff, confirm_samples, gate,
                     reported_decimals, resolve, truncate)


# ---------------------------------------------------------------------------
# TFLite runtime.
#
# Google renamed TFLite to LiteRT, so the import path depends on which package
# the image ended up with. Try them in order of preference and smallest first;
# full tensorflow works but is a ~600 MB dependency for a 200 KB model.
# ---------------------------------------------------------------------------

def _interpreter_class():
    try:
        from ai_edge_litert.interpreter import Interpreter
        return Interpreter
    except ImportError:
        pass
    try:
        from tflite_runtime.interpreter import Interpreter
        return Interpreter
    except ImportError:
        pass
    try:
        from tensorflow.lite import Interpreter
        return Interpreter
    except ImportError as exc:
        raise RuntimeError(
            "No TFLite runtime found. Install one of: ai-edge-litert, "
            "tflite-runtime, tensorflow"
        ) from exc


# ---------------------------------------------------------------------------
# Decode and orient
# ---------------------------------------------------------------------------

def decode(jpeg_bytes):
    img = cv2.imdecode(np.frombuffer(jpeg_bytes, np.uint8), cv2.IMREAD_COLOR)
    if img is None:
        raise ValueError("not a decodable image")
    return img


_FLIPS = {"horizontal": 1, "vertical": 0, "both": -1}
_ROTATIONS = {
    90: cv2.ROTATE_90_CLOCKWISE,
    180: cv2.ROTATE_180,
    270: cv2.ROTATE_90_COUNTERCLOCKWISE,
}


def transform(img, cfg):
    """Un-mirror and rotate a frame into reading orientation. Flip, then rotate.

    A mirrored image breaks this pipeline twice over rather than once:

      * the digits are mirrored, and the networks were trained on real drums.
        Only 0, 1 and 8 survive a mirror; 2, 4, 6, 9 become shapes the model has
        never seen and will guess at confidently.

      * the ORDER reverses. The leftmost drum becomes the rightmost, so the
        number assembles backwards -- and digits.resolve() decides each drum
        against the one to its RIGHT, so the carry rule runs the wrong way too.

    Fixed here rather than in the firmware, because this is the one place it
    can be written down, tested and kept in git, and a camera on a bracket may
    well end up rotated. `transform` is null by default, which costs nothing
    when the frame is already the right way up.

    Everything downstream lives in this corrected space: the alignment
    reference and the ROI coordinates. There is no second
    orientation anywhere in the system to get confused about.
    """
    if not cfg:
        return img

    flip = (cfg.get("flip") or "none").lower()
    if flip in _FLIPS:
        img = cv2.flip(img, _FLIPS[flip])
    elif flip != "none":
        raise ValueError("transform.flip %r: expected one of none, %s"
                         % (flip, ", ".join(sorted(_FLIPS))))

    rotate = int(cfg.get("rotate") or 0) % 360
    if rotate:
        if rotate not in _ROTATIONS:
            raise ValueError("transform.rotate %r: expected 0, 90, 180 or 270"
                             % rotate)
        img = cv2.rotate(img, _ROTATIONS[rotate])

    # Fine levelling, separate from `rotate` because it answers a different
    # question. `rotate` is "the camera is mounted sideways" and turns the
    # canvas; `deskew` is "the row of drums is not level in the frame" and
    # keeps it.
    #
    # This matters more than it sounds. Every ROI is an axis-aligned rectangle,
    # so a tilted strip cannot be fitted by any set of them -- a box wide enough
    # to hold a drum at the left is too high for the drum at the right. On the
    # first real frame off this meter the row ran about 3.5 degrees out of
    # level, which put every drum's digit at a different height inside its box,
    # and the model reads height as PHASE: the same digit sitting low reads as
    # "not yet arrived", a fifth of a turn short. It came back uniformly 0.2-0.4
    # low across all eight drums, which looks like a calibration error and is
    # really just a crooked photograph.
    #
    # Positive is counter-clockwise. Level the strip here, then draw the boxes.
    deskew = float(cfg.get("deskew") or 0.0)
    if deskew:
        if not -45.0 <= deskew <= 45.0:
            raise ValueError("transform.deskew %r: expected -45 to 45 degrees; "
                             "use rotate for quarter turns" % deskew)
        h, w = img.shape[:2]
        matrix = cv2.getRotationMatrix2D((w / 2.0, h / 2.0), deskew, 1.0)
        img = cv2.warpAffine(img, matrix, (w, h), flags=cv2.INTER_CUBIC,
                             borderMode=cv2.BORDER_REPLICATE)

    return img


# ---------------------------------------------------------------------------
# Alignment
# ---------------------------------------------------------------------------

def _roi_exclude_mask(shape, rois, pad_x=20, pad_y=30):
    """Mask out the moving drum strip on the reference frame for ORB.

    The digits inside the window change as gas is burned, while the printed
    housing around them stays rigid. Excluding the drum strip keeps ORB
    matching on fixed landmarks instead of stale numbers from ref.jpg.
    """
    if not rois:
        return None
    h, w = shape[:2]
    mask = np.full((h, w), 255, dtype=np.uint8)
    x1 = max(0, min(int(r["x"]) for r in rois) - pad_x)
    y1 = max(0, min(int(r["y"]) for r in rois) - pad_y)
    x2 = min(w, max(int(r["x"]) + int(r["w"]) for r in rois) + pad_x)
    y2 = min(h, max(int(r["y"]) + int(r["h"]) for r in rois) + pad_y)
    if x2 > x1 and y2 > y1:
        mask[y1:y2, x1:x2] = 0
    return mask


def _align_mask(shape, rois, align_cfg):
    """Build the ORB reference mask from `mask_rois` and `mask_regions`."""
    if not align_cfg:
        return None
    h, w = shape[:2]
    mask = (_roi_exclude_mask(shape, rois)
            if align_cfg.get("mask_rois") else None)
    regions = align_cfg.get("mask_regions") or []
    if regions:
        if mask is None:
            mask = np.full((h, w), 255, dtype=np.uint8)
        for r in regions:
            x1 = max(0, int(r["x"]))
            y1 = max(0, int(r["y"]))
            x2 = min(w, int(r["x"]) + int(r["w"]))
            y2 = min(h, int(r["y"]) + int(r["h"]))
            if x2 > x1 and y2 > y1:
                mask[y1:y2, x1:x2] = 0
    return mask


def align(img, ref, min_matches=12, max_features=2000, mask=None,
          mask_query=False, rois=None, refine_cfg=None):
    """Warp `img` onto `ref` using ORB features. Returns (warped, info)."""
    g1 = cv2.cvtColor(ref, cv2.COLOR_BGR2GRAY)
    g2 = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)

    orb = cv2.ORB_create(max_features)
    k1, d1 = orb.detectAndCompute(g1, mask)
    k2, d2 = orb.detectAndCompute(
        g2, mask if (mask_query and mask is not None) else None)
    if d1 is None or d2 is None or len(k1) < min_matches or len(k2) < min_matches:
        return None, {"ok": False, "reason": "too few features"}

    matcher = cv2.BFMatcher(cv2.NORM_HAMMING, crossCheck=True)
    matches = sorted(matcher.match(d2, d1), key=lambda m: m.distance)
    if len(matches) < min_matches:
        return None, {"ok": False, "reason": "too few matches",
                      "matches": len(matches)}

    src = np.float32([k2[m.queryIdx].pt for m in matches]).reshape(-1, 1, 2)
    dst = np.float32([k1[m.trainIdx].pt for m in matches]).reshape(-1, 1, 2)

    # Partial affine: translation, rotation and uniform scale. A full homography
    # has the freedom to fold a flat dial into a trapezoid on a bad match set,
    # and a camera on a bracket does not need that freedom.
    matrix, inliers = cv2.estimateAffinePartial2D(
        src, dst, method=cv2.RANSAC, ransacReprojThreshold=3.0
    )
    if matrix is None:
        return None, {"ok": False, "reason": "no transform"}

    in_mask = inliers.ravel().astype(bool) if inliers is not None else np.zeros(len(matches), dtype=bool)
    n_in = int(in_mask.sum())
    if n_in < min_matches:
        return None, {"ok": False, "reason": "too few inliers", "inliers": n_in}

    scale = math.hypot(float(matrix[0, 0]), float(matrix[1, 0]))
    s_in = src[in_mask].reshape(-1, 2)
    d_in = dst[in_mask].reshape(-1, 2)
    pred = (s_in @ matrix[:, :2].T) + matrix[:, 2]
    reproj_rmse = float(np.sqrt(np.mean(np.sum((pred - d_in) ** 2, axis=1))))
    span_x = float(d_in[:, 0].max() - d_in[:, 0].min())
    span_y = float(d_in[:, 1].max() - d_in[:, 1].min())

    h, w = ref.shape[:2]
    refine_info = None
    if refine_cfg:
        rx = max(0, int(refine_cfg["x"]))
        ry = max(0, int(refine_cfg["y"]))
        rx2 = min(w, rx + int(refine_cfg["w"]))
        ry2 = min(h, ry + int(refine_cfg["h"]))
        rw, rh = rx2 - rx, ry2 - ry
        pad = int(refine_cfg.get("search_px", 20))
        tmpl = g1[ry:ry2, rx:rx2]
        wg = cv2.warpAffine(g2, matrix, (w, h), flags=cv2.INTER_LINEAR,
                            borderMode=cv2.BORDER_REPLICATE)
        sx1, sy1 = max(0, rx - pad), max(0, ry - pad)
        sx2, sy2 = min(w, rx2 + pad), min(h, ry2 + pad)
        search = wg[sy1:sy2, sx1:sx2]
        if (rw > 0 and rh > 0 and tmpl.size > 0
                and search.shape[0] >= tmpl.shape[0]
                and search.shape[1] >= tmpl.shape[1]):
            res = cv2.matchTemplate(search, tmpl, cv2.TM_CCOEFF_NORMED)
            _, maxv, _, maxl = cv2.minMaxLoc(res)
            score = float(maxv) if math.isfinite(float(maxv)) else 0.0
            fx = float((rx - sx1) - maxl[0])
            fy = float((ry - sy1) - maxl[1])
            matrix = matrix.copy()
            matrix[0, 2] += fx
            matrix[1, 2] += fy
            refine_info = {
                "refine_score": round(score, 3),
                "refine_dx": round(fx, 1),
                "refine_dy": round(fy, 1),
            }
        else:
            refine_info = {
                "refine_score": None,
                "refine_dx": None,
                "refine_dy": None,
            }

    warped = cv2.warpAffine(img, matrix, (w, h), flags=cv2.INTER_LINEAR,
                            borderMode=cv2.BORDER_REPLICATE)
    dx, dy = float(matrix[0, 2]), float(matrix[1, 2])
    rot = math.degrees(math.atan2(float(matrix[1, 0]), float(matrix[0, 0])))
    info = {
        "ok": True,
        "inliers": n_in,
        "matches": len(matches),
        "dx": round(dx, 1),
        "dy": round(dy, 1),
        "rotation_deg": round(rot, 2),
        "scale": round(scale, 4),
        "reproj_rmse": round(reproj_rmse, 2),
        "inlier_span": [round(span_x), round(span_y)],
    }
    if refine_info is not None:
        info.update(refine_info)
    if rois:
        minv = cv2.invertAffineTransform(matrix)
        ih, iw = img.shape[:2]
        max_oob = 0.0
        for r in rois:
            x1, y1 = float(r["x"]), float(r["y"])
            x2, y2 = x1 + float(r["w"]), y1 + float(r["h"])
            pts = np.array([[x1, y1], [x2, y1], [x1, y2], [x2, y2]], dtype=np.float32)
            orig = (pts @ minv[:, :2].T) + minv[:, 2]
            oob = max(0.0, float(-orig[:, 0].min()), float(orig[:, 0].max() - iw),
                      float(-orig[:, 1].min()), float(orig[:, 1].max() - ih))
            if oob > max_oob:
                max_oob = oob
        info["roi_oob_px"] = round(max_oob, 1)
    return warped, info


def crop(img, roi):
    h, w = img.shape[:2]
    x = max(0, int(roi["x"]))
    y = max(0, int(roi["y"]))
    x2 = min(w, x + int(roi["w"]))
    y2 = min(h, y + int(roi["h"]))
    if x2 <= x or y2 <= y:
        raise ValueError("ROI %r lies outside the %dx%d frame" % (roi, w, h))
    return img[y:y2, x:x2]


def preprocess_roi(bgr, mode=None):
    """Optional per-ROI contrast normalization before model inference.

    `row_normalize` removes vertical illumination gradients (for example, a
    bezel shadow cast by low-mounted LEDs across the bottom half of a drum)
    by estimating row-wise background (p15) and foreground (p97), smoothing
    them vertically across ~27% of the ROI height, and stretching each row
    into [15..225]. Clamping the span floor at 35 avoids amplifying sensor
    noise on fogged, blank, or unlit frames.
    """
    if mode is None or mode == "" or mode == "none":
        return bgr
    if mode != "row_normalize":
        raise ValueError("preprocess %r: expected none or row_normalize" % (mode,))
    gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY).astype(np.float32)
    h = gray.shape[0]
    k = max(15, int(round(h * 0.27)) | 1)
    bg = np.percentile(gray, 15, axis=1).astype(np.float32).reshape(-1, 1)
    fg = np.percentile(gray, 97, axis=1).astype(np.float32).reshape(-1, 1)
    bg_s = cv2.GaussianBlur(bg, (1, k), 0)
    fg_s = cv2.GaussianBlur(fg, (1, k), 0)
    span = np.maximum(fg_s - bg_s, 35.0)
    norm = np.clip((gray - bg_s) / span, 0.0, 1.0) * 210.0 + 15.0
    return cv2.cvtColor(norm.astype(np.uint8), cv2.COLOR_GRAY2BGR)


def check_roi_quality(raw_patches, cfg):
    """Reject blurry, dark, or glared ROI crops before running inference.

    Returns (ok, reason, info). Always evaluated on raw BGR crops prior to
    `preprocess_roi`, which would otherwise mask lighting collapse.
    """
    if not cfg:
        return True, None, None
    laps, means, highs, lows = [], [], [], []
    for bgr in raw_patches:
        g = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
        laps.append(round(float(cv2.Laplacian(g, cv2.CV_64F).var()), 1))
        means.append(round(float(g.mean()), 1))
        highs.append(round(float(np.mean(g >= 250)), 4))
        lows.append(round(float(np.mean(g <= 15)), 4))

    qinfo = {
        "ok": True,
        "laplacian_var": laps,
        "mean": means,
        "clip_high": highs,
        "clip_low": lows,
    }
    min_lap = cfg.get("min_laplacian_var")
    min_mean = cfg.get("min_mean")
    max_mean = cfg.get("max_mean")
    max_hi = cfg.get("max_clip_high")
    max_lo = cfg.get("max_clip_low")

    for i in range(len(raw_patches)):
        if min_lap is not None and laps[i] < float(min_lap):
            qinfo["ok"] = False
            return False, "quality: drum %d blur (laplacian %.1f < %.1f)" % (
                i, laps[i], float(min_lap)), qinfo
        if min_mean is not None and means[i] < float(min_mean):
            qinfo["ok"] = False
            return False, "quality: drum %d too dark (mean %.1f < %.1f)" % (
                i, means[i], float(min_mean)), qinfo
        if max_mean is not None and means[i] > float(max_mean):
            qinfo["ok"] = False
            return False, "quality: drum %d too bright (mean %.1f > %.1f)" % (
                i, means[i], float(max_mean)), qinfo
        if max_hi is not None and highs[i] > float(max_hi):
            qinfo["ok"] = False
            return False, "quality: drum %d glare (clip_high %.3f > %.3f)" % (
                i, highs[i], float(max_hi)), qinfo
        if max_lo is not None and lows[i] > float(max_lo):
            qinfo["ok"] = False
            return False, "quality: drum %d dark clip (clip_low %.3f > %.3f)" % (
                i, lows[i], float(max_lo)), qinfo
    return True, None, qinfo


# ---------------------------------------------------------------------------
# The model
# ---------------------------------------------------------------------------

class DigitModel:
    """One tflite digit classifier, told apart by its filename.

    Input geometry and dtype are read off the interpreter rather than
    hardcoded, because jomjol's families differ (32x20 for the class models,
    32x32 for some others) and a silently mis-sized crop is a silently wrong
    reading.
    """

    def __init__(self, path):
        self.path = path
        name = os.path.basename(path).lower()
        if "class100" in name:
            self.kind = "class100"
        elif "class11" in name:
            self.kind = "class11"
        elif "cont" in name:
            self.kind = "cont"
        else:
            raise ValueError(
                "cannot tell the model family from %r -- expected class100, "
                "class11 or cont in the filename" % name
            )

        self.interp = _interpreter_class()(model_path=path)
        self.interp.allocate_tensors()
        self.inp = self.interp.get_input_details()[0]
        self.out = self.interp.get_output_details()[0]
        _, self.height, self.width, _ = self.inp["shape"]

        # Refuse a model whose output does not match what predict() knows how
        # to decode. Without this the mismatch is silent: a decoder reading two
        # values out of a ten-value tensor returns a number, and a wrong number
        # from a confident-looking pipeline is the worst failure this service
        # has. dig-cont in particular emits 10, not the sin/cos pair its name
        # suggests -- which is exactly how this check earned its place.
        expected = {"class100": 100, "class11": 11, "cont": 10}[self.kind]
        self.outputs = int(self.out["shape"][-1])
        if self.outputs != expected:
            raise ValueError(
                "%s looks like a %s model but emits %d outputs, not %d -- "
                "refusing rather than guessing at the decoding"
                % (name, self.kind, self.outputs, expected)
            )

    def predict(self, bgr):
        """Return (value in [0,10), confidence in [0,1]).

        For class11 an "unreadable" answer comes back as (None, confidence).
        """
        rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
        resized = cv2.resize(rgb, (int(self.width), int(self.height)),
                             interpolation=cv2.INTER_AREA)

        if self.inp["dtype"] == np.float32:
            data = resized.astype(np.float32)
            # jomjol's networks are trained on raw 0-255 floats, not 0-1.
            arr = np.expand_dims(data, 0)
        else:
            scale, zero = self.inp["quantization"]
            arr = resized.astype(np.float32)
            if scale:
                arr = arr / scale + zero
            arr = np.expand_dims(arr.astype(self.inp["dtype"]), 0)

        self.interp.set_tensor(self.inp["index"], arr)
        self.interp.invoke()
        raw = self.interp.get_tensor(self.out["index"])[0].astype(np.float32)

        if self.out["dtype"] != np.float32:
            scale, zero = self.out["quantization"]
            if scale:
                raw = (raw - zero) * scale

        probs = _softmax_if_needed(raw)

        if self.kind == "cont":
            # Ten outputs, one per digit, decoded as a CIRCULAR mean rather than
            # an argmax -- a drum is a wheel, so 9 and 0 are neighbours and
            # averaging them on a line would give 4.5 instead of 9.5.
            #
            # The resultant length falls out as a real confidence: 1 means the
            # distribution is concentrated, 0 means it is spread all the way
            # round and the model has no idea.
            #
            # Inferred from the output shape, not read off jomjol's decoder. If
            # a cont model reads consistently wrong while class100 reads right,
            # this is the first place to look -- which is why class100 is the
            # documented default and this is the alternative.
            x = sum(float(p) * math.cos(2 * math.pi * i / 10.0)
                    for i, p in enumerate(probs))
            y = sum(float(p) * math.sin(2 * math.pi * i / 10.0)
                    for i, p in enumerate(probs))
            value = (math.atan2(y, x) / (2 * math.pi) * 10.0) % 10.0
            return value, min(math.hypot(x, y), 1.0)
        idx = int(np.argmax(probs))

        if self.kind == "class11":
            if idx == 10:
                return None, float(probs[idx])
            return float(idx), float(probs[idx])

        # class100: neighbouring classes are neighbouring drum positions, and
        # class 99 touches class 0. A frame whose mass is split between 99 and 0
        # is a confident reading of "just about to roll over", so confidence is
        # summed over a small circular window rather than taken from one bin.
        window = 2
        conf = float(sum(probs[(idx + k) % 100] for k in range(-window, window + 1)))
        return idx / 10.0, min(conf, 1.0)


def _softmax_if_needed(vec):
    total = float(vec.sum())
    if 0.99 <= total <= 1.01 and float(vec.min()) >= 0.0:
        return vec  # already a distribution
    shifted = vec - vec.max()
    exp = np.exp(shifted)
    return exp / exp.sum()


def to_jpeg(img, quality=85):
    ok, buf = cv2.imencode(".jpg", img, [int(cv2.IMWRITE_JPEG_QUALITY), quality])
    if not ok:
        raise RuntimeError("jpeg encode failed")
    return buf.tobytes()


# ---------------------------------------------------------------------------
# The whole read
# ---------------------------------------------------------------------------

class ModelCache(dict):
    """Interpreters are expensive to build and cheap to keep."""

    def get_model(self, path):
        if path not in self:
            self[path] = DigitModel(path)
        return self[path]


def read_once(meter, models, image_bytes, prevalue=None):
    """Interpret ONE frame. No confirmation, no gate.

    Everything up to and including a number: transform, align, crop, infer,
    assemble. Whether to believe that number is `read()`'s business, because
    that decision needs several frames and this one has seen one.
    """
    started = time.time()
    result = {
        # `value` is what Home Assistant is asked to believe and every guard
        # judges; `dial` is the whole index the drums showed. They differ
        # whenever report_decimals stops short of the dial -- see
        # digits.truncate().
        "value": None,
        "dial": None,
        "accepted": False,
        "reason": None,
        "digits": None,
        "raw": None,
        "prevalue": prevalue,
        "delta": None,
        "align": None,
        "confidence": None,
        "captured_at": time.strftime("%Y-%m-%dT%H:%M:%S%z"),
        "duration_ms": None,
    }
    # The bytes exactly as the camera sent them, for the archive. Re-encoding
    # the decoded frame would cost a generation of JPEG loss, and archiving it
    # AFTER transform() and the warp would hand anything that re-reads the
    # frame later an image that gets rotated a second time.
    result["_jpeg"] = image_bytes

    # Corrected before anything else looks at it, so the reference frame and
    # the ROI coordinates share one orientation.
    img = transform(decode(image_bytes), meter.get("transform"))
    result["frame_size"] = [int(img.shape[1]), int(img.shape[0])]

    align_cfg = meter.get("align") or {}
    if align_cfg.get("enabled"):
        ref_path = align_cfg.get("reference")
        ref = cv2.imread(ref_path) if ref_path else None
        if ref is None:
            # No reference is a refusal, never a fallback to raw coordinates.
            # Every ROI is a pixel rectangle in the reference's space; read
            # against an unaligned frame they give a confident wrong number,
            # which is worse than none.
            result["align"] = {"ok": False,
                               "reason": "reference missing or unreadable"}
            if align_cfg.get("on_failure", "reject") == "reject":
                result["reason"] = ("align: reference missing or unreadable at %s"
                                    % ref_path)
                return _finish(result, started, img)
        else:
            mask = _align_mask(ref.shape, meter.get("rois"), align_cfg)
            warped, info = align(
                img, ref, align_cfg.get("min_matches", 12),
                mask=mask,
                mask_query=bool(align_cfg.get("mask_query", False)),
                rois=meter.get("rois"),
                refine_cfg=align_cfg.get("refine"),
            )
            result["align"] = info

            # Producing a transform and producing a TRUSTWORTHY one are
            # different bars. A frame can match on 21 of 147 features, warp
            # 800 px, and arrive sharp, confident and completely wrong -- see
            # align_gate's docstring.
            ok, why = align_gate(info, align_cfg)
            if not ok:
                info["ok"] = False
                info["reason"] = why
                if align_cfg.get("on_failure", "reject") == "reject":
                    result["reason"] = "align: %s" % why
                    return _finish(result, started, img)
            if warped is not None:
                img = warped

    rois = meter.get("rois") or []
    if not rois:
        result["reason"] = "no ROIs configured"
        return _finish(result, started, img)

    raw_patches = [crop(img, roi) for roi in rois]
    if meter.get("quality"):
        qok, qwhy, qinfo = check_roi_quality(raw_patches, meter["quality"])
        result["quality"] = qinfo
        if not qok:
            result["reason"] = qwhy
            return _finish(result, started, img)

    # One model for the whole row by default, overridable per ROI: the first
    # drums are black on white and the last are white on red, which are
    # different enough that they may not want the same network.
    default_model = meter["model"]
    default_preprocess = meter.get("preprocess")
    values, confidences, patches = [], [], []
    for roi, raw_patch in zip(rois, raw_patches):
        patch = preprocess_roi(raw_patch,
                               roi.get("preprocess", default_preprocess))
        patches.append(patch)
        model = models.get_model(roi.get("model") or default_model)
        val, conf = model.predict(patch)
        values.append(val)
        confidences.append(conf)

    result["confidence"] = {
        "per_drum": [None if c is None else round(c, 3) for c in confidences],
        "min": None,
    }
    result["_confidences"] = confidences
    # What each drum read BEFORE rounding. The fraction is where a box sitting
    # low shows up (reads 5.7 for a 6), which no whole-reading check can see.
    result["drums"] = [None if v is None else round(float(v), 2) for v in values]
    known = [c for c in confidences if c is not None]
    if known:
        result["confidence"]["min"] = round(min(known), 3)

    decimals = meter.get("decimals", 0)
    report = reported_decimals(meter)
    counter_type = meter.get("counter_type", "continuous")
    last_down = bool(meter.get("round_last_drum_down"))
    last_down_margin = float(meter.get("last_down_margin", LAST_DOWN_MARGIN))
    try:
        dial, digits, raw_string = assemble(
            values, decimals, counter_type,
            last_down=last_down, last_down_margin=last_down_margin)
        # Every drum is read. The fast ones simply stop deciding anything:
        # they are the drums that made a burst disagree with itself while the
        # boiler was firing, and they resolve their neighbour's phase whether
        # or not they are published.
        value = truncate(dial, decimals, report)
        result["dial"] = dial
        result["value"] = value
        result["digits"] = digits
        result["raw"] = raw_string
        if prevalue is not None:
            result["delta"] = round(value - prevalue, report + 1)

        if meter.get("max_upper_phase_offset") is not None:
            pok, pwhy = check_upper_phase(values, meter["max_upper_phase_offset"])
            if not pok:
                result["reason"] = pwhy

        tta_cfg = meter.get("tta") or {}
        shift_px = int(tta_cfg.get("shift_px") or 0)
        if result["reason"] is None and shift_px > 0:
            max_spread = float(tta_cfg.get("max_spread", 0.30))
            ih, iw = img.shape[:2]
            spreads = []
            tta_fail = None
            for i, roi in enumerate(rois):
                model = models.get_model(roi.get("model") or default_model)
                pp = roi.get("preprocess", default_preprocess)
                rw, rh = int(roi["w"]), int(roi["h"])
                svals = []
                for ddx, ddy in ((-shift_px, 0), (shift_px, 0),
                                 (0, -shift_px), (0, shift_px)):
                    rx = max(0, min(iw - rw, int(roi["x"]) + ddx))
                    ry = max(0, min(ih - rh, int(roi["y"]) + ddy))
                    sv, _ = model.predict(
                        preprocess_roi(crop(img, {"x": rx, "y": ry, "w": rw, "h": rh}), pp))
                    if sv is None:
                        tta_fail = "tta: drum %d unreadable on shift (%+d,%+d)" % (i, ddx, ddy)
                        break
                    svals.append(sv)
                if tta_fail:
                    spreads.append(None)
                    break
                spreads.append(max(circular_diff(values[i], sv) for sv in svals))
            if tta_fail is None:
                for i, sp in enumerate(spreads):
                    if sp > max_spread:
                        tta_fail = "tta: drum %d unstable (spread %.2f > %.2f)" % (
                            i, sp, max_spread)
                        break
            result["tta"] = {
                "ok": tta_fail is None,
                "shift_px": shift_px,
                "max_spread_per_drum": [None if x is None else round(x, 2) for x in spreads],
            }
            if tta_fail:
                result["reason"] = tta_fail

        cm_paths = list(meter.get("confirm_models") or [])
        if not cm_paths and meter.get("confirm_model"):
            cm_paths = [meter["confirm_model"]]
        if result["reason"] is None and cm_paths:
            min_req = meter.get("confirm_model_min_confidence")
            max_diff = meter.get("confirm_model_max_drum_diff")
            cm_results = []
            first_failed = None
            for cpath in cm_paths:
                cmodel = models.get_model(cpath)
                cvalues, cconfs = [], []
                for patch in patches:
                    cval, cconf = cmodel.predict(patch)
                    cvalues.append(cval)
                    cconfs.append(cconf)
                cknown = [c for c in cconfs if c is not None]
                raw_cmin = min(cknown) if cknown else None
                cmin = round(raw_cmin, 3) if raw_cmin is not None else None
                diffs = None
                worst_i, worst_diff = None, None
                if (len(cvalues) == len(values)
                        and all(v is not None for v in values)
                        and all(v is not None for v in cvalues)):
                    diffs = [circular_diff(pv, cv) for pv, cv in zip(values, cvalues)]
                    if diffs:
                        worst_i = max(range(len(diffs)), key=lambda idx: diffs[idx])
                        worst_diff = diffs[worst_i]
                cm_info = {
                    "model": os.path.basename(cpath),
                    "value": None,
                    "dial": None,
                    "raw": None,
                    "drums": [None if v is None else round(float(v), 2) for v in cvalues],
                    "confidence": {
                        "per_drum": [None if c is None else round(c, 3) for c in cconfs],
                        "min": cmin,
                    },
                    "max_drum_diff": None if worst_diff is None else round(worst_diff, 2),
                    "ok": False,
                }
                fail_why = None
                try:
                    cdial, _cdigits, craw = assemble(
                        cvalues, decimals, counter_type,
                        last_down=last_down, last_down_margin=last_down_margin)
                    cvalue = truncate(cdial, decimals, report)
                    cm_info["dial"] = cdial
                    cm_info["value"] = cvalue
                    cm_info["raw"] = craw
                except ValueError as exc:
                    fail_why = "confirm_model: assemble: %s (%s)" % (exc, cm_info["model"])
                else:
                    if cvalue != value:
                        fail_why = (
                            "confirm_model: disagrees (%s vs %s from %s)"
                            % (cvalue, value, cm_info["model"])
                        )
                    elif (max_diff is not None
                          and (worst_diff is None or worst_diff > float(max_diff))):
                        fail_why = (
                            "confirm_model: drum %d diff %.2f > %.2f (%s)"
                            % (worst_i if worst_i is not None else -1,
                               -1.0 if worst_diff is None else worst_diff,
                               float(max_diff), cm_info["model"])
                        )
                    elif min_req is not None and (raw_cmin is None or raw_cmin < float(min_req)):
                        fail_why = (
                            "confirm_model: confidence %s < %s (%s)"
                            % (cmin, min_req, cm_info["model"])
                        )
                    else:
                        cm_info["ok"] = True
                if fail_why and result["reason"] is None:
                    result["reason"] = fail_why
                    first_failed = cm_info
                cm_results.append(cm_info)
            result["confirm_models"] = cm_results
            result["confirm_model"] = first_failed or cm_results[0]
    except ValueError as exc:
        result["reason"] = "assemble: %s" % exc

    return _finish(result, started, img)


def _sample_summary(samples, wanted):
    return {
        "wanted": wanted,
        "taken": len(samples),
        "values": [s.get("value") for s in samples],
    }


def read(meter, models, frames, prevalue=None, elapsed_s=None):
    """Read every frame of one wake, require agreement, then gate. One answer.

        read_once  x N   ->  confirm_samples  ->  gate  ->  accepted
        (each aligned)       (do they agree?)     (is it plausible?)

    `frames` is what the camera pushed in one wake, oldest first. Several
    frames exist because one can be wrong in ways that leave no trace in the
    number -- a flicker, sensor noise, a drum caught mid-tick. Those do not
    repeat, so demanding that the frames agree removes them. It does NOT
    remove a systematic error: misplaced ROIs give the same wrong answer every
    time, confidently. align_gate() is what stands against that.

    Fails fast. A frame that produced no number -- refused alignment, no ROIs
    -- will not do better on the second one, so the burst stops there.

    One frame is still read and archived, but refused while `confirm.samples`
    asks for more than one (`allow_unconfirmed_push: true` accepts it). The
    camera falls back to one frame when a grab fails, and anything on the LAN
    can POST one; neither may skip the agreement check.
    """
    # Compare like with like. A prevalue may carry the whole dial while what
    # is published stops at report_decimals. Untruncated, a 2246.916 prevalue
    # against a 2246.91 reading is a 0.006 DECREASE and tolerance_down is 0.0,
    # so the gate would refuse every frame until the meter passed .92.
    prevalue = truncate(prevalue, meter.get("decimals", 0),
                        reported_decimals(meter))

    confirm_cfg = meter.get("confirm") or {}
    frames = list(frames or [])
    if not frames:
        raise ValueError("no frames to read")
    wanted = len(frames)

    samples = []
    for blob in frames:
        one = read_once(meter, models, blob, prevalue=prevalue)
        samples.append(one)
        if one.get("reason") is not None or one.get("value") is None:
            one["samples"] = _sample_summary(samples, wanted)
            return one

    result = samples[-1]
    result["samples"] = _sample_summary(samples, wanted)

    if wanted > 1:
        ok, why, value = confirm_samples(
            [s.get("value") for s in samples],
            reported_decimals(meter), confirm_cfg)
        if not ok:
            result["accepted"] = False
            result["reason"] = why
            # Every frame of a disagreement is the evidence: which sample
            # differed and what it saw. app.py archives all of them for this
            # case alone.
            result["_frames"] = [s.get("_frame") for s in samples]
            return result
        result["value"] = value
    else:
        result["unconfirmed"] = "single frame supplied; not sampled"
        asked = confirm_cfg.get("samples", 2) or 1
        if asked > 1 and not confirm_cfg.get("allow_unconfirmed_push", False):
            result["accepted"] = False
            result["reason"] = ("unconfirmed: 1 frame pushed, confirm.samples "
                                "asks for %d" % asked)
            return result

    all_confs = [s.get("_confidences") or [] for s in samples]
    if all_confs and all(len(c) == len(all_confs[0]) for c in all_confs):
        worst_confs = [
            None if any(c[i] is None for c in all_confs)
            else min(c[i] for c in all_confs)
            for i in range(len(all_confs[0]))
        ]
    else:
        worst_confs = result.get("_confidences") or []

    digits = result.get("digits") or []
    accepted, reason = gate(
        result["value"], prevalue, meter.get("gate") or {},
        len(digits), len(meter.get("rois") or []),
        worst_confs, elapsed_s,
    )
    result["accepted"] = accepted
    result["reason"] = reason
    return result


def _finish(result, started, img):
    result["duration_ms"] = int((time.time() - started) * 1000)
    result["_frame"] = img
    return result


# ---------------------------------------------------------------------------

def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[1])
    ap.add_argument("--config", default="config.json")
    ap.add_argument("--meter", default="gas")
    ap.add_argument("--prevalue", type=float)
    ap.add_argument("images", nargs="+", help="the frames of one wake")
    args = ap.parse_args(argv)

    with open(args.config, encoding="utf-8") as fh:
        cfg = json.load(fh)
    meter = cfg["meters"][args.meter]

    frames = []
    for path in args.images:
        with open(path, "rb") as fh:
            frames.append(fh.read())

    out = read(meter, ModelCache(), frames, prevalue=args.prevalue)
    out = {k: v for k, v in out.items() if not k.startswith("_")}
    print(json.dumps(out, indent=2))
    return 0 if out["accepted"] else 1


if __name__ == "__main__":
    sys.exit(main())
