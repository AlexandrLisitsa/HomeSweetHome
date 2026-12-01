"""service/waterweb.py against a fake dneprvoda.com.ua on localhost, covering
both the 2026-12 redesigned indication form (cards with User[indicat][<id>],
"САНУЗЕЛ (№<id>)", "Останні показники: N (dd.mm.yyyy)", newly filed plaque,
and inline JS alert strings) and the 2026-10 legacy table layout
(User[indicat][] + User[number][]). No network beyond 127.0.0.1, no Telegram;
stdlib only.

    python tests/test_waterweb.py
"""
import http.server
import os
import pathlib
import sys
import threading
import urllib.parse

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from service import waterweb  # noqa: E402

EMAIL, PASSWORD, METER, NUMBER = "home@example.com", "s3cret-pass", "211039", "27896"
TODAY = "2026-11-02"

checks = 0


def check(name, cond, got=""):
    global checks
    checks += 1
    print("  %s %s %s" % ("ok  " if cond else "FAIL", name, "" if cond else got))
    if not cond:
        sys.exit(1)


class State:
    def __init__(self, quirk=None, prev=2861, prev_date="04.10.2026", filed=(),
                 legacy=False, badge_style="text", update_last=False):
        self.quirk = quirk
        self.prev = prev
        self.prev_date = prev_date
        self.filed = list(filed)
        self.legacy = legacy
        self.badge_style = badge_style
        self.update_last = update_last
        self.posts, self.sessions, self.logins = [], set(), 0


def page(body, logged=True):
    logout = ('<form action="/site/logout" method="post"><input type="hidden" name="_csrf" '
              'value="tok-123"><button type="submit">Вихід</button></form>') if logged else ""
    return ('<html><head><meta name="csrf-token" content="tok-123"></head><body>'
            '<div class="wrap">%s%s</div></body></html>' % (logout, body))


LOGIN = ('<form id="login-form" action="/" method="post">'
         '<input type="hidden" name="_csrf" value="tok-123">'
         '<input type="text" id="loginform-email" name="LoginForm[email]">'
         '<input type="password" id="loginform-passw" name="LoginForm[passw]">%s'
         '<button type="submit" name="login-button">Вхід</button></form>')


def legacy_indication(st):
    rows = []
    meters = [(METER, NUMBER)]
    if st.quirk == "two_meters":
        meters.append(("300001", "27897"))
    prev_dash = st.prev_date.replace(".", "-")
    for serial, number in meters:
        shown = number if st.quirk != "number_mismatch" else "99999"
        label = serial if st.quirk != "other_meter" else "555555"
        rows.append(
            '<tr><td><p>%s - САНУЗЕЛ<br>(%s)</p></td>'
            '<td>%s<div class="form-group field-user-date"><input type="hidden" id="user-date" '
            'class="form-control" name="User[date]" value="%s"><p class="help-block help-block-error"></p></div></td>'
            '<td><div class="form-group field-user-indicat"><input type="number" id="user-indicat" '
            'class="form-control" name="User[indicat][]"><p class="help-block help-block-error"></p></div>'
            '<div class="form-group field-user-number"><input type="hidden" id="user-number" '
            'class="form-control" name="User[number][]" value="%s"><p class="help-block help-block-error"></p></div></td>'
            '<td><b>%s</b>&nbsp; - %d</td></tr>'
            % (label, number, ".".join(reversed(TODAY.split("-"))), TODAY, shown, prev_dash, st.prev))
    filed = "".join('<tr><td>%s</td><td>Показники - %d</td></tr>' % f for f in st.filed)
    return page(
        '<table><tr><td><a class="btn btn-success" href="/user/indication">Передати показники</a></td></tr>'
        '<tr><th><p>Тут ви можете ввести показники лічильника для передачі в службу</p></th></tr>'
        '<tr><th></th><th><p>Місяць</p></th><th><p>Показники</p></th></tr>'
        '<form id="inds-form" class="form" action="/user/indication" method="post">'
        '<input type="hidden" name="_csrf" value="tok-123">%s'
        '<tr><td>Нові показники</td></tr>%s'
        '<tr><td><button type="submit" class="btn btn-primary" name="contact-button">Відправити</button>'
        '</form></td></tr></table>' % ("".join(rows), filed))


