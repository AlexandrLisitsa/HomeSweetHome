import com.eteks.sweethome3d.io.HomeFileRecorder;
import com.eteks.sweethome3d.j3d.OBJWriter;
import com.eteks.sweethome3d.j3d.Object3DBranchFactory;
import com.eteks.sweethome3d.model.Home;
import com.eteks.sweethome3d.model.HomeLight;
import com.eteks.sweethome3d.model.HomePieceOfFurniture;
import com.eteks.sweethome3d.model.Room;
import com.eteks.sweethome3d.model.Selectable;
import com.eteks.sweethome3d.model.Wall;

import javax.media.j3d.Node;
import java.io.File;

/**
 * Export a Sweet Home 3D file (.sh3d) to Wavefront OBJ + MTL + textures
 * without opening the Sweet Home 3D GUI.
 *
 *   ExportObj <input.sh3d> <output.obj>
 *
 * Uses Sweet Home 3D's own Object3DBranchFactory and OBJWriter so every mesh,
 * normal, UV and texture matches Render.java identically. Each wall, room and
 * piece of furniture is written as its own named OBJ object so Blender scripts
 * can target specific rooms (e.g. kitchen floor) and wall caps cleanly.
 */
public class ExportObj {
    private static String safeName(String prefix, String raw, int index) {
        String s = (raw == null ? "" : raw).replaceAll("[^A-Za-z0-9_]+", "_").replaceAll("^_+|_+$", "");
        if (s.isEmpty()) s = "item";
        return prefix + "_" + index + "_" + s;
    }

    public static void main(String[] args) throws Exception {
        if (args.length < 2) {
            System.err.println("usage: ExportObj <input.sh3d> <output.obj>");
            System.exit(2);
        }
        File inFile = new File(args[0]);
        File outFile = new File(args[1]);
        File parent = outFile.getParentFile();
        if (parent != null && !parent.exists()) parent.mkdirs();

        Home home = new HomeFileRecorder(0, false, null, false, true).readHome(inFile.getAbsolutePath());
        Object3DBranchFactory factory = new Object3DBranchFactory();
        long t0 = System.currentTimeMillis();

        int walls = 0, rooms = 0, furn = 0;
        try (OBJWriter writer = new OBJWriter(outFile, "HomeSweetHome SH3D export", 4)) {
            for (Wall w : home.getWalls()) {
                Object obj = factory.createObject3D(home, w, true);
                if (obj instanceof Node) {
                    writer.writeNode((Node) obj, safeName("wall", w.getId(), walls++));
                }
            }
            for (Room r : home.getRooms()) {
                Object obj = factory.createObject3D(home, r, true);
                if (obj instanceof Node) {
                    writer.writeNode((Node) obj, safeName("room", r.getName() != null ? r.getName() : r.getId(), rooms++));
                }
            }
            for (HomePieceOfFurniture p : home.getFurniture()) {
                if (!p.isVisible()) continue;
                if (p instanceof HomeLight) {
                    ((HomeLight) p).setPower(0f);
                }
                Object obj = factory.createObject3D(home, (Selectable) p, true);
                if (obj instanceof Node) {
                    writer.writeNode((Node) obj, safeName("furn", p.getName(), furn++));
                }
            }
        }
        // Sweet Home 3D's OBJWriter can emit thousands commas (e.g. 1,118.86) under
        // locales that enable grouping, which breaks Blender's OBJ parser. Strip them.
        java.util.List<String> lines = java.nio.file.Files.readAllLines(outFile.toPath(), java.nio.charset.StandardCharsets.UTF_8);
        int fixed = 0;
        for (int i = 0; i < lines.size(); i++) {
            String l = lines.get(i);
            if ((l.startsWith("v ") || l.startsWith("vn ") || l.startsWith("vt ")) && l.indexOf(',') >= 0) {
                lines.set(i, l.replace(",", ""));
                fixed++;
            }
        }
        if (fixed > 0) {
            java.nio.file.Files.write(outFile.toPath(), lines, java.nio.charset.StandardCharsets.UTF_8);
        }
        System.out.printf("Exported %s (%d walls, %d rooms, %d furniture, %d comma lines fixed) in %.1f s%n",
            outFile.getAbsolutePath(), walls, rooms, furn, fixed, (System.currentTimeMillis() - t0) / 1000.0);
        System.exit(0);
    }
}
