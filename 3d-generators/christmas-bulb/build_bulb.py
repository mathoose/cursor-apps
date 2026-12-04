#!/usr/bin/env python3
"""Christmas-bulb cover for a ceiling light.

The green ring tapes flat over the hole. The colored shell is a separate
piece with a two-start screw, so it twists off in about one turn and another
color can go on. The middle stays open for the existing bulb.

Print the ring with the flat face on the bed. Print each shell tip-down.
PLA, 0.20 mm, supports off.
"""
from __future__ import annotations

import json
import math
import zipfile
from pathlib import Path

import numpy as np
import trimesh
from PIL import Image, ImageDraw, ImageFont
from manifold3d import CrossSection, Error, FillRule, JoinType, Manifold, OpType

LIB = Path(__file__).resolve().parents[1] / "gridshelf-lib"
import sys
sys.path.insert(0, str(LIB))
from render_core import render as rc_render

# Two-start screw. Adjacent crests are 4 mm apart, so one turn (the lead) is 8 mm.
PITCH = 4.0
LEAD = 8.0
DEPTH = 1.5
FLANK = 30.0
RUN = DEPTH * math.tan(math.radians(FLANK))
CREST = PITCH / 2 - RUN
R_MAJ = 40.0
R_MIN = R_MAJ - DEPTH
T_SHRINK = 0.15          # male, per face
F_GROW = 0.15            # female, per face
SEG_TURN = 120
THREAD_LEN = 10.0        # a little more than one turn

R_BORE = 34.0            # 68 mm hole for the existing bulb
R_NECK = 35.2            # shell opening, a touch wider than the ring hole
R_FLANGE = 80.0          # 160 mm tape ring
FLANGE_T = 4.0
SOCKET_H = 28.0
MOUTH_Z = FLANGE_T + SOCKET_H   # 32, top of the print / bottom once taped up
APOTHEM = 53.0           # octagon across the flats
SHOULDER_GAP = 0.20
WALL = 1.7

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "out"
STL = OUT / "STL"
PREV = OUT / "Previews"
for p in (STL, PREV):
    p.mkdir(parents=True, exist_ok=True)

GREEN = (46, 125, 82)
RED = (214, 42, 36)
BG = (245, 245, 248)
INK = (28, 32, 36)
MUTED = (90, 96, 104)


def cyl(r, z0, z1, n=96):
    if z1 < z0:
        z0, z1 = z1, z0
    return Manifold.cylinder(z1 - z0, r, r, n).translate((0, 0, z0))


def cone(r0, r1, z0, z1, n=96):
    return Manifold.cylinder(z1 - z0, r0, r1, n).translate((0, 0, z0))


def revolve(stations, n=96):
    parts = []
    for (z0, r0), (z1, r1) in zip(stations, stations[1:]):
        if z1 < z0 - 1e-9:
            z0, z1, r0, r1 = z1, z0, r1, r0
        if abs(z1 - z0) < 1e-6:
            continue
        parts.append(Manifold.cylinder(z1 - z0, max(r0, 0.05), max(r1, 0.05), n).translate((0, 0, z0)))
    return Manifold.batch_boolean(parts, OpType.Add)


def octagon(apothem):
    radius = apothem / math.cos(math.pi / 8)
    pts = []
    for i in range(8):
        a = math.pi / 8 + i * (math.pi / 4)
        pts.append((radius * math.cos(a), radius * math.sin(a)))
    return CrossSection([pts], FillRule.Positive).extrude(SOCKET_H).translate((0, 0, FLANGE_T))


def tooth_quad(offset, base_r):
    zc = CREST / 2.0
    slope = RUN / DEPTH
    zb = zc + (R_MAJ - base_r) * slope
    pts = [(base_r, -zb), (R_MAJ, -zc), (R_MAJ, zc), (base_r, zb)]
    cs = CrossSection([pts])
    if abs(offset) > 1e-9:
        cs = cs.offset(offset, JoinType.Miter, 20.0)
    polys = cs.to_polygons()
    if len(polys) != 1:
        raise RuntimeError("thread profile did not stay one loop")
    return np.asarray(polys[0], float)