def indication(st):
    if st.legacy:
        return legacy_indication(st)
    rows = []
    meters = [(METER, NUMBER)]
    if st.quirk == "two_meters":
        meters.append(("300001", "27897"))
    for serial, number in meters:
        shown = number if st.quirk != "number_mismatch" else "99999"
        label = serial if st.quirk != "other_meter" else "555555"
        rows.append(
            '<div class="indication-row">'
            '<div class="ind-row-info">'
            '<span class="glyphicon glyphicon-tachometer"></span>'
            '<b>%s</b><br>'
            '<small style="color:#777;">САНУЗЕЛ (№%s)</small>'
            '</div>'
            '<div class="ind-row-input">'
            '<div class="form-group field-user-indicat-%s">'
            '<input type="number" id="user-indicat-%s" class="form-control ind-input meter-input" '
            'name="User[indicat][%s]" placeholder="Введіть число" step="0.01">'
            '<p class="help-block help-block-error"></p>'
            '</div></div>'
            '<div class="ind-row-last">'
            '<small>Останні показники:</small><br>'
            '<b>%d</b> <span style="font-size:0.85rem; color:#777;">(%s)</span>'
            '</div>'
            '</div>'
            % (label, number, shown, shown, shown, st.prev, st.prev_date))
    if st.badge_style == "paren":
        plaque = "".join(
            '<div class="alert alert-info">Нові показники: <b>%d</b> (%s)</div>' % (v, d)
            for d, v in st.filed
        )
    else:
        plaque = "".join(
            '<div class="alert alert-success">%s Показники - %d</div>' % f
            for f in st.filed
        )
    script = (
        '<script>'
        'jQuery(function ($) {'
        '$("#inds-form").on("beforeSubmit", function () {'
        'var errorHtml = \'<div class="alert alert-danger"><strong>Увага!</strong></div>\';'
        'return true;});});'
        '</script>'
    )
    return page(
        '<div class="card-header">Тут ви можете ввести показники лічильника для передачі в службу</div>'
        '<form id="inds-form" class="form" action="/user/indication" method="post">'
        '<input type="hidden" name="_csrf" value="tok-123">'
        '<div style="padding: 20px;">'
        '%s'
        '<!-- Новые переданные показания (плашка) -->'
        '%s'
        '<div class="form-group field-user-date">'
        '<input type="hidden" id="user-date" class="form-control" name="User[date]" value="%s">'
        '<p class="help-block help-block-error"></p></div>'
        '<button type="submit" class="btn-transfer-meters" name="contact-button">Відправити</button>'
        '</div></form>%s'
        % ("".join(rows), plaque, TODAY, script))


def serve(st):
    class Handler(http.server.BaseHTTPRequestHandler):
        def log_message(self, *a):
            pass

        def session(self):
            cookie = self.headers.get("Cookie") or ""
            return "PHPSESSID=ok" in cookie and "ok" in st.sessions

        def send(self, code, body="", location=None, cookie=None):
            self.send_response(code)
            if location:
                self.send_header("Location", location)
            if cookie:
                self.send_header("Set-Cookie", cookie)
            data = body.encode("utf-8")
            self.send_header("Content-Type", "text/html; charset=UTF-8")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

        def do_GET(self):
            path = urllib.parse.urlparse(self.path).path
            if path == "/":
                if self.session():
                    return self.send(302, location="/user/111")
                return self.send(200, page(LOGIN % "", logged=False))
            if st.quirk == "logged_out_form" and path == "/user/indication":
                st.sessions.discard("ok")       # the session expired under us
            if not self.session():
                return self.send(302, location="/")
            if path == "/user/111":
                return self.send(200, page("<p>Інформація</p>"))
            if path == "/user/indication":
                if st.quirk == "no_form":
                    return self.send(200, page("<p>Технічні роботи</p>"))
                return self.send(200, indication(st))
            return self.send(404, "nope")

        def do_POST(self):
            path = urllib.parse.urlparse(self.path).path
            n = int(self.headers.get("Content-Length") or 0)
            fields = urllib.parse.parse_qs(self.rfile.read(n).decode("utf-8"), keep_blank_values=True)
            one = {k: v[0] if len(v) == 1 else v for k, v in fields.items()}
            if path == "/":
                st.logins += 1
                ok = (one.get("_csrf") == "tok-123" and one.get("LoginForm[email]") == EMAIL
                      and one.get("LoginForm[passw]") == PASSWORD and st.quirk != "bad_login")
                if not ok:
                    return self.send(200, page(LOGIN % '<p class="help-block help-block-error">'
                                                       'Невірний e-mail або пароль.</p>', logged=False))
                st.sessions.add("ok")
                return self.send(302, location="/user/111", cookie="PHPSESSID=ok; Path=/")
            if path == "/site/logout":
                st.sessions.discard("ok")
                return self.send(302, location="/")
            if not self.session():
                return self.send(302, location="/")
            if path == "/user/indication":
                st.posts.append(one)
                if one.get("_csrf") != "tok-123":
                    return self.send(400, "Bad Request (#400)")
                if st.quirk == "post_ignored":
                    return self.send(200, indication(st))
                if st.quirk == "post_refused":
                    return self.send(200, page('<div class="alert alert-danger">Період подачі '
                                               'показників завершено</div>'))
                field = "User[indicat][]" if st.legacy else "User[indicat][%s]" % NUMBER
                raw_val = one.get(field)
                if raw_val is None:
                    return self.send(400, "Missing %s" % field)
                day_str = ".".join(reversed(one["User[date]"].split("-")))
                val_int = int(raw_val)
                if st.update_last:
                    st.prev = val_int
                    st.prev_date = day_str
                else:
                    st.filed.append((day_str, val_int))
                return self.send(302, location="/user/indication")
            return self.send(404, "nope")

    httpd = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


def run(st, value=None, **env):
    httpd = serve(st)
    os.environ.update({"WATERWEB_EMAIL": EMAIL, "WATERWEB_PASSWORD": PASSWORD,
                       "WATERWEB_METER": METER,
                       "WATERWEB_URL": "http://127.0.0.1:%d" % httpd.server_address[1]})
    os.environ.update(env)
    try:
        return waterweb.run(value)
    finally:
        httpd.shutdown()
        httpd.server_close()


print("reading the redesigned pages")
st = State()
html_doc = indication(st)
form = waterweb.parse_form(html_doc, METER)
check("the meter's internal id", form["number"] == NUMBER, form)
check("uses keyed input field", (form["field_name"], form["use_number_field"]) == ("User[indicat][27896]", False), form)
check("the form's date", form["date"] == TODAY, form)
check("the last reading and its date", (form["previous"], form["previous_date"]) == (2861, "04.10.2026"), form)
check("nothing filed yet on empty plaque", form["filed"] == [], form)
check("inline script alert does not trigger form_errors", waterweb.form_errors(html_doc) == "", waterweb.form_errors(html_doc))
check("csrf from the hidden field", waterweb.csrf(html_doc) == "tok-123")
check("csrf from the meta tag when there is no field",
      waterweb.csrf('<meta name="csrf-token" content="m-tok">') == "m-tok")
check("attributes in any order", waterweb.csrf('<input value="v2" name="_csrf" type="hidden">') == "v2")
check("logged in is the logout form", waterweb.logged_in(html_doc) and not waterweb.logged_in(LOGIN))
check("2026-11-02 is 02.11.2026 in the list", waterweb.dotted("2026-11-02") == "02.11.2026")
for quirk, why in (("two_meters", "only one is supported"), ("other_meter", "is not on the form"),
                   ("number_mismatch", "files against")):
    try:
        waterweb.parse_form(indication(State(quirk)), METER)
        check(quirk + ": refused", False, "parsed")
    except waterweb.SiteError as exc:
        check(quirk + ": refused (%s)" % why, why in str(exc), str(exc))

print("status: log in, read, post nothing")
st = State()
out = run(st)
check("ok", out.get("ok") is True, out)
check("previous reading and date", (out["previous"], out["previous_date"]) == (2861, "04.10.2026"), out)
check("nothing posted to the form", st.posts == [], st.posts)
check("logged out at the end", "ok" not in st.sessions)
check("no password anywhere in the answer", PASSWORD not in repr(out), out)
check("a trace of the steps", [t["step"] for t in out["trace"]][:3] == ["GET /", "POST /", "GET /user/indication"],
      out["trace"])

print("submit (redesigned)")
st = State()
out = run(st, 2875)
check("ok", out.get("ok") is True, out)
check("one post to the form", len(st.posts) == 1, st.posts)
p = st.posts[0]
check("posts keyed field without User[number][]",
      (p.get("User[indicat][27896]"), p.get("User[date]"), p.get("_csrf"), "User[number][]" not in p)
      == ("2875", TODAY, "tok-123", True), p)