def helix_teeth(offset, z_lo, z_hi, base_r):
    """Right-hand 2-start tooth. z increases as the screw advances into the socket."""
    q0 = tooth_quad(offset, base_r)
    a_lo = z_lo / LEAD * 360.0
    a_hi = z_hi / LEAD * 360.0
    n = max(2, int(math.ceil((a_hi - a_lo) / (360.0 / SEG_TURN))))
    angs = np.linspace(a_lo, a_hi, n + 1)

    def prof(a, q):
        zc = LEAD * a / 360.0
        ca, sa = math.cos(math.radians(a)), math.sin(math.radians(a))
        return [(r * ca, r * sa, z + zc) for r, z in q]

    def sweep(phase):
        hulls = []
        prev = prof(angs[0] + phase, q0)
        for a in angs[1:]:
            cur = prof(a + phase, q0)
            hulls.append(Manifold.hull_points(np.array(prev + cur, float)))
            prev = cur
        return Manifold.batch_boolean(hulls, OpType.Add)

    return sweep(0.0) + sweep(180.0)


def clip_z(m, z0, z1):
    return m ^ cyl(120.0, z0, z1, 64)


def chamfer_entry(teeth, r_core, z_entry, rise=1.6):
    """45° nose on the end that enters the socket first (the high-z end)."""
    keep_low = cyl(80.0, z_entry - THREAD_LEN - 5.0, z_entry - rise, 64)
    keep_tip = cone(r_core + rise, r_core, z_entry - rise, z_entry + 0.01, 96)
    return teeth ^ (keep_low + keep_tip)


def shade_hanging():
    """Seated on the ceiling. +z is up. The screw's phase is in this same frame as the ring."""
    raw = [
        (0.0, 7.0),
        (14.0, 24.0),
        (36.0, 46.0),
        (62.0, 60.0),
        (86.0, 64.0),
        (112.0, 52.0),
        (134.0, 43.0),
        (144.0, 41.0),
        (149.0, 48.0),   # lip, top face is the stop
    ]
    dz = -(MOUTH_Z + SHOULDER_GAP) - raw[-1][0]
    outer = [(z + dz, r) for z, r in raw]
    shoulder_z = outer[-1][0]
    void = [(8.0 + dz, 8.0)]
    for z, r in raw:
        if 8.0 < z <= 128.0:
            void.append((z + dz, r - WALL))
    void.append((146.0 + dz, R_NECK))
    shell = revolve(outer) - revolve(void)
    shell = shell - cyl(R_NECK, 136.0 + dz, shoulder_z + THREAD_LEN + 2.0, 96)

    r_core = R_MIN - T_SHRINK
    neck = cyl(r_core, shoulder_z - 0.4, shoulder_z + THREAD_LEN, 120)
    teeth = helix_teeth(-T_SHRINK, shoulder_z - 1.0, shoulder_z + THREAD_LEN + 1.5, r_core - 0.8)
    teeth = clip_z(teeth, shoulder_z, shoulder_z + THREAD_LEN)
    teeth = chamfer_entry(teeth, r_core, shoulder_z + THREAD_LEN)
    body = shell + neck + teeth
    body = body - cyl(R_NECK, 136.0 + dz, shoulder_z + THREAD_LEN + 2.0, 96)
    return body, -dz


def v_groove(z, depth=1.0, half=1.5):
    """Triangular ring. The valley is an edge, so the flanks have no flat ceiling."""
    r_out = APOTHEM + 2.0
    r_in = APOTHEM - depth
    parts = []
    n = 48
    for i in range(n):
        a0 = 2.0 * math.pi * i / n
        a1 = 2.0 * math.pi * (i + 1) / n
        pts = []
        for a in (a0, a1):
            c, s = math.cos(a), math.sin(a)
            pts += [(r_out * c, r_out * s, z - half), (r_out * c, r_out * s, z + half), (r_in * c, r_in * s, z)]
        parts.append(Manifold.hull_points(np.array(pts, float)))
    return Manifold.batch_boolean(parts, OpType.Add)


def base_hanging():
    """Tape face on z=0. Socket hangs in -z, which is how it sits on the ceiling."""
    z_shoulder = -(MOUTH_Z + SHOULDER_GAP)
    z_entry = z_shoulder + THREAD_LEN

    flange = cyl(R_FLANGE, -FLANGE_T, 0.0, 128)
    # 45° edge break so the tape face is the flat annulus, not a sharp rim.
    flange = flange - (
        cyl(R_FLANGE + 2, -FLANGE_T - 1, -FLANGE_T + 0.6, 96)
        - cone(R_FLANGE - 0.6, R_FLANGE + 1, -FLANGE_T - 1, -FLANGE_T + 0.6, 96)
    )
    socket = octagon(APOTHEM).rotate((180, 0, 0))
    for zc in (-12.0, -20.0):
        socket = socket - v_groove(zc)
    z_mouth = -MOUTH_Z
    solid = (flange + socket) - cyl(R_BORE, z_mouth - 2, 2.0, 96)

    r_crest = R_MIN + F_GROW
    z_hi = z_entry + 5.0          # past the nose, toward the ceiling
    z_lo = z_mouth - 3.0          # past the mouth, so the groove is open
    cutter = cyl(r_crest, z_lo, z_hi, 120)
    teeth = helix_teeth(+F_GROW, z_lo - 1.0, z_hi + 1.0, r_crest - 0.8)
    teeth = clip_z(teeth, z_lo, z_hi)
    # Wider at the mouth, narrowing inward, so the nose can find the start.
    mouth = cone(r_crest + 1.6, r_crest, z_mouth - 1.8, z_mouth + 0.2, 96)
    outside = cyl(r_crest + 1.6, z_mouth - 4.0, z_mouth - 1.8, 96)
    solid = solid - (cutter + teeth + mouth + outside)
    return solid, z_shoulder, z_entry


def to_bed(hanging_base):
    """Flip the ring so the tape face is on the bed and the socket prints upward."""
    return hanging_base.rotate((180, 0, 0))


def to_tm(m):
    mm = m.to_mesh()
    return trimesh.Trimesh(np.array(mm.vert_properties)[:, :3], np.array(mm.tri_verts), process=False)


def solid_ok(m, name):
    if m.is_empty() or m.status() != Error.NoError:
        raise RuntimeError(f"{name} status {m.status()}")
    t = to_tm(m)
    if not t.is_watertight:
        raise RuntimeError(f"{name} is not watertight")
    return t


def overhang_report(m, name):
    t = to_tm(m)
    n = t.face_normals
    zmin = float(t.vertices[:, 2].min())
    on_bed = np.abs(t.triangles_center[:, 2] - zmin) < 0.15
    limit = -math.sin(math.radians(75.0))
    bad = (n[:, 2] < limit) & ~on_bed & (t.area_faces > 0.02)
    worst = float(n[:, 2].min()) if len(n) else 0.0
    worst_deg = math.degrees(math.asin(min(1.0, max(0.0, -worst))))
    return {"name": name, "faces_over_75deg": int(bad.sum()), "steepest_from_vertical_deg": round(worst_deg, 2)}


def vol(a, b):
    hit = a ^ b
    if hit.is_empty():
        return 0.0
    return float(hit.volume())


def place(m, x, y):
    b = m.bounding_box()
    return m.translate((-b[0] + x, -b[1] + y, -b[2]))