check("listed by the cabinet afterwards", ("02.11.2026", 2875) in out["filed"], out)
check("logged out at the end", "ok" not in st.sessions)
check("no password anywhere in the answer", PASSWORD not in repr(out), out)

st_paren = State(badge_style="paren")
out_paren = run(st_paren, 2875)
check("paren-style newly filed badge confirms submit",
      out_paren.get("ok") is True and ("02.11.2026", 2875) in out_paren["filed"], out_paren)

st_last = State(update_last=True)
out_last = run(st_last, 2875)
check("updated last reading with today's date confirms submit", out_last.get("ok") is True, out_last)
out_last_again = run(st_last, 2875)
check("idempotent when today's value is in last reading",
      (out_last_again.get("ok"), out_last_again.get("already"), len(st_last.posts)) == (True, True, 1),
      (out_last_again, st_last.posts))

st = State(filed=(("02.11.2026", 2875),))
out = run(st, 2875)
check("the same reading already filed today: ok, not posted again",
      (out.get("ok"), out.get("already"), st.posts) == (True, True, []), (out, st.posts))

print("legacy 2026-10 table compatibility")
st_leg = State(legacy=True, filed=(("04.10.2026", 2861),))
form_leg = waterweb.parse_form(indication(st_leg), METER)
check("legacy parses User[indicat][] + User[number][]",
      (form_leg["field_name"], form_leg["use_number_field"], form_leg["previous"], form_leg["filed"])
      == ("User[indicat][]", True, 2861, [("04.10.2026", 2861)]), form_leg)
out_leg = run(st_leg, 2875)
check("legacy submit posts User[indicat][] and User[number][]",
      out_leg.get("ok") is True and len(st_leg.posts) == 1
      and (st_leg.posts[0].get("User[indicat][]"), st_leg.posts[0].get("User[number][]")) == ("2875", NUMBER),
      (out_leg, st_leg.posts))
for quirk, why in (("two_meters", "only one is supported"), ("number_mismatch", "files against")):
    try:
        waterweb.parse_form(indication(State(quirk, legacy=True)), METER)
        check("legacy " + quirk + ": refused", False, "parsed")
    except waterweb.SiteError as exc:
        check("legacy " + quirk + ": refused", why in str(exc), str(exc))

print("refusals: nothing is sent")
cases = [
    ("below the previous reading", State(), 2860, "below the previous reading", 0),
    ("a jump of more than 100 m³", State(), 2962, "refusing a jump", 0),
    ("another reading already filed today", State(filed=(("02.11.2026", 2870),)), 2875,
     "already on file for today", 0),
    ("a wrong login", State("bad_login"), 2875, "login refused: Невірний e-mail або пароль.", 0),
    ("no form (maintenance)", State("no_form"), 2875, "no reading form", 0),
    ("two meters on the form", State("two_meters"), 2875, "only one is supported", 0),
    ("the form names another meter", State("other_meter"), 2875, "is not on the form", 0),
    ("logged out before the form", State("logged_out_form"), 2875, "logged us out", 0),
    # Posted, but the cabinet does not list it: never reported as filed.
    ("the post is ignored", State("post_ignored"), 2875, "does not list 2875 for 02.11.2026", 1),
    ("the post is refused, with the site's reason", State("post_refused"), 2875,
     "Період подачі показників завершено", 1),
]
for name, st, value, why, posts in cases:
    out = run(st, value)
    check("%s: refused" % name, out.get("ok") is False and why in out.get("error", ""), out)
    check("%s: %d post(s)" % (name, posts), len(st.posts) == posts, st.posts)
    check("%s: no password in the answer" % name, PASSWORD not in repr(out), out)

out = run(State(), 2875, WATERWEB_URL="http://127.0.0.1:9")
check("the site down: refused with the step", out["ok"] is False and "GET /" in out["error"], out)

for key in ("WATERWEB_EMAIL", "WATERWEB_PASSWORD", "WATERWEB_METER"):
    saved = os.environ.pop(key, None)
    out = waterweb.run()
    check("%s missing: says so" % key, out["ok"] is False and key in out["error"], out)
    if saved is not None:
        os.environ[key] = saved

print("%d checks passed" % checks)