def write_3mf(objects, path):
    def mesh_xml(mesh, oid, name):
        v = mesh.vertices
        f = mesh.faces
        verts = "".join(f'<vertex x="{p[0]:.4f}" y="{p[1]:.4f}" z="{p[2]:.4f}"/>' for p in v)
        tris = "".join(f'<triangle v1="{int(a)}" v2="{int(b)}" v3="{int(c)}"/>' for a, b, c in f)
        return (
            f'<object id="{oid}" type="model" name="{name}">'
            f"<mesh><vertices>{verts}</vertices><triangles>{tris}</triangles></mesh></object>"
        )

    objs, items = [], []
    for i, (name, mesh) in enumerate(objects, start=1):
        objs.append(mesh_xml(mesh, i, name))
        items.append(f'<item objectid="{i}"/>')
    model = (
        '<?xml version="1.0" encoding="UTF-8"?>'
        '<model unit="millimeter" xml:lang="en-US" '
        'xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">'
        f'<resources>{"".join(objs)}</resources><build>{"".join(items)}</build></model>'
    )
    with zipfile.ZipFile(path, "w", compression=zipfile.ZIP_DEFLATED) as z:
        z.writestr("[Content_Types].xml",
                   '<?xml version="1.0" encoding="UTF-8"?>'
                   '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
                   '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
                   '<Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>'
                   "</Types>")
        z.writestr("_rels/.rels",
                   '<?xml version="1.0" encoding="UTF-8"?>'
                   '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
                   '<Relationship Target="/3D/3dmodel.model" Id="rel0" '
                   'Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>'
                   "</Relationships>")
        z.writestr("3D/3dmodel.model", model)


def rend(parts, path, az=-38, el=22, size=1100, center=None):
    meshes = []
    for m, c in parts:
        tm = to_tm(m)
        meshes.append((tm, (lambda _m, c=c: np.tile([list(c)], (len(_m.faces), 1)))))
    rc_render(meshes, str(path), az=az, el=el, size=size, ss=2, center=center, bg=BG)
    im = Image.open(path).convert("RGB")
    a = np.array(im)
    diff = np.abs(a.astype(int) - np.array(BG)[None, None, :]).sum(axis=2)
    mask = diff > 18
    if mask.any():
        ys, xs = np.where(mask)
        im = im.crop((
            max(int(xs.min()) - 24, 0),
            max(int(ys.min()) - 24, 0),
            min(int(xs.max()) + 25, im.width),
            min(int(ys.max()) + 25, im.height),
        ))
        im.save(path)
    return im


def explainer(shot_on, shot_off, dims):
    page = Image.new("RGB", (1600, 2520), (248, 246, 242))
    d = ImageDraw.Draw(page)
    font = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
    bold = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
    f = {
        "k": ImageFont.truetype(bold, 22),
        "h": ImageFont.truetype(bold, 54),
        "s": ImageFont.truetype(font, 28),
        "b": ImageFont.truetype(bold, 32),
    }

    def text(s, y, size="s", fill=INK):
        d.text((72, y), s, font=f[size], fill=fill)
        return y + (40 if size == "s" else 64)

    y = 48
    y = text("Christmas bulb cover", y, "k", MUTED)
    y = text("Tape the green ring. Twist the color off.", y, "h")
    y += 8
    lines = [
        "The flat face of the green ring takes double-sided tape and covers the hole.",
        "The colored shell screws on with a two-start thread. About one turn seats it,",
        "and one turn the other way takes it off, so you can swap colors.",
        "The middle is open 68 mm. Take the bulb out, tape the ring on, put the bulb back.",
        "PLA, 0.20 mm, supports off. Ring: flat face on the bed. Shell: tip on the bed.",
    ]
    for line in lines:
        y = text(line, y)
    y += 10
    y = text("1  What to print", y, "b")
    y = text("Green ring once. One shell for each color you want. Same shell file every time.", y)
    y += 8
    shot = shot_off.resize((640, int(640 * shot_off.height / shot_off.width)), Image.Resampling.LANCZOS)
    page.paste(shot, (480, y))
    y += shot.height + 20
    y = text("2  Put it up", y, "b")
    steps = [
        "1   Print the ring flat-face down and the shell tip down. No supports.",
        "2   Stick double-sided tape on the flat face, the one that was on the bed.",
        "3   Press that face over the hole. The socket hangs down. The 68 mm hole stays open.",
        "4   Twist a shell on until it stops. One turn. It should start by hand.",
    ]
    for line in steps:
        y = text(line, y)
    y += 12
    on = shot_on.resize((520, int(520 * shot_on.height / shot_on.width)), Image.Resampling.LANCZOS)
    page.paste(on, (540, y))
    y += on.height + 16
    y = text("The ring covers a ceiling hole up to about 140 mm. The opening is 68 mm,", y)
    y = text("so the glass of the bulb has to be smaller than that.", y)
    y += 8
    y = text("Report back: did the tape face sit flat, did the shell start and stop in one turn,", y)
    text("and does it stay on? If the hole or the bulb is bigger, send those sizes.", y)
    pdf = PREV / "ChristmasBulb_explainer.pdf"
    png = PREV / "ChristmasBulb_explainer.png"
    page.save(png)
    page.save(pdf, "PDF", resolution=150.0, title="Christmas bulb ceiling cover")
    print(f"  explainer ends at y={y}", flush=True)
    return png, pdf


def main():
    print("=== meshes ===", flush=True)
    shade, lift = shade_hanging()
    base, z_shoulder, z_entry = base_hanging()
    seated = shade
    ring_print = to_bed(base)
    shell_print = shade.translate((0, 0, lift))
    for name, m in (("ring", ring_print), ("shell", shell_print), ("base hanging", base)):
        solid_ok(m, name)
        print(f"  {name}  {float(m.volume()):.0f} mm3  {[round(v, 1) for v in m.bounding_box()]}", flush=True)

    problems = []
    seat_hit = vol(seated, base)
    print(f"  seated overlap {seat_hit:.3f} mm3  shoulder {z_shoulder:.2f}  entry {z_entry:.2f}")
    if seat_hit > 0.5:
        problems.append(f"seated shell hits the ring ({seat_hit:.2f} mm3)")
    deep = vol(seated.translate((0, 0, 1.0)), base)
    print(f"  pushed in 1 mm  {deep:.1f} mm3")
    if deep < 5.0:
        problems.append(f"shell does not stop ({deep:.1f} mm3)")
    off = vol(seated.translate((0, 0, -(LEAD + 4.0))), base)
    print(f"  one turn off  {off:.3f} mm3")
    if off > 0.5:
        problems.append(f"shell does not come off in one turn ({off:.2f} mm3)")
    # The light path stays open.
    probe = cyl(8.0, -MOUTH_Z - 1, 1.0, 24)
    if vol(probe, base) > 0.01:
        problems.append("ring bore is blocked")
    for name, m in (("ring", ring_print), ("shell", shell_print)):
        rep = overhang_report(m, name)
        print("  overhang", rep)
        if rep["faces_over_75deg"]:
            problems.append(f"{name} has {rep['faces_over_75deg']} faces over 75°")
    if problems:
        raise RuntimeError("checks failed:\n  " + "\n  ".join(problems))
    print("  checks ok", flush=True)

    for folder in (STL,):
        for old in folder.glob("ChristmasBulb_*"):
            old.unlink()
    shade_tm = to_tm(shell_print)
    ring_tm = to_tm(ring_print)
    shade_tm.export(STL / "ChristmasBulb_shell.stl")
    ring_tm.export(STL / "ChristmasBulb_ring.stl")
    write_3mf([("Green ring", ring_tm)], STL / "ChristmasBulb_plate1_ring.3mf")
    write_3mf([("Color shell", shade_tm)], STL / "ChristmasBulb_plate2_shell.3mf")

    print("=== renders ===", flush=True)
    lifted = shade.translate((0, 0, -28))
    rend([(base, GREEN), (lifted, RED)], PREV / "exploded.png", az=-40, el=18, size=1000)
    rend([(base, GREEN), (seated, RED)], PREV / "assembled.png", az=-48, el=12, size=1000,
         center=(0, 0, -70))
    dims = {
        "flange_od_mm": R_FLANGE * 2,
        "bore_mm": R_BORE * 2,
        "lead_mm": LEAD,
        "turns": round(THREAD_LEN / LEAD, 2),
        "covers_hole_up_to_mm": 140,
    }
    (OUT / "report.json").write_text(json.dumps(dims, indent=2))
    explainer(Image.open(PREV / "assembled.png"), Image.open(PREV / "exploded.png"), dims)
    print("DONE", flush=True)


if __name__ == "__main__":
    main()
