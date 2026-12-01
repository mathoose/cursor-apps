"""GridShelf v6.6 / universal peg + hole (gridshelf_pegs.json) / joinable drop-in tabs + bowtie hub keys + 20 mm border rails + kitchen items - modular stackable cabinet shelf on a 20 mm grid (Mathoose3Dprints).
usage: python build.py            -> writes STL/ + info.json
Panels: N x M cells, square filleted through-holes on a 20 mm pitch.
Legs: separate columns with a press-fit square peg on each end (crush ribs).
Any shelf whose size is a multiple of 20 mm shares the same grid, so different sizes stack.
Pegs and holes are the universal standard in gridshelf_pegs.json (14.05 across ribs into 13.95 holes, 6 mm peg, hole deeper than the peg)."""
import json, os, math, numpy as np, trimesh
from manifold3d import Manifold, OpType
import draft_joint as DJ

from gridshelf_pegs import (
    HOLE_REF, HOLE_DEFAULT, HOLE_SIZES, HOLE, HOLE_R, HOLE_CH,
    PEG_LEN, PEG_CLR, PEG_TIP_CH, PEG_ROOT_CH, PEG_FLAT_CLR, PEG_BODY, PEG_ACROSS_DEFAULT,
    RIBS_PER_FACE, RIB_POS, RIB_BASE, RIB_TOP,
    FITS, FIT, FIT_LABEL, FIT_DEFAULT,
    HOLE_DEPTH_MIN, HOLE_DEPTH_CLEARANCE, HOLE_THROUGH_DEPTH,
)

# ------------------------------------------------------------------ PARAMETERS
PITCH      = 20.0    # grid pitch (mm)
T          = 12.7    # panel thickness (1/2"); equals HOLE_THROUGH_DEPTH
PANEL_R    = 3.0     # panel outer vertical corner radius
EDGE_R     = 1.0     # round-over of panel top/bottom outer edges
SHELVES    = {"shelf_10x6": (10, 6), "shelf_8x5": (8, 5)}   # max 12x12 on a P1P
FIT_SAMPLE_H = 24.0   # grip/column length; 3x the v4.1 8 mm stub, easier to pull out
TEXT_CAP = 3.5        # default engraved cap height (mm)
FIT_TEXT_CAP = 5.0    # larger, more legible labels on the v5 fit-test pegs and coupon
TEXT_DEPTH = 0.5      # deboss depth (mm); 0.4-0.6 range, 2-3 layers at 0.2 mm
TEXT_STROKE_MIN = 1.0 # mm stem width on bed-face labels (2.5 nozzle widths; floor 0.8)
COUPON_FLANGE = 14.0  # solid strip on the coupon for per-hole size labels (room for 5 mm type)
COUPON_PITCH = 24.0   # hole spacing on the coupon only (wider than the 20 mm grid so 5 mm labels don't crowd)
FIT_PLATE_PEG_PITCH = 42.0  # lying pegs are 36 mm long (24+12); 42 mm leaves a 6 mm gap

COL        = 18.0    # leg column cross-section (sits on 2 mm of rib all round the hole)
COL_R      = 3.0     # column corner radius (+y / top side; bed-side corners are COL_CB chamfers)
COL_CB     = 3.0     # rise of the bed-side column-corner chamfers (run is shorter, see CH_BED_DEG)
CH_BED_DEG = 50.0    # bed-side corner chamfers, degrees from the bed. Must be >45 so they print with no supports.
SHOULDER   = 17.0    # flat bearing shoulder width (bears on flat panel outside the 15 mm hole chamfer)
COL_CH     = 0.5     # 45 deg chamfer from shoulder out to the column (keeps the upright-print overhang short)
FOOT_CH    = 0.6     # base-leg foot: 50 deg lead-in on the three free sides; the bed face stays coplanar to the foot
LEG_GAPS   = [50, 100, 150]   # clear gap between shelves = column height
NQ         = 10      # segments per quarter circle

# ------------------------------------------------------------------ helpers
def rrect(x0, x1, y0, y1, r, z, n=NQ):
    r = max(min(r, (x1-x0)/2, (y1-y0)/2), 0.01)
    cs = [(x1-r, y1-r, 0), (x0+r, y1-r, 1), (x0+r, y0+r, 2), (x1-r, y0+r, 3)]
    pts = []
    for cx, cy, k in cs:
        for i in range(n+1):
            a = k*np.pi/2 + np.pi/2*i/n
            pts.append((cx+r*np.cos(a), cy+r*np.sin(a), z))
    return pts

def hull_levels(box, r, levels):
    """box=(x0,x1,y0,y1) at inset 0; levels=[(z,inset),..] one convex piece"""
    x0, x1, y0, y1 = box; P = []
    for z, u in levels:
        P += rrect(x0+u, x1-u, y0+u, y1-u, r-u, z)
    return Manifold.hull_points(np.array(P))

def union(ms): return Manifold.batch_boolean(ms, OpType.Add)

def chamfer_run(rise):
    """horizontal inset of a bed-side chamfer for a given vertical rise, at CH_BED_DEG from the bed."""
    return float(rise) / np.tan(np.deg2rad(CH_BED_DEG))

def to_tm(m):
    mm = m.to_mesh(); return trimesh.Trimesh(np.array(mm.vert_properties)[:, :3], np.array(mm.tri_verts), process=True)

# ------------------------------------------------------------------ engraved text (DejaVu Sans Bold outlines, support-free recesses)
from manifold3d import CrossSection, FillRule, JoinType
_GLYPH_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "designer", "glyphs.json")
_GLYPHS = json.load(open(_GLYPH_PATH))
CAP_EM = 0.72906   # typographic cap height of 'H' at em size 1

def _text_stroke_offset(cap, stroke):
    """Positive CrossSection offset that brings a DejaVu Sans Bold I-stem up to `stroke` mm."""
    if stroke is None or stroke <= 0:
        return 0.0
    # Measured I-stem of the baked Bold glyphs at cap 2.5 mm is 0.645 mm.
    stem = 0.645 * (float(cap) / 2.5)
    return max(0.0, 0.5 * (float(stroke) - stem))


def text_cs(s, cap=TEXT_CAP, stroke=0.0):
    """2D CrossSection of `s`. Returns (cs, width) with the left of the first glyph at x=0 and baseline at y=0.
    `stroke` is a minimum stem width in mm; 0 keeps the raw Bold outlines."""
    em = cap / CAP_EM
    contours, x = [], 0.0
    for ch in s:
        g = _GLYPHS[ch]
        for poly in g["polys"]:
            pts = np.array(poly, float) * em
            pts[:, 0] += x
            contours.append(pts)
        x += g["adv"] * em
    cs = CrossSection(contours, FillRule.EvenOdd)
    off = _text_stroke_offset(cap, stroke)
    if off > 1e-6:
        cs = cs.offset(off, JoinType.Round)
        x = x + 2.0 * off
    return cs, x

def text_body(s, cap=TEXT_CAP, depth=TEXT_DEPTH, stroke=0.0):
    cs, w = text_cs(s, cap, stroke=stroke)
    return cs.extrude(depth), w, cap

def text_on_top(s, x0, y0, z_top, cap=TEXT_CAP, depth=TEXT_DEPTH, center=True):
    """recess cutter sitting on a +Z face (coupon top). If center, (x0,y0) is the ink-bbox centre."""
    body, w, h = text_body(s, cap, depth)
    bb = body.bounding_box()
    if center:
        x0 = x0 - (bb[0] + bb[3]) / 2
        y0 = y0 - (bb[1] + bb[4]) / 2
    # extruded in +Z; flip so it extends downward from z_top+0.05
    return body.mirror((0, 0, 1)).translate((x0, y0, z_top + 0.05))

LABEL_MARGIN = 1.0  # mm; labels must stay this far inside the bed-face outline

def text_glyph_points(s, x0, y0, cap=TEXT_CAP, center=True, x_mirror=True):
    """XY ink-outline points of `s`, optionally X-mirrored and centred on (x0,y0)."""
    em = cap / CAP_EM
    pts = []
    x = 0.0
    for ch in s:
        g = _GLYPHS[ch]
        for poly in g["polys"]:
            p = np.array(poly, float) * em
            p[:, 0] += x
            pts.append(p)
        x += g["adv"] * em
    if not pts:
        return np.zeros((0, 2))
    allp = np.vstack(pts)
    if x_mirror:
        allp[:, 0] *= -1.0
    if center:
        mid = 0.5 * (allp.min(0) + allp.max(0))
        allp = allp - mid
    allp[:, 0] += x0
    allp[:, 1] += y0
    return allp

def text_on_bed(s, x0, y0, z_bed=0.0, cap=TEXT_CAP, depth=TEXT_DEPTH, center=True, yaw=0.0, stroke=None):
    """Deboss into the print bed face (solid is at z >= z_bed). Text is X-mirrored
    so it reads correctly when the part is flipped. Cutter extends +Z into the solid.
    yaw is an optional rotation in degrees about +Z, applied after the X-mirror.
    stroke defaults to TEXT_STROKE_MIN (1.0 mm) so bed-face ink is at least two
    nozzle widths; pass stroke=0 to keep the raw Bold outlines (tight webs)."""
    if stroke is None:
        stroke = TEXT_STROKE_MIN
    body, w, h = text_body(s, cap, depth, stroke=stroke)
    body = body.mirror((1, 0, 0))
    if center:
        bb = body.bounding_box()
        body = body.translate((-(bb[0] + bb[3]) / 2, -(bb[1] + bb[4]) / 2, 0))
    if abs(float(yaw)) > 1e-9:
        body = body.rotate((0, 0, float(yaw)))
    return body.translate((x0, y0, z_bed - 0.05))

def text_on_face_down(s, x0, y0, z_face, cap=TEXT_CAP, depth=TEXT_DEPTH, center=True):
    """Deboss into a downward-facing +Z face (solid is below z_face), X-mirrored.
    Used for a corner lip top that becomes the bed after the part is inverted."""
    body, w, h = text_body(s, cap, depth)
    body = body.mirror((1, 0, 0))
    bb = body.bounding_box()
    if center:
        x0 = x0 - (bb[0] + bb[3]) / 2
        y0 = y0 - (bb[1] + bb[4]) / 2
    return body.mirror((0, 0, 1)).translate((x0, y0, z_face + 0.05))

def _ytop():
    return -(HOLE_REF/2 - PEG_FLAT_CLR) + COL

def text_on_leg_top(s, zc, cap=TEXT_CAP, depth=TEXT_DEPTH, along='x'):
    """recess cutter on the leg's +Y face (looks up when the leg is printed lying).
    along='x': string runs across the 18 mm column width (for short fit pegs).
    along='z': string runs along the column (for long faces)."""
    body, w, h = text_body(s, cap, depth)
    bb = body.bounding_box()
    ytop = _ytop()
    if along == 'z':
        # String along the column, cap across the 18 mm width, depth into the +Y face
        # (the UP face when the peg is printed lying). After lying(), this reads
        # left-to-right, tops up, from above as printed.
        m = body.rotate((0, 0, -90)).rotate((90, 0, 0)).mirror((1, 0, 0))
        bb = m.bounding_box()
        cx, cy, cz = 0.5*(bb[0]+bb[3]), bb[4], 0.5*(bb[2]+bb[5])
        return m.translate((-cx, ytop + 0.05 - cy, zc - cz))
    # along X: Rx(90) then mirror Z so, after lying_label (lying + Rz 90),
    # the engraved value reads left-to-right, tops up, from above as printed.
    m = body.rotate((90, 0, 0)).mirror((0, 0, 1))
    bb = m.bounding_box()
    return m.translate((-(bb[0] + bb[3]) / 2, ytop + 0.05 - bb[4], zc - (bb[2] + bb[5]) / 2))

# ------------------------------------------------------------------ panel
def hole_cutter(cx, cy, hole=None):
    hole = HOLE_DEFAULT if hole is None else float(hole)
    h = hole/2; b = (cx-h, cx+h, cy-h, cy+h); e = 0.02
    # bottom entrance: CH_BED_DEG from the bed (support-free); top entrance: 45 deg (faces up)
    bot_run = chamfer_run(HOLE_CH)
    return union([
        hull_levels(b, HOLE_R, [(-e, -bot_run-e), (HOLE_CH, 0)]),
        hull_levels(b, HOLE_R, [(HOLE_CH-e, 0), (T-HOLE_CH+e, 0)]),
        hull_levels(b, HOLE_R, [(T-HOLE_CH, 0), (T+e, -HOLE_CH-e)]),
    ])

def panel_levels():
    """Bottom: CH_BED_DEG chamfer so a flat-printed panel needs no supports.
    Top: keep the 1 mm round-over (faces up)."""
    levels = [(0.0, chamfer_run(EDGE_R)), (EDGE_R, 0.0)]
    for i in range(6):
        a = np.pi/2*i/5; levels.append((T-EDGE_R+EDGE_R*np.sin(a), EDGE_R*(1-np.cos(a))))
    return levels

def panel(nx, ny, hole=None):
    hole = HOLE_DEFAULT if hole is None else float(hole)
    W, D = nx*PITCH, ny*PITCH
    body = hull_levels((0, W, 0, D), PANEL_R, panel_levels())
    holes = union([hole_cutter((i+.5)*PITCH, (j+.5)*PITCH, hole) for i in range(nx) for j in range(ny)])
    return body - holes

# original panel() is overridden below by the jointed version
# ------------------------------------------------------------------ drop-in joints (v6.2)
# Primary: through-thickness puzzle-dovetail tabs. The profile lives in the
# XY (shelf) plane and is CONSTANT along Z, so every panel drops straight
# down onto its neighbours. 30° flanks (KapyCAD recommended 20–30°), 8 mm
# deep, 6 mm neck, head ≈ 15.2 mm. A 0.4 mm lead chamfer on the male's
# bed-side tip and on the female's top inner edge makes starting easy;
# both print flat with supports off. Pegs / the hub retain the joint in Z
# (a constant-profile tab can otherwise lift out).
#
# Alternative: butterfly / bowtie keys, also dropped in from above, into
# through-thickness pockets on the test coupons (or floored pockets in the
# 22 mm hub plate). Keys print separately. Same 0.10–0.30 mm clearance
# family as the tabs.
#
# The v6.1 rising-wedge *sliding* dovetail is withdrawn. Its U-Z profile
# was actually constant along the slide (so it *was* a valid sliding
# dovetail on the panels and the hub cap), but the test coupons had solid
# end caps that collided at the engaged mate, the 2×2 assembly GIF parked
# the back row 10 mm into the front row (~20 cm³ clips), and a long
# sliding seam is a poor fit for a 2×2 drop-together shelf.
JOINT_OVERLAP = PITCH          # 20 mm, one cell — tiling origins unchanged
JOINT_CLR_DEFAULT = 0.20       # mm per face; test 0.10–0.30 on the plate
JOINT_CLRS = [0.10, 0.15, 0.20, 0.25, 0.30]
TAB_DEPTH = 8.0                # mm the tab protrudes into the mate
TAB_NECK = 6.0                 # mm width at the seam
TAB_ANG = 30.0                 # degrees; head = neck + 2*depth*tan(ang) ≈ 15.24
TAB_CORNER = 20.0              # keep-out from a crossing corner (one cell)
TAB_PITCH = 40.0               # target spacing between tab centres
TAB_LEAD = 0.4                 # bed-side male chamfer / female top lead (mm)
TAB_FACE_GAP = 0.10            # air at the butt face so coplanar faces don't clip
JOINT_CORNER = TAB_CORNER      # alias used as the crossing keep-out
KEY_SPAN = 16.0                # bowtie length across the seam (8 mm per side)
KEY_END = 10.0                 # flared end width
KEY_NECK = 5.0                 # waist width on the seam
KEY_THICK_PANEL = T            # through-thickness keys on the test plate
HUB_KEY_THICK = 6.0            # Z-drop from the column top face, floored pocket
HUB_KEY_LEN = 10.0             # along-column width of a hub bowtie (end width)
BED_PRESETS = {
    "P1P": (256.0, 256.0),
    "X1": (256.0, 256.0),
    "A1": (256.0, 256.0),
    "A1 mini": (180.0, 180.0),
    "Snapmaker U1": (270.0, 270.0),  # official printable volume 270 x 270 x 270
}
BED_MARGIN = 6.0               # leave this much off the plate edges
WALL_CLEAR_DEFAULT = 10.0      # mm PER SIDE. See plan_cabinet() docstring.


def _cs_of(poly):
    p = list(poly)
    a = 0.0
    for i in range(len(p)):
        x1, y1 = p[i]; x2, y2 = p[(i + 1) % len(p)]
        a += x1 * y2 - x2 * y1
    if a < 0:
        p = list(reversed(p))
    return CrossSection([p], FillRule.NonZero)


def _tab_cs(clr=0.0):
    """(u, t) cross-section of a puzzle dovetail, centred on t=0, u=0 at the seam.
    clr > 0 shrinks (male); clr < 0 expands (female cutter)."""
    flare = TAB_DEPTH * math.tan(math.radians(TAB_ANG))
    n2 = TAB_NECK / 2.0
    h2 = n2 + flare
    cs = _cs_of([(0.0, -n2), (TAB_DEPTH, -h2), (TAB_DEPTH, h2), (0.0, n2)])
    if abs(clr) > 1e-9:
        cs = cs.offset(-float(clr))
        if cs.is_empty() or cs.area() <= 0.2:
            return None
    return cs


def _tab_solid(t_c, clr=0.0, lead=True, z0=0.0, z1=None):
    """Tab centred at t=t_c in the canonical frame (u, t, z)."""
    if z1 is None:
        z1 = T
    cs = _tab_cs(clr)
    if cs is None:
        return None
    h = z1 - z0
    if h < 0.2:
        return None
    if lead and clr >= -1e-12:
        bot = cs.offset(-TAB_LEAD)
        if bot.is_empty() or bot.area() <= 0.15:
            m = cs.extrude(h).translate((0, 0, z0))
        else:
            m0 = bot.extrude(0.02).translate((0, 0, z0))
            m1 = cs.extrude(0.02).translate((0, 0, z0 + TAB_LEAD))
            m2 = cs.extrude(max(h - TAB_LEAD, 0.02)).translate((0, 0, z0 + TAB_LEAD))
            m = Manifold.batch_hull([m0, m1]) + m2
    else:
        m = cs.extrude(h).translate((0, 0, z0))
    return m.translate((0, t_c, 0))


def _tab_cutter(t_c, clr, lead_top=True):
    """Female socket cutter (expanded by clr), through the panel, with a
    slightly larger lead at the top face so the male starts easily."""
    cav = _tab_solid(t_c, clr=-float(clr), lead=False, z0=-0.2, z1=T + 0.2)
    if cav is None:
        return None
    if not lead_top:
        return cav
    top = _tab_solid(t_c, clr=-(float(clr) + TAB_LEAD), lead=False,
                     z0=T - TAB_LEAD, z1=T + 0.4)
    return cav if top is None else cav + top


def _tab_sites(length, has0, has1):
    """Centres of puzzle tabs along an edge of `length` mm."""
    lo = TAB_CORNER if has0 else 14.0
    hi = length - (TAB_CORNER if has1 else 14.0)
    flare = TAB_DEPTH * math.tan(math.radians(TAB_ANG))
    half = TAB_NECK / 2.0 + flare + 1.0
    if hi - lo < 2 * half + 2.0:
        return []
    ulo, uhi = lo + half, hi - half
    span = uhi - ulo
    n = max(1, int(round((hi - lo) / TAB_PITCH)))
    min_pitch = 2 * half + 2.0
    while n > 1 and (span / (n - 1)) < min_pitch - 1e-6:
        n -= 1
    if n == 1:
        return [0.5 * (ulo + uhi)]
    return [float(x) for x in np.linspace(ulo, uhi, n)]


def _overlap_relief(t0, t1, u0=-TAB_FACE_GAP, u1=None, z_pad=0.2):
    """Full-thickness block that empties a male's overlap lip from t0..t1."""
    if u1 is None:
        u1 = JOINT_OVERLAP + 0.2
    if t1 - t0 < 0.5 or u1 - u0 < 0.2:
        return None
    return Manifold.cube((u1 - u0, t1 - t0, T + 2 * z_pad), False).translate((u0, t0, -z_pad))


def _place_edge(m, edge, W, D, kind='male'):
    """Map a solid from the canonical frame (u along +X, t along +Y, origin at the
    overlap start on the *owner's holed-body side*, u increasing toward the mate)
    onto a panel edge. `kind` is 'male' or 'female'. A female on W/S uses the same
    u-direction as a male on E/N so the socket lines up with the tab in world space.
    """
    if m is None:
        return None
    if edge == 'E' and kind == 'male':
        return m.translate((W - JOINT_OVERLAP, 0, 0))
    if edge == 'E' and kind == 'female':
        return m.mirror((1, 0, 0)).translate((W, 0, 0))
    if edge == 'W' and kind == 'female':
        return m
    if edge == 'W' and kind == 'male':
        return m.mirror((1, 0, 0)).translate((JOINT_OVERLAP, 0, 0))
    n = m.rotate((0, 0, -90)).mirror((0, 1, 0))
    if edge == 'N' and kind == 'male':
        return n.translate((0, D - JOINT_OVERLAP, 0))
    if edge == 'N' and kind == 'female':
        return n.mirror((0, 1, 0)).translate((0, D, 0))
    if edge == 'S' and kind == 'female':
        return n
    if edge == 'S' and kind == 'male':
        return n.mirror((0, 1, 0)).translate((0, JOINT_OVERLAP, 0))
    raise ValueError((edge, kind))


def panel(nx, ny, hole=None, joints=None, joint_clr=None, open_ends=None):
    """nx x ny cell panel, 20 mm pitch. `joints` is a dict of edge -> 'male'|'female'
    for edges in E/W/N/S. Joint edges skip the hole in that overlap cell.
    `open_ends` is accepted for call-site compatibility but ignored: v6.2 tabs
    drop in along +Z, so there is no slide direction. Crossing joints
    automatically stop short of the corner."""
    hole = HOLE_DEFAULT if hole is None else float(hole)
    joints = joints or {}
    clr = JOINT_CLR_DEFAULT if joint_clr is None else float(joint_clr)
    W, D = nx * PITCH, ny * PITCH
    body = hull_levels((0, W, 0, D), PANEL_R, panel_levels())
    skip_i, skip_j = set(), set()
    if joints.get('E'):
        skip_i.add(nx - 1)
    if joints.get('W'):
        skip_i.add(0)
    if joints.get('N'):
        skip_j.add(ny - 1)
    if joints.get('S'):
        skip_j.add(0)
    holes = [hole_cutter((i + .5) * PITCH, (j + .5) * PITCH, hole)
             for i in range(nx) for j in range(ny)
             if i not in skip_i and j not in skip_j]
    if holes:
        body = body - union(holes)

    for edge, kind in joints.items():
        if kind not in ('male', 'female'):
            continue
        length = D if edge in ('E', 'W') else W
        if edge in ('E', 'W'):
            has0, has1 = bool(joints.get('S')), bool(joints.get('N'))
        else:
            has0, has1 = bool(joints.get('W')), bool(joints.get('E'))
        sites = _tab_sites(length, has0, has1)
        if kind == 'male':
            relief = _overlap_relief(-0.5, length + 0.5)
            body = body - _place_edge(relief, edge, W, D, kind)
            tabs = [_tab_solid(tc, clr=0.0, lead=True) for tc in sites]
            tabs = [t for t in tabs if t is not None]
            if tabs:
                body = body + _place_edge(union(tabs), edge, W, D, kind)
        else:
            cuts = [_tab_cutter(tc, clr, lead_top=True) for tc in sites]
            cuts = [c for c in cuts if c is not None]
            if cuts:
                body = body - _place_edge(union(cuts), edge, W, D, kind)
    return body

# ------------------------------------------------------------------ cabinet planning

def max_cells_on_bed(bed_mm, margin=BED_MARGIN):
    return max(int((bed_mm - margin) // PITCH), 1)

def split_cells(n_cells, max_cells):
    """Split n_cells of assembled grid into the fewest tiles each <= max_cells,
    overlapping 1 cell at every seam. Returns a list of per-tile cell counts."""
    n_cells = int(n_cells)
    if n_cells <= max_cells:
        return [n_cells]
    if max_cells < 2:
        raise ValueError("build plate is too small for a jointed tile (need >= 2 cells / 40 mm)")
    for k in range(2, n_cells + 1):
        total = n_cells + (k - 1)          # each seam adds one overlap cell
        if (total + k - 1) // k <= max_cells:
            base, rem = divmod(total, k)
            sizes = [base + (1 if i < rem else 0) for i in range(k)]
            if all(2 <= s <= max_cells for s in sizes):
                return sizes
    raise ValueError(f"cannot split {n_cells} cells onto a {max_cells}-cell bed")

def plan_tiles(nx, ny, bed_w, bed_d, margin=BED_MARGIN):
    """Return tiles: list of dicts with ix, iy, nx, ny, ox, oy (mm origin), joints, open_ends."""
    mx, my = max_cells_on_bed(bed_w, margin), max_cells_on_bed(bed_d, margin)
    xs, ys = split_cells(nx, mx), split_cells(ny, my)
    # origins in cells: each next tile starts (size - 1) cells later
    x0, tiles = 0, []
    cx_off = [0]
    for s in xs[:-1]:
        cx_off.append(cx_off[-1] + s - 1)
    cy_off = [0]
    for s in ys[:-1]:
        cy_off.append(cy_off[-1] + s - 1)
    for iy, ny_i in enumerate(ys):
        for ix, nx_i in enumerate(xs):
            joints, opens = {}, {}
            if ix > 0:
                joints['W'] = 'female'
                opens['W'] = 'start'
            if ix < len(xs) - 1:
                joints['E'] = 'male'
                opens['E'] = 'start'
            if iy > 0:
                joints['S'] = 'female'
                opens['S'] = 'start'
            if iy < len(ys) - 1:
                joints['N'] = 'male'
                opens['N'] = 'start'
            tiles.append(dict(
                ix=ix, iy=iy, nx=nx_i, ny=ny_i,
                ox=cx_off[ix] * PITCH, oy=cy_off[iy] * PITCH,
                joints=joints, open_ends=opens,
                name=f"panel_{chr(65+iy*len(xs)+ix)}_{nx_i}x{ny_i}",
            ))
    return tiles, xs, ys

def snap_shelf(interior_w, interior_d, wall_clear=WALL_CLEAR_DEFAULT):
    """wall_clear is mm PER SIDE. Shelf is then snapped down to a multiple of 20 mm.
    For a 400 x 280 cabinet at the 10 mm default this is 380 x 260 (19 x 13 cells),
    which is also what you get if you asked for 5 mm per side (10 mm total) and then
    snapped to the grid."""
    nx = max(int((interior_w - 2 * wall_clear) // PITCH), 1)
    ny = max(int((interior_d - 2 * wall_clear) // PITCH), 1)
    return nx, ny, nx * PITCH, ny * PITCH

MIN_TOP_OPENING = 60.0  # mm of usable space above the top of the topmost shelf.
                         # The cabinet top is never a "shelf"; never jam a panel under the soffit.
MIN_GAP = 10.0           # shortest clear opening we will plan

def leg_printed_length(height, base=False):
    """As-printed length of a leg or hub column (lying), in mm."""
    return float(height) + (PEG_LEN if base else 2 * PEG_LEN)


def suggest_leg_heights(interior_h, n_shelves, wall_clear=WALL_CLEAR_DEFAULT, top_clear=None):
    """n_shelves is the number of shelf panels (not counting the cabinet floor,
    and not counting the cabinet top — the soffit is never a shelf). Heights
    are clear gaps: first is a base-leg (floor to first underside); the rest
    are standard legs (shelf-top to next underside). The top of the topmost
    shelf always leaves at least MIN_TOP_OPENING (60 mm) of usable space
    under the cabinet top. If the requested shelf count cannot do that, it
    is reduced (possibly to zero)."""
    if top_clear is None:
        top_clear = max(float(wall_clear), MIN_TOP_OPENING)
    else:
        top_clear = max(float(top_clear), MIN_TOP_OPENING)
    requested = max(int(n_shelves), 0)
    max_n = int((float(interior_h) - top_clear) // (T + MIN_GAP))
    max_n = max(max_n, 0)
    n = min(requested, max_n)
    if n == 0:
        return dict(heights=[], base_h=None, standard_h=[], n_shelves=0,
                    stack=0.0, top_clearance=round(float(interior_h), 2),
                    requested=requested, reduced=requested > 0,
                    min_top_opening=MIN_TOP_OPENING,
                    note=("No shelf: not enough height for a shelf plus a usable opening under the top." if requested > 0 else None))
    usable = float(interior_h) - top_clear
    gaps_space = usable - n * T
    h = max(MIN_GAP, math.floor(gaps_space / n))
    heights = [h] * n
    total = sum(heights) + n * T
    note = None
    if n < requested:
        note = (f"Reduced from {requested} shelves to {n} so the top shelf "
                f"leaves at least {MIN_TOP_OPENING:.0f} mm under the cabinet top.")
    return dict(heights=heights, base_h=heights[0], standard_h=heights[1:] or [],
                n_shelves=n, stack=round(total, 2),
                top_clearance=round(float(interior_h) - total, 2),
                requested=requested, reduced=n < requested,
                min_top_opening=MIN_TOP_OPENING, note=note)


def halfway_shelf_heights(interior_h):
    """One shelf at the halfway mark: the shelf mid-plane sits at H/2, and
    the opening above the shelf is still at least MIN_TOP_OPENING."""
    mid = float(interior_h) / 2.0
    base_h = math.floor(mid - T / 2.0)
    if base_h < MIN_GAP:
        base_h = MIN_GAP
    top_of_shelf = base_h + T
    if float(interior_h) - top_of_shelf < MIN_TOP_OPENING:
        base_h = math.floor(float(interior_h) - MIN_TOP_OPENING - T)
        base_h = max(base_h, MIN_GAP)
        top_of_shelf = base_h + T
    return suggest_leg_heights(interior_h, 1, top_clear=float(interior_h) - top_of_shelf)


def module_footprint(w, d):
    """Snap a freestanding module footprint down onto the 20 mm grid."""
    nx = max(int(float(w) // PITCH), 1)
    ny = max(int(float(d) // PITCH), 1)
    return nx, ny, nx * PITCH, ny * PITCH


def module_plan(w, d, h, name=None):
    """A freestanding GridShelf module. W×D snap to the 20 mm grid; H is the
    overall height including one top shelf (base clear gap = H − T)."""
    nx, ny, W, D = module_footprint(w, d)
    overall = float(h)
    base_h = math.floor(overall - T)
    if base_h < MIN_GAP:
        base_h = MIN_GAP
        overall = base_h + T
    return dict(
        name=name or f"{int(w)}×{int(d)}×{int(h)}",
        requested=(float(w), float(d), float(h)),
        nx=nx, ny=ny, W=W, D=D,
        overall=round(overall, 2),
        base_h=base_h,
        printed_base=leg_printed_length(base_h, base=True),
        note=(None if (W == float(w) and D == float(d))
              else f"Footprint snaps to {W:.0f}×{D:.0f} mm ({nx}×{ny} cells) on the 20 mm grid."),
    )

def plan_cabinet(interior_w, interior_d, interior_h, n_shelves=2,
                 wall_clear=WALL_CLEAR_DEFAULT, bed=None, bed_name="P1P",
                 joint_clr=None, hole=None, top_clear=None):
    """Plan a joinable cabinet insert.
    wall_clear default 10 mm PER SIDE (his '10 mm tolerance'). The shelf is then
    snapped down onto the 20 mm hole grid, so a 400 x 280 opening becomes 380 x 260
    with exactly 10 mm of clearance on all four sides.
    """
    import math as _math  # already imported? we need math at module level
    bed = bed or BED_PRESETS.get(bed_name, BED_PRESETS["P1P"])
    bed_w, bed_d = float(bed[0]), float(bed[1])
    nx, ny, W, D = snap_shelf(interior_w, interior_d, wall_clear)
    tiles, xs, ys = plan_tiles(nx, ny, bed_w, bed_d)
    legs = suggest_leg_heights(interior_h, n_shelves, wall_clear, top_clear)
    # cx_off / cy_off are implicit in the tile origins; recompute for the layout
    cx_off = [0]
    for s in xs[:-1]:
        cx_off.append(cx_off[-1] + s - 1)
    cy_off = [0]
    for s in ys[:-1]:
        cy_off.append(cy_off[-1] + s - 1)
    layout = plan_leg_layout(nx, ny, xs, ys, cx_off, cy_off)
    sag = shelf_sag_mm(W, D)
    # Use the *planned* shelf count (may be lower than requested so the top opening stays usable).
    n_shelves = int(legs["n_shelves"])
    bom = []
    def _tier_bom(base, n=1):
        tag = "base" if base else "standard"
        if not legs["heights"]:
            return []
        h = legs["heights"][0 if base else (1 if len(legs["heights"]) > 1 else 0)]
        printed = leg_printed_length(h, base=base)
        setting = f"Height = {h:g} mm (clear opening)"
        rows = [dict(item=f"{tag} corner leg", qty=4 * n, height=h, printed=printed,
                     type=tag, setting=setting, role="corner",
                     file=f"leg_{'base_' if base else ''}{int(h)}_x4")]
        if layout["n_hubs_cross"]:
            rows.append(dict(item=f"{tag} center hub (spine + cap + bowtie key)",
                             qty=layout["n_hubs_cross"] * n, height=h, printed=printed,
                             type=f"{tag} hub", setting=setting, role="hub-cross",
                             file=f"hub_{'base_' if base else ''}{int(h)}_cross"))
        if layout["n_hubs_tee"]:
            rows.append(dict(item=f"{tag} T-hub (1 piece)", qty=layout["n_hubs_tee"] * n,
                             height=h, printed=printed, type=f"{tag} T-hub", setting=setting,
                             role="hub-T", file=f"hub_{'base_' if base else ''}{int(h)}_T"))
        return rows
    if n_shelves >= 1:
        bom += _tier_bom(True, 1)
    if n_shelves > 1:
        bom += _tier_bom(False, n_shelves - 1)
    return dict(
        nx=nx, ny=ny, W=W, D=D,
        leftover_w=round(interior_w - W, 2), leftover_d=round(interior_d - D, 2),
        wall_clear=wall_clear, bed=(bed_w, bed_d), bed_name=bed_name,
        tiles=tiles, split=[xs, ys], n_panels=len(tiles),
        joint_clr=JOINT_CLR_DEFAULT if joint_clr is None else joint_clr,
        hole=HOLE_DEFAULT if hole is None else hole,
        legs=legs, n_shelves=n_shelves,
        interior=(interior_w, interior_d, interior_h),
        layout=layout, sag=sag, bom=bom,
        supports_per_tier=layout["per_tier"],
    )

# ------------------------------------------------------------------ drop-in test coupons

def _joint_coupon_body(w, d):
    return hull_levels((0, w, 0, d), PANEL_R, panel_levels())


# Male grip is 28 mm so a 5 mm "0.20" number sits on the bed face with a 1 mm margin
# inside the 50° bed chamfer. The tab itself is unchanged. Key bars are 30 mm wide
# for the same reason (the pocket eats 8 mm of one edge).
COUPON_GRIP = 28.0
KEY_BAR_W = 30.0
KEY_BAR_D = 28.0


def tab_male_coupon(clr, length=24.0, tab=16.0, extra_labels=True):
    """Male puzzle-tab coupon: one through-thickness tab, drop in from above.
    Debossed labels on the bed face, X-mirrored; flip the piece to read them."""
    W = COUPON_GRIP
    D = max(length, 28.0)
    body = _joint_coupon_body(W, D)
    t_c = D / 2.0
    ten = _tab_solid(t_c, clr=0.0, lead=True)
    if ten is not None:
        body = body + ten.translate((W, 0.0, 0.0))
    lab = f"{clr:.2f}"
    cx = W / 2.0
    body = body - text_on_bed(lab, cx, D / 2.0, cap=FIT_TEXT_CAP)
    if extra_labels:
        body = body - text_on_bed("MALE", cx, 5.8, cap=3.2)
        body = body - text_on_bed("TAB", cx, D - 5.8, cap=3.2)
    return body


def tab_female_coupon(clr, length=24.0, tab=16.0, extra_labels=True):
    """Female puzzle-tab coupon: hold still, drop the matching male in from above.
    Debossed labels on the bed face, X-mirrored; flip the piece to read them."""
    W = tab + JOINT_OVERLAP
    D = max(length, 28.0)
    body = _joint_coupon_body(W, D)
    t_c = D / 2.0
    cut = _tab_cutter(t_c, clr, lead_top=True)
    if cut is not None:
        body = body - _place_edge(cut, 'W', W, D, 'female')
    lab = f"{clr:.2f}"
    # Sit east of the 8 mm socket, centred in the remaining 28 mm grip, 1 mm inside the bed outline.
    cx = (TAB_DEPTH + W) / 2.0  # 22, mid of the solid east of the 8 mm socket
    body = body - text_on_bed(lab, cx, D / 2.0, cap=FIT_TEXT_CAP)
    if extra_labels:
        body = body - text_on_bed("FEMALE", cx, 5.8, cap=3.2)
        body = body - text_on_bed("TAB", cx, D - 5.8, cap=3.2)
    return body


# Backward-compatible names (designer + older scripts)
def slide_male_coupon(clr, length=24.0, tab=16.0, extra_labels=True):
    return tab_male_coupon(clr, length=length, tab=tab, extra_labels=extra_labels)


def slide_female_coupon(clr, length=24.0, tab=16.0, extra_labels=True):
    return tab_female_coupon(clr, length=length, tab=tab, extra_labels=extra_labels)


def _bowtie_cs(span, neck, end, clr=0.0):
    """Bowtie / butterfly in (u, t): waist at u=0, flared ends at u=±span/2."""
    s = span / 2.0
    n2 = neck / 2.0
    e2 = end / 2.0
    cs = _cs_of([(-s, -e2), (-s, e2), (0.0, n2), (s, e2), (s, -e2), (0.0, -n2)])
    if abs(clr) > 1e-9:
        cs = cs.offset(-float(clr))
        if cs.is_empty() or cs.area() <= 0.2:
            return None
    return cs


def bowtie_key(clr, thick=None, span=None, neck=None, end=None, label=True):
    """A separate bowtie key, printed flat (profile in XY). clr shrinks the key."""
    thick = KEY_THICK_PANEL if thick is None else float(thick)
    span = KEY_SPAN if span is None else float(span)
    neck = KEY_NECK if neck is None else float(neck)
    end = KEY_END if end is None else float(end)
    cs = _bowtie_cs(span, neck, end, clr=float(clr))
    if cs is None:
        return None
    # Stepped lead-in (not a hull): a bowtie is concave, and a convex hull
    # would fill the waist and make the key too fat to enter the pocket.
    # Lead-in is on the TOP (insertion tip). The bed is the full bowtie
    # outline so the X-mirrored bed-face number has a 1 mm margin. After
    # flipping to read the label, the lead is down and enters the pocket first.
    bot = cs.offset(-TAB_LEAD)
    if bot is None or bot.is_empty() or bot.area() <= 0.15:
        m = cs.extrude(thick)
    else:
        m = cs.extrude(max(thick - TAB_LEAD, 0.02)) + bot.extrude(TAB_LEAD).translate((0, 0, thick - TAB_LEAD))
    if label:
        lab = f"{clr:.2f}"
        # Cap 2.2 with the default 1.0 mm stem sits inside the smaller seam-key
        # bowtie (span 12, neck 5, end 10) with a 1 mm outline margin. The
        # previous cap 2.8 at (2.0, 0.0) clipped the flared end.
        m = m - text_on_bed(lab, -0.5, 0.0, cap=2.2)
    return m


def _bowtie_cutter(clr, thick=None, span=None, neck=None, end=None, z0=-0.2, z1=None, lead_top=True):
    thick = KEY_THICK_PANEL if thick is None else float(thick)
    span = KEY_SPAN if span is None else float(span)
    neck = KEY_NECK if neck is None else float(neck)
    end = KEY_END if end is None else float(end)
    if z1 is None:
        z1 = thick + 0.2
    cs = _bowtie_cs(span, neck, end, clr=-float(clr))
    if cs is None:
        return None
    cav = cs.extrude(z1 - z0).translate((0, 0, z0))
    if not lead_top:
        return cav
    top_cs = _bowtie_cs(span, neck, end, clr=-(float(clr) + TAB_LEAD))
    if top_cs is None:
        return cav
    top = top_cs.extrude(TAB_LEAD + 0.4).translate((0, 0, (z1 - 0.2) - TAB_LEAD))
    return cav + top


def key_pocket_bar(clr, side='L', width=None, depth=None, extra_labels=True):
    """Half of a bowtie test: a short bar with a half-pocket on the butt face.
    side 'L' keeps u <= 0 (pocket on the +u edge at x=width); 'R' keeps u >= 0
    (pocket on the -u edge at x=0). Two bars butt and the key drops in.
    Debossed labels on the bed face, X-mirrored; flip the piece to read them."""
    if width is None:
        width = KEY_BAR_W
    if depth is None:
        depth = KEY_BAR_D
    body = _joint_coupon_body(width, depth)
    cut = _bowtie_cutter(clr, thick=T, z0=-0.2, z1=T + 0.2, lead_top=True)
    if cut is None:
        return body
    tc = depth / 2.0
    cut = cut.translate((0, tc, 0))
    if side == 'L':
        body = body - cut.translate((width, 0, 0))
        cx = (width - KEY_SPAN / 2.0) / 2.0  # centre of the solid west of the pocket
    else:
        body = body - cut
        cx = (KEY_SPAN / 2.0 + width) / 2.0  # centre of the solid east of the pocket
    lab = f"{clr:.2f}"
    body = body - text_on_bed(lab, cx, depth / 2.0, cap=FIT_TEXT_CAP)
    if extra_labels:
        body = body - text_on_bed("KEY", cx, 5.8, cap=3.2)
        body = body - text_on_bed(side, cx, depth - 5.8, cap=3.2)
    return body


def slide_test_plate():
    """Joint-fit plate: 5 puzzle-tab pairs (0.10–0.30) plus 5 bowtie key +
    pocket-bar pairs at the same clearances. Short, flat, debossed labels,
    supports off. The clearance you pick here is JOINT_CLR_DEFAULT."""
    parts = []
    pitch_x = 70.0
    bar_w, coup_d = KEY_BAR_W, 32.0
    for i, clr in enumerate(JOINT_CLRS):
        x = i * pitch_x
        parts.append(tab_female_coupon(clr, length=24.0, tab=16.0).translate((x, 0, 0)))
        parts.append(tab_male_coupon(clr, length=24.0, tab=16.0).translate((x, coup_d + 8.0, 0)))
        y_key = 2 * (coup_d + 8.0)
        parts.append(key_pocket_bar(clr, side='L', width=bar_w, depth=KEY_BAR_D).translate((x, y_key, 0)))
        parts.append(key_pocket_bar(clr, side='R', width=bar_w, depth=KEY_BAR_D).translate((x + bar_w + 2.0, y_key, 0)))
        key = bowtie_key(clr, thick=KEY_THICK_PANEL)
        if key is not None:
            parts.append(key.translate((x + bar_w + 1.0, y_key + KEY_BAR_D + 8.0 + KEY_END / 2.0, 0)))
    return union(parts)


def joint_test_plate():
    return slide_test_plate()


def joint_test_pieces():
    """25 separate-body joint-test coupons: 5 clearances x (female, male, KEY L, KEY R, bowtie)."""
    out = []
    for clr in JOINT_CLRS:
        tag = f"{clr:.2f}"
        out.append((f"tab_female_{tag}", tab_female_coupon(clr, length=24.0, tab=16.0)))
        out.append((f"tab_male_{tag}", tab_male_coupon(clr, length=24.0, tab=16.0)))
        out.append((f"key_L_{tag}", key_pocket_bar(clr, side='L', width=22.0, depth=28.0)))
        out.append((f"key_R_{tag}", key_pocket_bar(clr, side='R', width=22.0, depth=28.0)))
        key = bowtie_key(clr, thick=KEY_THICK_PANEL)
        if key is not None:
            out.append((f"bowtie_key_{tag}", key))
    return out


# ------------------------------------------------------------------ 20 mm border rails (v6.4)
# A default-on frame around any holed GridShelf module. Everything is on the 20 mm
# grid, so a rail printed on an A1 mini can lock to a panel printed on a P1P.
# Primary join to a module: v6.3 pegs drop into the perimeter hole row (a border
# peg from above and a leg peg from below share the 12.7 mm through-hole).
# End-to-end chaining uses the same drop-in puzzle tabs as the panels — a 13.95 mm
# hole does not fit in the 16 mm rail, so ends are not peg/hole. One corner type
# (male on +X, female on +Y) plus female-west / male-east straights in 20 mm
# multiples cover any nx, ny >= 2, including a 2-cell edge where two corners meet.
# Straights longer than the bed are split; they chain without a splice piece.
BORDER_W = 20.0
BORDER_H = 16.0
BORDER_CH = 1.0
BORDER_R = 3.0


def border_max_cells(bed_w=256, margin=None):
    """Most cells a straight rail can take on a square bed, leaving room for the male tab."""
    if margin is None:
        margin = 6.0
    usable = float(bed_w) - 2.0 * float(margin) - TAB_DEPTH
    return max(1, int(usable // PITCH))


def split_straight_cells(n, max_cells=None):
    n = int(n)
    if n <= 0:
        return []
    mx = int(max_cells) if max_cells else border_max_cells()
    mx = max(1, mx)
    if n <= mx:
        return [n]
    parts, left = [], n
    while left > 0:
        take = min(mx, left)
        parts.append(int(take))
        left -= take
    return parts


def _border_body(x0, x1, y0, y1, z0=0.0, z1=None):
    if z1 is None:
        z1 = BORDER_H
    run = chamfer_run(BORDER_CH)
    return hull_levels((x0, x1, y0, y1), BORDER_R, [
        (z0, run), (z0 + BORDER_CH, 0.0), (z1 - BORDER_CH, 0.0), (z1, run),
    ])


def _butt_tab_cutter(t_c, clr, z0=None, z1=None):
    if z0 is None:
        z0 = BORDER_CH
    if z1 is None:
        z1 = BORDER_H - BORDER_CH
    cav = _tab_solid(t_c, clr=-float(clr), lead=False, z0=z0 - 0.2, z1=z1 + 0.2)
    if cav is None:
        return None
    top = _tab_solid(t_c, clr=-(float(clr) + TAB_LEAD), lead=False,
                     z0=z1 - TAB_LEAD, z1=z1 + 0.4)
    return cav if top is None else cav + top


def _text_on_border_bed(s, x, z, cap=None):
    """Deboss into the outer face (use y=0), which is the print bed after
    print_orient_straight. Text runs along +X, cap along +Z, X-mirrored so it
    reads when the rail is flipped. Cutter goes +Y into the body."""
    if cap is None:
        cap = 3.2
    body, w, h = text_body(s, cap, TEXT_DEPTH)
    m = body.mirror((1, 0, 0)).rotate((90, 0, 0))
    bb = m.bounding_box()
    return m.translate((x - 0.5 * (bb[0] + bb[3]), -0.05 - bb[1], z - 0.5 * (bb[2] + bb[5])))


def border_straight(n, delta=None, joint_clr=None, label=True):
    """n-cell straight rail in use pose: along +X, outer face at y=0, pegs down, female at x=0, male at x=n*20."""
    n = int(n)
    if n < 1:
        raise ValueError("border_straight needs n>=1 cells")
    d = FIT[FIT_DEFAULT] if delta is None else float(delta)
    clr = JOINT_CLR_DEFAULT if joint_clr is None else float(joint_clr)
    L = n * PITCH
    t_c = BORDER_W / 2.0
    z0, z1 = BORDER_CH, BORDER_H - BORDER_CH  # stay inside the 1 mm body chamfers
    body = _border_body(0.0, L, 0.0, BORDER_W)
    pegs = [peg(d, -PEG_LEN, up=True).translate(((i + 0.5) * PITCH, PITCH / 2.0, 0.0)) for i in range(n)]
    male = _tab_solid(t_c, clr=clr, lead=True, z0=z0, z1=z1)
    if male is not None:
        body = body + male.translate((L, 0.0, 0.0))
    cut = _butt_tab_cutter(t_c, clr)
    if cut is not None:
        body = body - cut
    if label:
        lab = f"{n}X20"
        body = body - _text_on_border_bed(lab, L / 2.0, BORDER_H / 2.0, cap=3.2)
    return union([body] + pegs)


def border_corner(delta=None, joint_clr=None, label=True):
    """20×20 corner in use pose at the SW cell: male tab on +X (east), female socket on +Y (north), one peg."""
    d = FIT[FIT_DEFAULT] if delta is None else float(delta)
    clr = JOINT_CLR_DEFAULT if joint_clr is None else float(joint_clr)
    t_c = BORDER_W / 2.0
    z0, z1 = BORDER_CH, BORDER_H - BORDER_CH
    body = _border_body(0.0, PITCH, 0.0, PITCH)
    p = peg(d, -PEG_LEN, up=True).translate((PITCH / 2.0, PITCH / 2.0, 0.0))
    male = _tab_solid(t_c, clr=clr, lead=True, z0=z0, z1=z1)
    if male is not None:
        body = body + male.translate((PITCH, 0.0, 0.0))
    # female on north: same mapping as a panel N female
    cut = _butt_tab_cutter(t_c, clr)
    if cut is not None:
        # N female: rotate canonical cutter -90 about Z and sit it on y = PITCH (same as panel N female after mirrors cancel).
        ncut = cut.rotate((0, 0, -90)).translate((0.0, PITCH, 0.0))
        body = body - ncut
    if label:
        # Lip top becomes the bed after print_orient_corner (invert). X-mirrored.
        body = body - text_on_face_down("CRN", PITCH / 2.0, PITCH / 2.0, BORDER_H, cap=3.2)
    return body + p


def print_orient_straight(m):
    """Lie on the outer face (use y=0 -> bed). Pegs stick out horizontally. The bed-face label is on y=0, X-mirrored."""
    m = m.rotate((90, 0, 0)).translate((0.0, BORDER_H, 0.0))
    b = m.bounding_box()
    return m.translate((-b[0], -b[1], -b[2]))


def print_orient_corner(m):
    """Invert so the lip top (use z=H) is on the bed and the peg prints as a tower (tip up). The X-mirrored CRN label is on that bed face."""
    m = m.mirror((0, 0, 1)).translate((0.0, 0.0, BORDER_H))
    b = m.bounding_box()
    return m.translate((-b[0], -b[1], -b[2]))


def border_kit_placements(nx, ny, max_cells=None):
    """World placements for a frame around an nx×ny panel (use pose, origin at panel SW). nx,ny >= 2."""
    nx, ny = int(nx), int(ny)
    if nx < 2 or ny < 2:
        return []
    mx = max_cells
    out = [
        dict(kind="corner", n=1, x=0.0, y=0.0, yaw=0, name="corner_SW"),
        dict(kind="corner", n=1, x=nx * PITCH, y=0.0, yaw=90, name="corner_SE"),
        dict(kind="corner", n=1, x=nx * PITCH, y=ny * PITCH, yaw=180, name="corner_NE"),
        dict(kind="corner", n=1, x=0.0, y=ny * PITCH, yaw=270, name="corner_NW"),
    ]

    def add_edge(cells, yaw, tag):
        cursor = 0.0
        parts = split_straight_cells(cells, mx)
        for i, n in enumerate(parts):
            if yaw == 0:
                x, y = PITCH + cursor, 0.0
            elif yaw == 90:
                x, y = nx * PITCH, PITCH + cursor
            elif yaw == 180:
                x, y = (nx - 1) * PITCH - cursor, ny * PITCH
            else:
                x, y = 0.0, (ny - 1) * PITCH - cursor
            out.append(dict(kind="straight", n=int(n), x=x, y=y, yaw=yaw,
                            name=f"straight_{tag}_{n}" + (f"_s{i+1}" if len(parts) > 1 else "")))
            cursor += n * PITCH

    add_edge(nx - 2, 0, "S")
    add_edge(ny - 2, 90, "E")
    add_edge(nx - 2, 180, "N")
    add_edge(ny - 2, 270, "W")
    return out


def border_kit_bom(nx, ny, max_cells=None):
    """[{item, qty, n, kind}, ...] unique pieces for one frame."""
    counts = {}
    for p in border_kit_placements(nx, ny, max_cells):
        if p["kind"] == "corner":
            key = ("corner", 1, "Border corner")
        else:
            key = ("straight", p["n"], f"Border straight {p['n']}×20 ({p['n'] * 20} mm)")
        counts[key] = counts.get(key, 0) + 1
    return [dict(kind=k[0], n=k[1], item=k[2], qty=q) for k, q in counts.items()]


def _yaw_mesh(m, yaw, x, y):
    if yaw:
        m = m.rotate((0, 0, yaw))
    return m.translate((x, y, 0.0))


def border_kit_meshes(nx, ny, delta=None, joint_clr=None, max_cells=None, label=True):
    """Placed use-pose meshes for rendering a full frame."""
    d = FIT[FIT_DEFAULT] if delta is None else float(delta)
    clr = JOINT_CLR_DEFAULT if joint_clr is None else float(joint_clr)
    cache = {}
    out = []
    for p in border_kit_placements(nx, ny, max_cells):
        key = (p["kind"], p["n"])
        if key not in cache:
            if p["kind"] == "corner":
                cache[key] = border_corner(d, clr, label=label)
            else:
                cache[key] = border_straight(p["n"], d, clr, label=label)
        out.append((p, _yaw_mesh(cache[key], p["yaw"], p["x"], p["y"])))
    return out

# ------------------------------------------------------------------ leg  (v2: print lying on its side, no supports)
# Leg-local frame: z = long axis, bed face = the -y face (flat along the whole length, coplanar for column and peg).
# Down-facing corners on the bed side are 45 deg chamfers (not fillets); everything else faces up/sideways.
def prof(x0, x1, y0, y1, rt, cb, z):
    """cross-section at height z: rounded (radius rt) corners on the +y side,
    chamfers (rise cb, run shorter than 45 deg) on the bed (-y) side."""
    rt = max(rt, 0.01); cb = max(cb, 0.01); n = NQ; pts = []
    for cx, cy, k in [(x1-rt, y1-rt, 0), (x0+rt, y1-rt, 1)]:
        for i in range(n+1):
            a = k*np.pi/2 + np.pi/2*i/n
            pts.append((cx+rt*np.cos(a), cy+rt*np.sin(a), z))
    run = min(chamfer_run(cb), max((x1 - x0) / 2 - 0.2, 0.01))
    pts += [(x0, y0+cb, z), (x0+run, y0, z), (x1-run, y0, z), (x1, y0+cb, z)]
    return pts

def peg_levels(levels, a, fy, r, cb):
    """levels=[(z, inset_on_free_sides)]. The bed face stays at y=-fy for the FULL peg length,
    including the tip: no chamfer or step lifts off the bed. 45 deg lead-in is on the other 3 sides only."""
    P = []
    for z, u in levels:
        rt = max(r - u, 0.01)
        cbb = max(min(cb, (a - u) - 0.2), 0.01)   # bed-side corner chamfers (CH_BED_DEG from the bed), in the bed plane
        P += prof(-a + u, a - u, -fy, a - u, rt, cbb, z)
    return Manifold.hull_points(np.array(P))

def peg(delta, z0, up=True):
    """peg occupying z0..z0+PEG_LEN. Flat bed face at y=-fy (fy = HOLE_REF/2-PEG_FLAT_CLR) for the full length, crush ribs on the other 3 faces."""
    a = HOLE_REF/2 - PEG_CLR; fy = HOLE_REF/2 - PEG_FLAT_CLR; r = HOLE_R - PEG_CLR; e = 0.02
    cb = r
    parts = [peg_levels([(0, PEG_TIP_CH), (PEG_TIP_CH, 0), (PEG_LEN-PEG_ROOT_CH+e, 0)], a, fy, r, cb),
             peg_levels([(PEG_LEN-PEG_ROOT_CH, 0), (PEG_LEN+e, -PEG_ROOT_CH-e)], a, fy, r, cb)]
    zr0, zr1 = PEG_TIP_CH+0.6, PEG_TIP_CH+1.6   # ribs ramp in after the tip chamfer
    for face in (0, 1, 3):                      # face 0 = +y, 1 = -x, 3 = +x ; face 2 (-y) is the flat bed face: no ribs
        p = (HOLE_REF + delta - fy - a) if face == 0 else (PEG_CLR + delta/2)   # rib protrusion; across-ribs = HOLE_REF+delta
        for s in [-RIB_POS, RIB_POS]:
            P = []
            for z, ph in [(zr0, -0.1), (zr1, p), (PEG_LEN, p)]:
                for t, w in [(-RIB_BASE/2, -0.1), (RIB_BASE/2, -0.1), (-RIB_TOP/2, ph), (RIB_TOP/2, ph)]:
                    if w < 0: tt = t; hh = -0.1
                    else: tt = t if ph > 0 else t*RIB_BASE/RIB_TOP; hh = ph
                    P.append((s+tt, a+hh, z))
            parts.append(Manifold.hull_points(np.array(P)).rotate((0, 0, 90*face)))
    m = union(parts)
    if not up: m = m.mirror((0, 0, 1)).translate((0, 0, PEG_LEN))
    return m.translate((0, 0, z0))

def leg(height, delta, corner=False, base=False):
    """column of `height`. Standard: peg each end, height = clear gap between shelves, tip at z=0.
    Base: flat foot at z=0 (sits on the cabinet floor) and a peg only on the top; height = floor to underside of the first shelf.
    Column bed face is coplanar with the peg flat (y=-fy), including the foot. corner=True: flush on +x and +y."""
    a = HOLE_REF/2 - PEG_CLR; fy = HOLE_REF/2 - PEG_FLAT_CLR
    x0, x1 = (-COL/2, PITCH/2) if corner else (-COL/2, COL/2)
    y0, y1 = -fy, (PITCH/2 if corner else -fy+COL)
    s = SHOULDER/2; ch = COL_CH; e = 0.02; cb = COL_CB
    sx0, sx1 = min(x0+ch, -s), max(x1-ch, s); sy1 = max(y1-ch, s)          # shoulder footprint (bed side not inset)
    if base:
        z0, z1 = 0.0, float(height)
        run = chamfer_run(FOOT_CH)
        col = union([
            # foot: 50 deg lead-in on the three free sides; bed face stays at y0 down to z=0
            Manifold.hull_points(np.array(prof(x0+run, x1-run, y0, y1-run, max(COL_R-run, 0.01), cb, z0)
                                          + prof(x0, x1, y0, y1, COL_R, cb, z0+FOOT_CH))),
            Manifold.hull_points(np.array(prof(x0, x1, y0, y1, COL_R, cb, z0+FOOT_CH-e)
                                          + prof(x0, x1, y0, y1, COL_R, cb, z1-ch+e))),
            Manifold.hull_points(np.array(prof(x0, x1, y0, y1, COL_R, cb, z1-ch)
                                          + prof(sx0, sx1, y0, sy1, COL_R-ch, cb-ch, z1))),
        ])
        m = union([col, peg(delta, z1, up=False)])
        clip = Manifold.cube((60, 60, z1+PEG_LEN+2), False).translate((-30, y0, -1))
        return m ^ clip
    z0 = PEG_LEN; z1 = PEG_LEN+height
    col = union([
        Manifold.hull_points(np.array(prof(sx0, sx1, y0, sy1, COL_R-ch, cb-ch, z0) + prof(x0, x1, y0, y1, COL_R, cb, z0+ch))),
        Manifold.hull_points(np.array(prof(x0, x1, y0, y1, COL_R, cb, z0+ch-e) + prof(x0, x1, y0, y1, COL_R, cb, z1-ch+e))),
        Manifold.hull_points(np.array(prof(x0, x1, y0, y1, COL_R, cb, z1-ch) + prof(sx0, sx1, y0, sy1, COL_R-ch, cb-ch, z1))),
    ])
    m = union([col, peg(delta, 0, up=True), peg(delta, z1, up=False)])
    clip = Manifold.cube((60, 60, z1+PEG_LEN+2), False).translate((-30, y0, -1))   # nothing below the bed plane
    return m ^ clip

# ------------------------------------------------------------------ center hub leg (v6.1)
# One load-bearing column whose top (and, for a standard hub, bottom) splits into
# two perpendicular Y's — a cross of four arms — so a single leg locks the four
# panels of a 2x2 split. Each arm carries a 14.05 peg into the nearest existing
# hole (~20 mm off the crossing, on the diagonal). The two Y pieces join with the
# The two Y pieces of a 2x2 hub meet on a mid-thickness split (spine keeps
# the bed-side half so both arms stay attached). A prismatic window lets the
# cap drop along the column; a bowtie key then drops into the top face
# (waist on the seam) to lock it. Same clearance family as the panel test.
# Each piece prints lying on its 22 mm face, supports off. A 1x2 split uses
# a single planar T (two arms), no split.
HUB_THICK = 22.0       # board thickness: enough to contain an axis-aligned 14 mm peg at 45 deg
HUB_BAR = 18.0         # in-plane column width (same as a regular leg)
HUB_LAP_CLR = 0.20     # half-lap sliding clearance, same default as the panel joint
HUB_HOLE_DX = 20.0     # hole centre offset from the crossing, along X and along Y
HUB_ARM_DROP = 20.0    # Y-brace starts this far below the shoulder (45 deg over ~20 mm)
HUB_PAD = 17.0         # axis-aligned shoulder pad under each hole (same idea as SHOULDER)

def hub_hole_offsets(kind="cross"):
    """Local (x, y) hole centres relative to the hub column, in shelf coordinates."""
    d = HUB_HOLE_DX
    if kind == "tee_x":
        return [(-d, 0.0), (d, 0.0)]
    if kind == "tee_y":
        return [(0.0, -d), (0.0, d)]
    return [(-d, -d), (d, d), (d, -d), (-d, d)]  # SW, NE, SE, NW

def _hub_bar_solid(z0, z1, fy, thick, bar, drop_top=0.0, drop_bot=0.0):
    """Standing bar in local frame: bed at y=-fy, +x along the Y-plane, z up.
    Optional 45 deg arm ramps at the top (and bottom) by hulling a widening in x."""
    y0, y1 = -fy, -fy + thick
    x0, x1 = -bar / 2, bar / 2
    ch = COL_CH
    parts = []
    # main column, with 50 deg bed-side chamfers via prof()
    parts.append(Manifold.hull_points(np.array(
        prof(x0, x1, y0, y1, COL_R, COL_CB, z0) +
        prof(x0, x1, y0, y1, COL_R, COL_CB, z1))))
    # upper Y arms: two ramps out to ±reach, underside at 45 deg
    reach = (HUB_HOLE_DX ** 2 + HUB_HOLE_DX ** 2) ** 0.5  # 28.28 for a cross; caller may pass shorter
    return union(parts), y0, y1

def _arm_y(x_from, x_to, z_sh, z_low, fy, thick, end_w=12.0):
    """A 45 deg Y-arm in the local XZ plane, extruded in Y, bed at y=-fy.
    x_from is at the column, x_to toward the hole (can be negative). z_sh is the
    shoulder z (top of the arm), z_low is where the brace meets the column."""
    y0, y1 = -fy, -fy + thick
    # ensure x_from is closer to 0 than x_to
    run = chamfer_run(COL_CB)
    # 4-level hull: low at column, high at tip, with a thin end
    x_c, x_t = x_from, x_to
    # keep a few mm of solid past the hole so the pad has meat
    pts = []
    # bed-chamfered rectangles at key stations
    w_col = 3.0
    def station(x, z, half):
        return prof(x - half, x + half, y0, y1, min(COL_R, half * 0.6), COL_CB, z)
    # at the column join: a tall section
    pts += station(x_c, z_low, 4.0)
    pts += station(x_c, z_sh, 4.0)
    # at the tip: short section at the shoulder
    pts += station(x_t, z_sh - 0.5, end_w / 2)
    pts += station(x_t, z_sh, end_w / 2)
    return Manifold.hull_points(np.array(pts))



def _hub_yaw(piece=0, kind="cross"):
    if kind == "cross":
        return 45.0 if piece == 0 else 135.0
    if kind == "tee_y":
        return 90.0
    return 0.0

def _hub_holes(piece=0, kind="cross"):
    d = HUB_HOLE_DX
    if kind == "tee_x":
        return [(-d, 0.0), (d, 0.0)]
    if kind == "tee_y":
        return [(0.0, -d), (0.0, d)]
    if piece == 0:
        return [(-d, -d), (d, d)]
    return [(d, -d), (-d, d)]

def _hub_frame(kind="cross"):
    if kind.startswith("tee"):
        fy = HOLE_REF / 2 - PEG_FLAT_CLR
        return fy, COL, COL
    return HUB_THICK / 2, HUB_THICK, HUB_BAR

def _hub_column_and_arms(height, base, fy, thick, bar, reach, both_ends):
    """Local-frame spine or cap body (no pegs, no slot), bed at y=-fy."""
    if base:
        z0, z1 = 0.0, float(height)
    else:
        z0, z1 = PEG_LEN, PEG_LEN + float(height)
    y0, y1 = -fy, -fy + thick
    x0, x1 = -bar / 2, bar / 2
    parts = []
    if base:
        run = chamfer_run(FOOT_CH)
        fw = bar / 2 + 4.0
        parts.append(Manifold.hull_points(np.array(
            prof(-fw + run, fw - run, y0, y1 - run, max(COL_R - run, 0.01), COL_CB, z0) +
            prof(-fw, fw, y0, y1, COL_R, COL_CB, z0 + FOOT_CH))))
        parts.append(Manifold.hull_points(np.array(
            prof(x0, x1, y0, y1, COL_R, COL_CB, z0 + FOOT_CH - 0.02) +
            prof(x0, x1, y0, y1, COL_R, COL_CB, z1))))
    else:
        parts.append(Manifold.hull_points(np.array(
            prof(x0, x1, y0, y1, COL_R, COL_CB, z0) +
            prof(x0, x1, y0, y1, COL_R, COL_CB, z1))))
        if both_ends:
            for sign in (-1.0, 1.0):
                parts.append(_arm_y(sign * (bar / 2 - 1.0), sign * reach, z0, z0 + HUB_ARM_DROP, fy, thick))
    for sign in (-1.0, 1.0):
        parts.append(_arm_y(sign * (bar / 2 - 1.0), sign * reach, z1, z1 - HUB_ARM_DROP, fy, thick))
    return union(parts), z0, z1, y0, y1

def _hub_pegs_and_pads(delta, holes, z0, z1, base):
    pad = HUB_PAD
    add = []
    def pad_at(hx, hy, z_sh, downward=False):
        h = 3.0
        box = (hx - pad / 2, hx + pad / 2, hy - pad / 2, hy + pad / 2)
        if downward:
            return hull_levels(box, 2.0, [(z_sh, 0.0), (z_sh + h, 0.0)])
        return hull_levels(box, 2.0, [(z_sh - h, 0.0), (z_sh, 0.0)])
    for hx, hy in holes:
        add.append(pad_at(hx, hy, z1, downward=False))
        add.append(peg(delta, z1, up=False).translate((hx, hy, 0)))
        if not base:
            add.append(pad_at(hx, hy, z0, downward=True))
            add.append(peg(delta, 0, up=True).translate((hx, hy, 0)))
    return union(add)

def _clip_slab(m, fy, thick, yaw):
    keep = Manifold.cube((400, thick + 0.02, 800), False).translate((-200, -fy - 0.01, -50)).rotate((0, 0, yaw))
    return m ^ keep

# Slot in the spine: a notch open toward +local y (print-top when lying) and
# cut from the top (or bottom) of the column so the cap tongue slides in from the side.
HUB_SLOT_Z = 28.0          # dovetail engagement along the column (cap slide)
HUB_SLOT_CLR = 0.25        # prismatic window clearance around the cap stub

def _spine_slot_cutter(z_at, fy, thick, bar, at_top=True):
    """Local-frame cutter: open to +y (and a little past), width = thick+clr (the cap's thickness)."""
    w = thick + 2 * HUB_SLOT_CLR
    d = bar / 2 + 8.0          # depth from midplane so the notch is generous
    h = HUB_SLOT_Z + HUB_SLOT_CLR
    if at_top:
        return Manifold.cube((w, d + 20, h), False).translate((-w / 2, -HUB_SLOT_CLR, z_at - h + 0.2))
    return Manifold.cube((w, d + 20, h), False).translate((-w / 2, -HUB_SLOT_CLR, z_at - 0.2))

def _cap_tongue(z_at, fy, thick, bar, at_top=True):
    """Local-frame tongue that fills the spine slot, minus clearance (built in cap local = spine local after 90 deg).
    The cap is yawed 90 deg from the spine, so the tongue is modelled in the cap's local frame as a
    bar along local X that, after the cap's yaw, lines up with the spine slot."""
    w = thick                      # after 90 deg this becomes the slot's width
    d = bar / 2 + 6.0
    h = HUB_SLOT_Z
    if at_top:
        return Manifold.cube((w, d, h), True).translate((0, 0, z_at - h / 2))
    return Manifold.cube((w, d, h), True).translate((0, 0, z_at + h / 2))



def _split_lap(p0, p1, yaw0, clr=HUB_LAP_CLR):
    """Legacy complementary half-lap (kept for reference). v6.1 uses _hub_dovetail_join."""
    inter = p0 ^ p1
    plus = Manifold.cube((800, 400, 900), False).translate((-400, -clr / 2, -50)).rotate((0, 0, yaw0))
    minus = Manifold.cube((800, 400, 900), False).translate((-400, -400 + clr / 2, -50)).rotate((0, 0, yaw0))
    p0c = p0 - (inter ^ plus)
    p1c = p1 - (inter ^ minus)
    return p0c, p1c

def _map_hub_joint(m, fy=None, u0=-10.0):
    """Canonical joint (x=u, y=t, z=z_profile) -> spine-local: x=u, y=z_profile-fy (bed), z=t (column).
    When the spine is lying on -Y, this puts the dovetail on the bed like the panel test."""
    if m is None:
        return None
    if fy is None:
        fy = HUB_THICK / 2
    return m.rotate((90, 0, 0)).mirror((0, 1, 0)).translate((u0, -fy, 0))

def _hub_female_cutter(t_lo, t_hi, open_at_hi, clr=None, fy=None):
    clr = JOINT_CLR_DEFAULT if clr is None else clr
    if open_at_hi:
        cav_lo, cav_hi = t_lo, t_hi + 0.8
    else:
        cav_lo, cav_hi = t_lo - 0.8, t_hi
    mouth = _mouth_solid(min(cav_lo, t_lo) - 0.2, max(cav_hi, t_hi) + 0.2, JOINT_STEM_U0 + clr + 0.2)
    cav = _tenon_solid(cav_lo, cav_hi, clr=-clr)
    return _map_hub_joint(union([x for x in (mouth, cav) if x is not None]), fy=fy)

def _hub_male_parts(t_lo, t_hi, open_at_hi, fy=None):
    if open_at_hi:
        t0, t1 = t_lo + 0.2, t_hi - JOINT_LEAD
    else:
        t0, t1 = t_lo + JOINT_LEAD, t_hi - 0.2
    ten = _tenon_solid(t0, t1, clr=0.0)
    relief = _mouth_solid(t_lo - 0.5, t_hi + 0.5, JOINT_OVERLAP + 0.2, u0=JOINT_STEM_U0)
    return _map_hub_joint(ten, fy=fy), _map_hub_joint(relief, fy=fy)

def _hub_cap_window(z_lo, z_hi, yaw_cap, open_at_hi, fy=None, thick=None, bar=None, clr=None):
    """Prismatic window the cap stub slides through, open past the free end of the column."""
    fy = HUB_THICK / 2 if fy is None else fy
    thick = HUB_THICK if thick is None else thick
    bar = HUB_BAR if bar is None else bar
    clr = HUB_SLOT_CLR if clr is None else clr
    w, d = thick + 2 * clr, bar + 8.0
    if open_at_hi:
        z0, h = z_lo, (z_hi - z_lo) + 20.0
    else:
        z0, h = z_lo - 20.0, (z_hi - z_lo) + 20.0
    return Manifold.cube((d, w, h), False).translate((-d / 2, -w / 2, z0)).rotate((0, 0, yaw_cap))

def _hub_y_cut(fy=None):
    """Split plane in spine-local Y: just past the 12.7 mm dovetail profile so the
    spine half can contain the same joint as the panel test."""
    fy = HUB_THICK / 2 if fy is None else fy
    return -fy + T + 0.4  # 2.1 mm past midplane; spine keeps ~13 mm

def _hub_split_at(p0, p1, yaw0, y_cut=None, clr=None):
    """Complementary split of the two Y's intersection at a spine-local Y plane."""
    if y_cut is None:
        y_cut = _hub_y_cut()
    if clr is None:
        clr = HUB_LAP_CLR
    inter = p0 ^ p1
    plus = Manifold.cube((800, 400, 900), False).translate((-400, y_cut - clr / 2, -50)).rotate((0, 0, yaw0))
    minus = Manifold.cube((800, 400, 900), False).translate((-400, -400 + y_cut + clr / 2, -50)).rotate((0, 0, yaw0))
    return p0 - (inter ^ plus), p1 - (inter ^ minus)

def _to_lying_frame(m, yaw, flip=False):
    """Return (lying mesh at origin, translation used). Inverse is _from_lying_frame."""
    m = m.rotate((0, 0, -yaw))
    if flip:
        m = m.rotate((0, 0, 180))
    m = m.rotate((90, 0, 0)).rotate((0, 0, -90))
    b = m.bounding_box()
    tr = (-float(b[0]), -float(b[1]), -float(b[2]))
    return m.translate(tr), tr

def _from_lying_frame(m, yaw, tr, flip=False):
    m = m.translate((-tr[0], -tr[1], -tr[2]))
    m = m.rotate((0, 0, 90)).rotate((-90, 0, 0))
    if flip:
        m = m.rotate((0, 0, 180))
    return m.rotate((0, 0, yaw))

def _hub_cap_bridge(cap, yaw_cap, at_top=True, flip=True):
    """4 mm shoulder strap in the cap's 22 mm plate, at the peg end, joining the
    two cap arms so the cap is a single print piece. Placed in lying space so it
    cannot grow the 22 mm print height."""
    lie, tr = _to_lying_frame(cap, yaw_cap, flip=flip)
    # Lying x is along the column (0..34). Peg end is x=0 for a top cap, x=30 for a bottom cap.
    # Sit the strap on the shoulder (after the 6 mm peg), not around the pegs,
    # so a Z-drop bowtie can approach the column top from above.
    x0 = 6.0 if at_top else 24.0
    strap = Manifold.cube((4.0, 50.0, 22.0), False).translate((x0, 15.0, 0.0))
    return _from_lying_frame(lie + strap, yaw_cap, tr, flip=flip)

def _hub_clear_slide(spine, cap, dzs):
    """Carve a Z-corridor in the spine for the cap arm-root sliver so the cap can
    slide past the 45° ramps. Uses one mid-slide pose and sweeps that sliver
    along Z through the arm zone. Tiny chips are discarded at export."""
    # One representative mid-slide pose (16 mm) is enough; the sliver is prismatic.
    dz = 16.0 if (dzs and dzs[0] > 0) else -16.0
    hit = spine ^ cap.translate((0, 0, dz))
    prism = hit
    for zoff in range(-12, 20, 2):
        prism = prism + hit.translate((0, 0, float(zoff)))
    return spine - prism


def _hub_arm_keeper(spine, yaw_spine, z_ref, open_at_hi, fy=None):
    """Slab-plane rib that reconnects a spine arm if the slide corridor
    severs it at the root. Sits outside the cap's slide envelope; print
    height stays 22 mm."""
    fy = HUB_THICK / 2 if fy is None else fy
    y_cut = _hub_y_cut(fy)
    drop = HUB_ARM_DROP
    if open_at_hi:
        z_bar0, z_bar1 = z_ref - drop - 14.0, z_ref - drop - 9.0
        z_rise0, z_rise1 = z_bar0, z_ref - 6.0
    else:
        z_bar0, z_bar1 = z_ref + drop + 9.0, z_ref + drop + 14.0
        z_rise0, z_rise1 = z_ref + 6.0, z_bar1
    def _box(x0, x1, z0, z1):
        return Manifold.cube((x1 - x0, y_cut + fy, z1 - z0), False).translate((x0, -fy, z0)).rotate((0, 0, yaw_spine))
    rib = (_box(-28.0, 28.0, z_bar0, z_bar1)
           + _box(-28.0, -14.0, z_rise0, z_rise1)
           + _box(14.0, 28.0, z_rise0, z_rise1))
    return spine + rib


def _hub_split_x(p0, p1, yaw0, clr=None):
    """Complementary split of the two Y's intersection at a spine-local X=0
    plane (vertical in the 22 mm plate, so the seam is a line along the
    column when the pieces are laid on the bed)."""
    if clr is None:
        clr = HUB_LAP_CLR
    inter = p0 ^ p1
    plus = Manifold.cube((400, 800, 900), False).translate((-clr / 2, -400, -50)).rotate((0, 0, yaw0))
    minus = Manifold.cube((400, 800, 900), False).translate((-400 + clr / 2, -400, -50)).rotate((0, 0, yaw0))
    return p0 - (inter ^ plus), p1 - (inter ^ minus)


def _hub_pocket_cutter(z_c, fy, thick, clr, span=None, end=None, neck=None, key_thick=None):
    """Bowtie pocket cutter in spine-local frame, centred at z=z_c, waist on
    x=0. Open at the lying-up face (+Y), with a solid floor above the bed."""
    span = KEY_SPAN if span is None else float(span)
    end = HUB_KEY_LEN if end is None else float(end)
    neck = KEY_NECK if neck is None else float(neck)
    key_thick = HUB_KEY_THICK if key_thick is None else float(key_thick)
    cs = _bowtie_cs(span, neck, end, clr=-float(clr))
    if cs is None:
        return None
    # cs is in (x, z). Extrude a dummy axis, then map to (x, y, z).
    y_top = -fy + thick
    y0 = y_top - key_thick - float(clr)
    h = (y_top + 1.5) - y0
    m = cs.extrude(h)
    # (x, z_cs, y_ext) -> (x, y, z): Rx(-90) then mirror Z, then shift
    m = m.rotate((-90, 0, 0)).mirror((0, 0, 1))
    return m.translate((0, y0, z_c))


HUB_KEY_SPAN = 12.0            # across the mid-Y seam (6 mm into each piece)
# HUB_KEY_LEN (end width along the seam) is already 10 mm

def hub_key(clr=None, thick=None, label=True):
    """One hub bowtie key, printed flat. Same clearance family as the plate."""
    clr = JOINT_CLR_DEFAULT if clr is None else float(clr)
    thick = HUB_KEY_THICK if thick is None else float(thick)
    return bowtie_key(clr, thick=thick, span=HUB_KEY_SPAN, neck=KEY_NECK, end=HUB_KEY_LEN, label=label)


def _hub_z_key_cutter(fy, z_top, clr, open_up=True, span=None, end=None, neck=None, key_thick=None):
    """Bowtie pocket in the XY plane, waist on the mid-Y split, open at the
    column end so the key drops in along Z. Floored (does not go through)."""
    if key_thick is None:
        key_thick = HUB_KEY_THICK
    if span is None:
        span = HUB_KEY_SPAN
    if end is None:
        end = HUB_KEY_LEN
    if neck is None:
        neck = KEY_NECK
    y_cut = _hub_y_cut(fy)
    cs = _bowtie_cs(span, neck, end, clr=-float(clr))
    if cs is None:
        return None
    if open_up:
        z0 = z_top - key_thick - float(clr)
        h = key_thick + float(clr) + PEG_LEN + 1.5  # chimney through the peg height
    else:
        z0 = z_top - 1.5 - PEG_LEN
        h = key_thick + float(clr) + PEG_LEN + 1.5
    # cs is (u along span, t along end). Span should cross the seam (local Y);
    # end runs along the seam (local X). Rotate 90 deg, shift to y_cut.
    m = cs.extrude(h).translate((0, 0, z0))
    return m.rotate((0, 0, 90)).translate((0, y_cut, 0))


def _hub_dovetail_join(spine, cap, z_lo, z_hi, open_at_hi, yaw_spine, yaw_cap, fy=None, thick=None, bar=None, clr=None, at_top=True):
    """Join the two perpendicular Y's with a mid-thickness split (spine keeps
    the bed-side half so both arms stay attached), a prismatic window so the
    cap can drop along the column, an arm-keeper rib, and a bowtie-key pocket
    in the top (or bottom) face, waist on the seam, dropped in along Z.
    Returns (spine, cap). Name kept so existing callers do not change."""
    fy = HUB_THICK / 2 if fy is None else fy
    thick = HUB_THICK if thick is None else thick
    bar = HUB_BAR if bar is None else bar
    clr_j = JOINT_CLR_DEFAULT if clr is None else clr
    spine, cap = _hub_split_at(spine, cap, yaw_spine, y_cut=_hub_y_cut(fy), clr=HUB_LAP_CLR)
    cap = _hub_cap_bridge(cap, yaw_cap, at_top=at_top)
    # Prismatic window, open at the free end, so the cap stub can drop along Z
    # without clipping the un-split column below (or above) the stub.
    win = _hub_cap_window(z_lo, z_hi, yaw_cap, open_at_hi, fy=fy, thick=thick, bar=bar, clr=HUB_SLOT_CLR)
    spine = spine - win
    z_ref = z_hi if open_at_hi else z_lo
    spine = _hub_arm_keeper(spine, yaw_spine, z_ref, open_at_hi, fy)
    # Z-drop bowtie, one key per join, pocket open at the free end of the stub
    z_top = z_hi if open_at_hi else z_lo
    cut = _hub_z_key_cutter(fy, z_top, clr_j, open_up=open_at_hi)
    if cut is not None:
        cut = cut.rotate((0, 0, yaw_spine))
        spine = spine - cut
        cap = cap - cut
    return spine, cap


def _hub_key_join(*args, **kwargs):
    return _hub_dovetail_join(*args, **kwargs)

def _raw_spine(height, delta, base, fy, thick, bar, reach):
    body, z0, z1, y0, y1 = _hub_column_and_arms(height, base, fy, thick, bar, reach, both_ends=not base)
    yaw = _hub_yaw(0, "cross")
    body = body.rotate((0, 0, yaw))
    m = union([body, _hub_pegs_and_pads(delta, _hub_holes(0, "cross"), z0, z1, base)])
    return _clip_slab(m, fy, thick, yaw), yaw, z0, z1

def _raw_cap(height, delta, base, fy, thick, bar, reach, at_top=True):
    """Short Y cap: two arms + pegs at one end only, plus a short stub to connect them."""
    y0, y1 = -fy, -fy + thick
    if base:
        z0, z1 = 0.0, float(height)
    else:
        z0, z1 = PEG_LEN, PEG_LEN + float(height)
    if at_top:
        stub_lo, stub_hi, z_sh, z_low = z1 - HUB_SLOT_Z, z1, z1, z1 - HUB_ARM_DROP
        pegs_base = True   # only the 'top' pegs (at z1)
        z_pad, z_peg = z1, z1
    else:
        stub_lo, stub_hi, z_sh, z_low = z0, z0 + HUB_SLOT_Z, z0, z0 + HUB_ARM_DROP
        pegs_base = False  # we'll add downward pegs at z0 only
        z_pad, z_peg = z0, 0.0
    stub = Manifold.hull_points(np.array(
        prof(-bar / 2, bar / 2, y0, y1, COL_R, COL_CB, stub_lo) +
        prof(-bar / 2, bar / 2, y0, y1, COL_R, COL_CB, stub_hi)))
    arms = union([_arm_y(sign * (bar / 2 - 1.0), sign * reach, z_sh, z_low, fy, thick)
                  for sign in (-1.0, 1.0)])
    yaw = _hub_yaw(1, "cross")
    body = union([stub, arms]).rotate((0, 0, yaw))
    # pegs at this end only
    if at_top:
        pads = _hub_pegs_and_pads(delta, _hub_holes(1, "cross"), z0, z1, base=True)
        # _hub_pegs_and_pads(..., base=True) only adds top pegs at z1 — perfect
    else:
        # only bottom pegs/pads at z0
        pad = HUB_PAD
        bits = []
        for hx, hy in _hub_holes(1, "cross"):
            bits.append(hull_levels((hx - pad / 2, hx + pad / 2, hy - pad / 2, hy + pad / 2),
                                    2.0, [(z0, 0.0), (z0 + 3.0, 0.0)]))
            bits.append(peg(delta, 0, up=True).translate((hx, hy, 0)))
        pads = union(bits)
    m = union([body, pads])
    return _clip_slab(m, fy, thick, yaw), yaw

def hub_y(height, delta, base=False, piece=0, kind="cross"):
    """One print piece of the hub, standing, column at the origin.

    kind='cross' (2x2 split):
      piece 0 = SPINE: full column + two diagonal arms + two pegs, with
                bowtie-key half-pockets at the top (and bottom if standard).
      piece 1 = CAP: two arms + two pegs + a short stub. Butt the cap against
                the spine on the table, then drop two (or four) bowtie keys
                into the up face. Prints lying on the 22 mm face, supports off.
    kind='tee_x' / 'tee_y': a single planar T, no split, for a 1x2 seam.
    Height is the clear gap. Pegs use the same 14.05-default geometry as a regular leg.
    """
    if kind.startswith("tee"):
        fy, thick, bar = _hub_frame(kind)
        yaw = _hub_yaw(0, kind)
        reach = HUB_HOLE_DX
        body, z0, z1, y0, y1 = _hub_column_and_arms(height, base, fy, thick, bar, reach, both_ends=not base)
        body = body.rotate((0, 0, yaw))
        m = union([body, _hub_pegs_and_pads(delta, _hub_holes(0, kind), z0, z1, base)])
        return _clip_slab(m, fy, thick, yaw)

    fy, thick, bar = _hub_frame("cross")
    reach = (HUB_HOLE_DX ** 2 + HUB_HOLE_DX ** 2) ** 0.5
    spine, yaw_s, z0, z1 = _raw_spine(height, delta, base, fy, thick, bar, reach)
    cap, yaw_c = _raw_cap(height, delta, base, fy, thick, bar, reach, at_top=True)
    spine, cap = _hub_dovetail_join(spine, cap, z1 - HUB_SLOT_Z, z1, True, yaw_s, yaw_c, fy, thick, bar, at_top=True)
    if not base:
        cap_b, yaw_b = _raw_cap(height, delta, base, fy, thick, bar, reach, at_top=False)
        spine, cap_b = _hub_dovetail_join(spine, cap_b, z0, z0 + HUB_SLOT_Z, False, yaw_s, yaw_b, fy, thick, bar, at_top=False)
    if piece == 0:
        return spine
    return cap

def hub_cap(height, delta, base=False, at_top=True):
    """Top or bottom cap after the complementary lap with the spine has been applied."""
    if at_top:
        return hub_y(height, delta, base=base, piece=1, kind="cross")
    fy, thick, bar = _hub_frame("cross")
    reach = (HUB_HOLE_DX ** 2 + HUB_HOLE_DX ** 2) ** 0.5
    spine, yaw_s, z0, z1 = _raw_spine(height, delta, False, fy, thick, bar, reach)
    cap_b, yaw_b = _raw_cap(height, delta, False, fy, thick, bar, reach, at_top=False)
    # apply the top join too so the spine is consistent, then return only the bottom cap
    cap_t, yaw_t = _raw_cap(height, delta, False, fy, thick, bar, reach, at_top=True)
    spine, cap_t = _hub_dovetail_join(spine, cap_t, z1 - HUB_SLOT_Z, z1, True, yaw_s, yaw_t, fy, thick, bar, at_top=True)
    spine, cap_b = _hub_dovetail_join(spine, cap_b, z0, z0 + HUB_SLOT_Z, False, yaw_s, yaw_b, fy, thick, bar, at_top=False)
    return cap_b

def hub_assembled(height, delta, base=False, kind="cross"):
    """Spine + cap(s) unioned, for renders and fit checks."""
    if kind.startswith("tee"):
        return hub_y(height, delta, base=base, piece=0, kind=kind)
    parts = [hub_y(height, delta, base=base, piece=0, kind="cross"),
             hub_y(height, delta, base=base, piece=1, kind="cross")]
    if not base:
        parts.append(hub_cap(height, delta, base=False, at_top=False))
    return union(parts)

def lying_hub(m, yaw, flip=False):
    """Lay a yawed hub piece on its flat bed face (rotate back to local, then the usual lying()).
    Caps are flipped so the dovetail and shoulder strap sit correctly in the 22 mm plate."""
    m = m.rotate((0, 0, -yaw))
    if flip:
        m = m.rotate((0, 0, 180))
    return lying(m)

def hub_print_plate(height, delta, base=False, kind="cross", label=True):
    """Print pieces already lying on the bed, arranged for a P1P plate.
    Debossed 0.5 mm labels sit on the UP face (never the bed)."""
    parts, ycursor = [], 0.0
    tag = "BASE" if base else "STD"
    if kind.startswith("tee"):
        items = [(kind, 0, _hub_yaw(0, kind), "T")]
    elif base:
        items = [("spine", 0, 45.0, "A"), ("cap", 1, 135.0, "B")]
    else:
        items = [("spine", 0, 45.0, "A"),
                 ("cap", 1, 135.0, "B"),
                 ("cap_bot", 1, 135.0, "C")]
    for k, piece, yaw, letter in items:
        if k == "cap_bot":
            raw = hub_cap(height, delta, base=False, at_top=False)
        elif k.startswith("tee"):
            raw = hub_y(height, delta, base=base, piece=0, kind=k)
        else:
            raw = hub_y(height, delta, base=base, piece=piece, kind="cross")
        # caps keep the +local-y half of the lap, so flip them onto that face
        flip = (k in ("cap", "cap_bot") or letter in ("B", "C"))
        m = lying_hub(raw, yaw, flip=flip)
        if label:
            bb = m.bounding_box()
            lab = f"HUB {letter} {int(round(height))} {tag}"
            m = m - text_on_top(lab, 0.5 * (bb[0] + bb[3]), 0.5 * (bb[1] + bb[4]), bb[5], cap=FIT_TEXT_CAP)
        bb = m.bounding_box()
        parts.append((m, bb, letter))
    # pack: spine (A) on the first row; caps (B/C) share a second row, side by side
    placed = []
    y = 0.0
    caps = [p for p in parts if p[2] in ("B", "C")]
    others = [p for p in parts if p[2] not in ("B", "C")]
    x = 0.0
    max_h = 0.0
    for m, bb, letter in others:
        placed.append(m.translate((-bb[0] + x, -bb[1] + y, -bb[2])))
        max_h = max(max_h, bb[4] - bb[1])
        x += (bb[3] - bb[0]) + 8.0
    y = (max_h + 8.0) if others else 0.0
    x = 0.0
    for m, bb, letter in caps:
        placed.append(m.translate((-bb[0] + x, -bb[1] + y, -bb[2])))
        x += (bb[3] - bb[0]) + 8.0
    # Bowtie keys: 1 for a base hub (top join), 2 for a standard hub (top+bottom).
    n_keys = 1 if base else 2
    # Park them on a third row, after the caps
    if placed:
        # y already set to the cap row start; advance by cap height
        cap_h = max((bb[4] - bb[1]) for m, bb, letter in caps) if caps else 0.0
        y_k = y + cap_h + 8.0
    else:
        y_k = 0.0
    x_k = 0.0
    for i in range(n_keys):
        k = hub_key(JOINT_CLR_DEFAULT, label=True)
        kb = k.bounding_box()
        placed.append(k.translate((-kb[0] + x_k, -kb[1] + y_k, -kb[2])))
        x_k += (kb[3] - kb[0]) + 6.0
    return union(placed)

# ------------------------------------------------------------------ seam / center Y-leg (v6.6)
# Links two complete shelves placed side by side (no 20 mm overlap). Pegs sit
# at ±SEAM_HOLE_DX (default 10 mm) from the seam, in each shelf's edge hole.
# The standing silhouette is a reinforced Y at each end (column + two arms
# out to the pegs), then split vertically down the middle so each half carries
# one peg (or one top peg + half a foot, on a base). Both halves carry FEMALE
# Z-draft sockets (0.5°); a separate double-male key (2.5°) drops in from the
# print-top face. The dovetail is taken exactly from the printed coupon:
# through-height Z-draft per wall from vertical, top wider, 25° plan flank,
# 0.15 mm/side clearance, 4.8 mm key / 5.0 mm pocket. Flanks are a single planar draft; no lead chamfer.
# Each half prints lying on the peg-flat / Y-side bed face: the whole Y
# profile and both peg flats sit on the printer bed, supports off.
# Pass hole_dx=20 for a 1x2 overlap-split seam (first live hole of each panel).
# A 2x2 crossing still needs four diagonal pegs; this planar Y does not replace
# that hub.

SEAM_HOLE_DX = 10.0          # edge-hole offset from a butted seam (W±10)
SEAM_HOLE_DX_SPLIT = 20.0    # first live hole of each panel on a 20 mm overlap
SEAM_STEM_HALF = 11.0        # half-width of the joining stem (mm); leaves wall behind the pocket
SEAM_PAD = 8.5               # half-size of the shoulder pad around each peg
SEAM_PLAN_ANG = DJ.PLAN_ANG          # 25° plan-view flank (coupon)
SEAM_WAIST = DJ.WAIST
SEAM_WING = DJ.WING
SEAM_TIP = DJ.TIP
SEAM_KEY_SPAN = DJ.SPAN              # 12 mm across the split (6 mm into each half)
SEAM_KEY_END = DJ.TIP                # flared tip width of the 25° coupon bowtie
SEAM_KEY_NECK = DJ.WAIST             # waist on the seam
SEAM_KEY_ANG = DJ.PLAN_ANG           # kept as an alias of the plan flank; not a Z-draft
SEAM_MALE_DRAFT = DJ.MALE_DRAFT      # 2.5°
SEAM_FEMALE_DRAFT = DJ.FEMALE_DRAFT  # 0.5°
SEAM_DRAFT_CLR = DJ.CLEARANCE        # 0.15 mm/side
SEAM_KEY_THICK = DJ.KEY_THICKNESS    # 4.8 mm key, narrow end / label on the bed
SEAM_POCKET_DEPTH = DJ.POCKET_DEPTH  # 5.0 mm floored socket from the +Y face
SEAM_DRAFT_CHAMFER = DJ.CHAMFER
SEAM_ARM_DROP = 20.0         # Z-run of the Y crotch (clamped to height)
SEAM_TAB_DEPTH = 6.0         # leftover from the v6.5 male/female tab (unused in v6.6)
SEAM_TAB_NECK = 5.5
SEAM_TAB_ANG = 30.0
SEAM_WALL = 4.0              # minimum solid behind a female socket
SEAM_STRIP_TAG = "V6.6"     # bed-face version label on the 4x1 seam-edge test strips

def _seam_fy():
    return HOLE_REF / 2 - PEG_FLAT_CLR

def _seam_y_range():
    fy = _seam_fy()
    return fy, -fy, -fy + COL

def _seam_bar(x0, x1, z0, z1, r=None, cb=None):
    """Axis-aligned bar in XZ, thickness in Y, bed face at y=-fy, 50° bed chamfers."""
    r = COL_R if r is None else r
    cb = COL_CB if cb is None else cb
    fy, y0, y1 = _seam_y_range()
    if x1 < x0:
        x0, x1 = x1, x0
    if z1 < z0:
        z0, z1 = z1, z0
    return Manifold.hull_points(np.array(
        prof(x0, x1, y0, y1, r, cb, z0) +
        prof(x0, x1, y0, y1, r, cb, z1)))

def _seam_metrics(height, base=False, hole_dx=None):
    hole_dx = SEAM_HOLE_DX if hole_dx is None else float(hole_dx)
    z0 = 0.0 if base else PEG_LEN
    z1 = float(height) if base else PEG_LEN + float(height)
    span = z1 - z0
    arm = min(SEAM_ARM_DROP, max(8.0, span * 0.16))
    # leave room for at least one joint in the stem
    if span - 2 * arm < 28.0:
        arm = max(6.0, (span - 28.0) / 2.0)
    stem0, stem1 = z0 + arm, z1 - arm
    if stem1 < stem0 + 20.0:
        mid = 0.5 * (z0 + z1)
        stem0, stem1 = mid - 10.0, mid + 10.0
        stem0 = max(z0 + 4.0, stem0)
        stem1 = min(z1 - 4.0, stem1)
    return dict(hole_dx=hole_dx, z0=z0, z1=z1, arm=arm, stem0=stem0, stem1=stem1,
                stem_half=SEAM_STEM_HALF, pad=SEAM_PAD)

def seam_key_end(ang=None):
    """Flared end width of the seam bowtie at `ang` degrees. Default matches SEAM_KEY_END."""
    ang = SEAM_KEY_ANG if ang is None else float(ang)
    if abs(ang - SEAM_KEY_ANG) < 1e-9:
        return SEAM_KEY_END
    return SEAM_KEY_NECK + SEAM_KEY_SPAN * math.tan(math.radians(ang))


def _seam_joint_sites(met):
    """(tabs, keys) Z-centres along the stem. v6.6 uses keys only (female/female)."""
    lo, hi = met['stem0'] + 8.0, met['stem1'] - 8.0
    mid = 0.5 * (met['stem0'] + met['stem1'])
    if hi - lo < 16.0:
        return [], [mid]
    span = hi - lo
    if span >= 70.0:
        return [], [lo + span * t for t in (0.20, 0.50, 0.80)]
    if span >= 40.0:
        return [], [lo + span * t for t in (0.30, 0.70)]
    return [], [mid]

def _seam_half_body(met, sign, delta, base=False):
    """sign = -1 is the left (x<=0) half, +1 the right. No joints yet."""
    dx, pad, sh = met['hole_dx'], met['pad'], met['stem_half']
    z0, z1, arm = met['z0'], met['z1'], met['arm']
    # pad stays on this half: outer edge away from the seam, inner edge leaves a small crotch gap
    inner = sign * max(1.4, dx - pad)
    outer = sign * (dx + pad)
    x_pad0, x_pad1 = (outer, inner) if sign < 0 else (inner, outer)
    x_stem0, x_stem1 = ((-sh, 0.0) if sign < 0 else (0.0, sh))
    pad_z = min(12.0, max(8.0, arm * 0.7))
    parts = [
        _seam_bar(x_stem0, x_stem1, met['stem0'], met['stem1']),
        _seam_bar(x_pad0, x_pad1, z1 - pad_z, z1),
    ]
    if base:
        # half foot: from the seam out past the peg line, sits on z=0
        foot_outer = sign * max(dx + pad, sh + 6.0)
        x_f0, x_f1 = (foot_outer, 0.0) if sign < 0 else (0.0, foot_outer)
        run = chamfer_run(FOOT_CH)
        fy, y0, y1 = _seam_y_range()
        # 50° lead-in on free sides; bed face stays at y0 down to z=0
        foot = Manifold.hull_points(np.array(
            prof(x_f0 + (run if sign < 0 else 0), x_f1 - (run if sign > 0 else 0),
                 y0, y1 - run, max(COL_R - run, 0.01), COL_CB, 0.0) +
            prof(x_f0, x_f1, y0, y1, COL_R, COL_CB, FOOT_CH)))
        foot = foot + _seam_bar(x_f0, x_f1, FOOT_CH - 0.02, min(z0 + pad_z, met['stem0'] + 2))
        parts.append(foot)
        # hull the foot toward the stem so the Y brace exists at the bottom too
        parts.append(Manifold.batch_hull([
            _seam_bar(x_f0, x_f1, FOOT_CH, FOOT_CH + 4.0),
            _seam_bar(x_stem0, x_stem1, met['stem0'], met['stem0'] + 4.0),
        ]))
    else:
        parts.append(_seam_bar(x_pad0, x_pad1, z0, z0 + pad_z))
        parts.append(Manifold.batch_hull([
            _seam_bar(x_pad0, x_pad1, z0, z0 + pad_z),
            _seam_bar(x_stem0, x_stem1, met['stem0'], met['stem0'] + 4.0),
        ]))
    # upper Y arm: hull top pad to the stem
    parts.append(Manifold.batch_hull([
        _seam_bar(x_pad0, x_pad1, z1 - pad_z, z1),
        _seam_bar(x_stem0, x_stem1, met['stem1'] - 4.0, met['stem1']),
    ]))
    # pegs: top always; bottom only on a standard (between-shelf) leg
    px = sign * dx
    parts.append(peg(delta, z1, up=False).translate((px, 0, 0)))
    if not base:
        parts.append(peg(delta, 0, up=True).translate((px, 0, 0)))
    m = union(parts)
    fy, y0, y1 = _seam_y_range()
    # nothing below the bed plane
    clip = Manifold.cube((120, 60, (z1 + PEG_LEN) + 8), False).translate((-60, y0, -1))
    # keep this half on its side of the seam (tabs added after)
    if sign < 0:
        half = Manifold.cube((80, 60, (z1 + PEG_LEN) + 8), False).translate((-80, y0 - 1, -1))
    else:
        half = Manifold.cube((80, 60, (z1 + PEG_LEN) + 8), False).translate((0, y0 - 1, -1))
    return (m ^ clip) ^ half

def _seam_tab_cs(clr=0.0):
    """Seam-leg dovetail in (u, t), u=0 at the seam, u into the mate. clr>0 shrinks."""
    flare = SEAM_TAB_DEPTH * math.tan(math.radians(SEAM_TAB_ANG))
    n2 = SEAM_TAB_NECK / 2.0
    h2 = n2 + flare
    cs = _cs_of([(0.0, -n2), (SEAM_TAB_DEPTH, -h2), (SEAM_TAB_DEPTH, h2), (0.0, n2)])
    if abs(clr) > 1e-9:
        cs = cs.offset(-float(clr))
        if cs.is_empty() or cs.area() <= 0.2:
            return None
    return cs


def _seam_tab_world(z_c, clr=0.0, lead_top=True, extra_z=0.0):
    """Puzzle tab in the split plane: profile in XZ, extruded in Y.
    Insertion / drop is along +Y (the print-top face). Lead is at +Y."""
    fy, y0, y1 = _seam_y_range()
    y1e, y0e = y1 + extra_z, y0 - extra_z
    h = y1e - y0e
    cs = _seam_tab_cs(clr)
    if cs is None:
        return None
    def _extrude(cs_, z0, z1_):
        hh = z1_ - z0
        if hh < 0.02:
            return None
        return cs_.extrude(hh).translate((0, 0, z0))
    # Extrude in +Z first, then rotate so Z_ext -> -Y and t -> +Z.
    # e=0 ends at y=y1e (insertion tip / print top).
    if lead_top and clr >= -1e-12:
        tip = cs.offset(-TAB_LEAD)
        if tip is None or tip.is_empty() or tip.area() <= 0.15:
            m = _extrude(cs, 0.0, h)
        else:
            m0 = tip.extrude(0.02)
            m1 = cs.extrude(0.02).translate((0, 0, TAB_LEAD))
            m2 = cs.extrude(max(h - TAB_LEAD, 0.02)).translate((0, 0, TAB_LEAD))
            m = Manifold.batch_hull([m0, m1]) + m2
    else:
        m = _extrude(cs, 0.0, h)
    if m is None:
        return None
    # (u, t, e) -> (u, -e, t), then shift so e=0 is at y=y1e and t is at z_c
    return m.rotate((90, 0, 0)).translate((0, y1e, z_c))

def _seam_keep_wall(m, sign=1.0):
    """Clip a cutter so it cannot break the back wall of the stem (leave SEAM_WALL)."""
    fy, y0, y1 = _seam_y_range()
    limit = SEAM_STEM_HALF - SEAM_WALL
    if sign >= 0:
        box = Manifold.cube((limit + 20, 80, 200), False).translate((-20, y0 - 10, -20))
    else:
        box = Manifold.cube((limit + 20, 80, 200), False).translate((-limit, y0 - 10, -20))
    return m ^ box


def _seam_tab_cutter(z_c, clr):
    """Female socket, expanded by clr, with a slightly larger lead at +Y.
    Clipped so the back wall of the stem stays solid."""
    cav = _seam_tab_world(z_c, clr=-float(clr), lead_top=False, extra_z=0.25)
    if cav is None:
        return None
    top = _seam_tab_world(z_c, clr=-(float(clr) + TAB_LEAD), lead_top=False, extra_z=0.4)
    fy, y0, y1 = _seam_y_range()
    if top is not None:
        band = Manifold.cube((80, TAB_LEAD + 1.0, 80), True).translate((0, y1 + 0.1, z_c))
        cav = cav + (top ^ band)
    return _seam_keep_wall(cav, sign=1.0)

def seam_leg_key(clr=None, label=True, key_ang=None, male_draft=None):
    """Double-male Z-draft key (coupon geometry). Prints narrow-end-down, 2.5°
    draft, narrow end on the bed, thick mirrored label on the bed face.
    clr and key_ang are ignored: clearance is 0.15 mm/side and the plan flank is 25°."""
    if male_draft is None:
        male_draft = SEAM_MALE_DRAFT
    m = DJ.key_solid(male_draft)
    if label:
        # "2.5°" at cap 3.0 / 1.0 mm stem fits the chamfered bed with a 1 mm outline margin.
        # "M 2.5°" does not fit that face at a 1 mm stem.
        m = m - text_on_bed("2.5°", 0.0, 0.0, cap=3.0)
    return m

def _seam_key_cutter(z_c, clr, key_ang=None, female_draft=None):
    """Floored 0.5° Z-draft socket, open at the +Y face, bed face left solid.

    clr and key_ang are ignored: clearance is 0.15 mm/side, plan flank 25°.
    """
    if female_draft is None:
        female_draft = SEAM_FEMALE_DRAFT
    fy, y0, y1 = _seam_y_range()
    return DJ.pocket_cutter_standing(female_draft, y_mouth=y1, zc=z_c)

def _seam_bed_centroid(m):
    """(cx, cy, area) of the bed-face section of a lying mesh, or None."""
    try:
        cs = m.slice(0.2)
    except Exception:
        return None
    if cs.is_empty():
        return None
    # bounding box of the 2D section via a thin extrusion's 3D box is awkward;
    # use the mesh box on a thin slice boolean as a fallback later.
    return cs

def _label_lying_half(m, side, clr, height, base=False):
    """Deboss labels on the print bed face after lying(). X-mirrored, unclipped.
    Text sits on the stem, inset from the outline (LABEL_MARGIN)."""
    unlabeled = m
    m = lying(m)
    bb = m.bounding_box()
    length = bb[3] - bb[0]
    # After lying(), standing X (across the seam) is along Y. Both halves are
    # now female (no protruding tab). End pads occupy ~18.5 mm of Y on the
    # outer side; mid stem is SEAM_STEM_HALF (=11 mm). Place labels on the
    # stem centreline, inset from the outline (LABEL_MARGIN).
    # lying() is Rx(90) then Rz(-90), then pinned at the origin. After that
    # the L half's 11 mm stem sits at y=0..11 (mid 5.5) and the R half's stem
    # sits at y=7.5..18.5 (mid 13.0). (The previous assignment was swapped.)
    if side < 0:
        ly = SEAM_STEM_HALF / 2.0  # 5.5
    else:
        ly = 18.5 - SEAM_STEM_HALF / 2.0  # 13.0
    lx = 0.5 * (bb[0] + bb[3])
    num = "0.5°"
    letter = 'L' if side < 0 else 'R'
    tag = f"{int(round(height))}"
    m = m - text_on_bed(num, lx, ly, 0.0, cap=4.0)
    m = m - text_on_bed(letter, bb[0] + 0.18 * length, ly, 0.0, cap=4.0)
    m = m - text_on_bed(tag, bb[3] - 0.18 * length, ly, 0.0, cap=4.0)
    return m, unlabeled

def seam_leg_half(height, delta, side='L', base=False, hole_dx=None, joint_clr=None, label=True, key_ang=None):
    """One print half of the seam Y-leg, already in print orientation if label=True
    (lying on the bed face). Both L (x<=0) and R (x>=0) are female: a bowtie
    pocket is cut in each, and a separate double-male key joins them."""
    if joint_clr is None:
        joint_clr = JOINT_CLR_DEFAULT
    sign = -1.0 if str(side).upper().startswith('L') else 1.0
    met = _seam_metrics(height, base=base, hole_dx=hole_dx)
    body = _seam_half_body(met, sign, delta, base=base)
    _tabs, keys = _seam_joint_sites(met)
    for zc in keys:
        cut = _seam_key_cutter(zc, float(joint_clr), key_ang=key_ang)
        if cut is not None:
            body = body - cut
    if not label:
        return body
    labeled, _ = _label_lying_half(body, sign, joint_clr, height, base=base)
    return labeled

def seam_leg_half_standing(height, delta, side='L', base=False, hole_dx=None, joint_clr=None, key_ang=None):
    """Same half, still in the in-use (standing) frame — for assembly renders."""
    return seam_leg_half(height, delta, side=side, base=base, hole_dx=hole_dx,
                         joint_clr=joint_clr, label=False, key_ang=key_ang)

def seam_leg_assembled(height, delta, base=False, hole_dx=None, joint_clr=None, with_keys=True, key_ang=None):
    """Both halves unioned in the standing frame, keys seated in the pockets."""
    if joint_clr is None:
        joint_clr = JOINT_CLR_DEFAULT
    L = seam_leg_half_standing(height, delta, 'L', base, hole_dx, joint_clr, key_ang=key_ang)
    R = seam_leg_half_standing(height, delta, 'R', base, hole_dx, joint_clr, key_ang=key_ang)
    parts = [L, R]
    if with_keys:
        met = _seam_metrics(height, base=base, hole_dx=hole_dx)
        _, keys = _seam_joint_sites(met)
        fy, y0, y1 = _seam_y_range()
        for zc in keys:
            # Print-frame z=0 is the narrow bed / insertion end. Seat it on the
            # pocket floor (y_mouth - POCKET_DEPTH); the wide end is 0.2 mm shy of the mouth.
            parts.append(DJ.key_seated_in_standing(SEAM_MALE_DRAFT, y_mouth=y1, zc=zc))
    return union(parts)

def seam_leg_plate(height, delta, base=False, hole_dx=None, joint_clr=None, label=True, bed=256.0, margin=None, key_ang=None):
    """Both halves + keys, already lying, packed onto a P1P plate (origin at a corner)."""
    if joint_clr is None:
        joint_clr = JOINT_CLR_DEFAULT
    if margin is None:
        margin = BED_MARGIN
    L = seam_leg_half(height, delta, 'L', base, hole_dx, joint_clr, label=label, key_ang=key_ang)
    R = seam_leg_half(height, delta, 'R', base, hole_dx, joint_clr, label=label, key_ang=key_ang)
    met = _seam_metrics(height, base=base, hole_dx=hole_dx)
    _, key_sites = _seam_joint_sites(met)
    n_keys = max(len(key_sites), 1)
    keys = [seam_leg_key(joint_clr, label=label, key_ang=key_ang) for _ in range(n_keys)]
    parts = [L, R] + [k for k in keys if k is not None]
    # pack in a row along Y, long axes along X, starting at (margin, margin)
    placed, x, y = [], margin, margin
    gap = 8.0
    rows = []
    max_x = bed - margin
    for p in parts:
        b = p.bounding_box()
        w, d = b[3] - b[0], b[4] - b[1]
        if y + d > bed - margin and y > margin:
            # new column (along X)
            y = margin
            x = max((q.bounding_box()[3] for q in placed), default=margin) + gap
        placed.append(p.translate((-b[0] + x, -b[1] + y, -b[2])))
        y += d + gap
    return union(placed)

def seam_leg_n_keys(height, base=False, hole_dx=None):
    met = _seam_metrics(height, base=base, hole_dx=hole_dx)
    _, keys = _seam_joint_sites(met)
    return max(len(keys), 0)


def seam_edge_wall_mm(hole=None):
    """Mid-thickness wall from a finished-edge hole to the plate edge, in mm."""
    hole = HOLE_DEFAULT if hole is None else float(hole)
    return PITCH / 2.0 - hole / 2.0


# ------------------------------------------------------------------ single-pair joiner test (coupon Z-draft)
# Two short female-socket blocks (0.5°) plus one male key (2.5°). Same geometry
# and print orientation as the Y-leg joint: pockets open up, labels on the bed,
# keys narrow-end-down. Replaces the 3×3 taper matrix for this print.

JOINER_BLOCK_W = 20.0   # from the seam into the half
JOINER_BLOCK_D = 30.0   # along the stem
JOINER_BLOCK_H = 12.0   # print height; pocket floor is 5 mm below the top


def _joiner_block_levels(h, ch=0.5):
    """50° bed-side lead-in (no supports) and a 0.5 mm top chamfer."""
    run = float(ch) / math.tan(math.radians(CH_BED_DEG))
    return [(0.0, run), (ch, 0.0), (h - ch, 0.0), (h, ch)]


def draft_joiner_key(label=True):
    """Male 2.5° joiner, print-flat, narrow end and label on the bed."""
    return seam_leg_key(label=label)


def draft_joiner_female(side='L', label=True):
    """Short female-socket block, 0.5° Z-draft pocket opening at the top.

    side 'L' occupies x<=0 (pocket on the +x seam); 'R' occupies x>=0.
    Two blocks butt at x=0 and the key drops in from above.
    """
    W, D, H = JOINER_BLOCK_W, JOINER_BLOCK_D, JOINER_BLOCK_H
    side = str(side).upper()
    if side.startswith('L'):
        box = (-W, 0.0, 0.0, D)
    else:
        box = (0.0, W, 0.0, D)
    body = hull_levels(box, 2.0, _joiner_block_levels(H))
    z_floor = H - SEAM_POCKET_DEPTH
    cut = DJ.pocket_cutter(SEAM_FEMALE_DRAFT, z_floor=z_floor).translate((0.0, D / 2.0, 0.0))
    body = body - cut
    if label:
        # Solid bed face (the pocket does not reach the bed). "F 0.5°" at cap 5
        # is 21.42 mm wide and will not fit across the 20 mm block; rotate it
        # along the 30 mm depth so a 1 mm outline margin is kept. Rotate then
        # X-mirror (not the other way) so the label reads after a flip.
        # Natural Bold stem at cap 5 is already 1.29 mm.
        cx = -W / 2.0 if side.startswith('L') else W / 2.0
        lab, _, _ = text_body("F 0.5°", cap=5.0, depth=TEXT_DEPTH, stroke=TEXT_STROKE_MIN)
        bb = lab.bounding_box()
        lab = lab.translate((-(bb[0] + bb[3]) / 2, -(bb[1] + bb[4]) / 2, 0))
        lab = lab.rotate((0, 0, 90.0)).mirror((1, 0, 0))
        body = body - lab.translate((cx, D / 2.0, -0.05))
    return body


def draft_joiner_pieces():
    """(L block, R block, key) as three separate bodies, already in print orientation."""
    return (
        draft_joiner_female('L', label=True),
        draft_joiner_female('R', label=True),
        draft_joiner_key(label=True),
    )


def draft_joiner_plate(bed=256.0, margin=None):
    """The three joiner-test bodies packed onto a P1P plate, origin at a corner."""
    if margin is None:
        margin = BED_MARGIN
    parts = list(draft_joiner_pieces())
    placed, x, y = [], margin, margin
    gap = 8.0
    for p_ in parts:
        b = p_.bounding_box()
        w, d = b[3] - b[0], b[4] - b[1]
        placed.append(p_.translate((-b[0] + x, -b[1] + y, -b[2])))
        x += w + gap
    return union(placed)


def _seam_strip_label_ok(pts, nx, ny, hole, margin=LABEL_MARGIN):
    """True if every ink point stays `margin` inside the outline and outside every hole."""
    hole = HOLE_DEFAULT if hole is None else float(hole)
    r = hole / 2.0 + margin
    W, D = nx * PITCH, ny * PITCH
    if pts.min(0)[0] < margin or pts.min(0)[1] < margin:
        return False
    if pts.max(0)[0] > W - margin or pts.max(0)[1] > D - margin:
        return False
    for i in range(nx):
        for j in range(ny):
            cx, cy = (i + 0.5) * PITCH, (j + 0.5) * PITCH
            d2 = (pts[:, 0] - cx) ** 2 + (pts[:, 1] - cy) ** 2
            if (d2 < r * r).any():
                return False
    return True


def seam_edge_strip(side='A', nx=4, ny=1, hole=None, label=True, tag=None):
    """A finished-edge test strip (default 4x1 = 80 x 20 mm) with the real v6.5/v6.6
    panel grid: 13.95 mm holes on a 20 mm pitch, 10 mm from each edge, EDGE_R
    round-over, no joints. Two strips butt flush along a long edge; the edge
    holes are then 20 mm centre-to-centre. Labels are debossed on the bed face,
    X-mirrored, and kept at least LABEL_MARGIN inside the outline and holes."""
    hole = HOLE_DEFAULT if hole is None else float(hole)
    tag = SEAM_STRIP_TAG if tag is None else str(tag).upper()
    letter = str(side).upper()[:1]
    m = panel(nx, ny, hole=hole)
    if not label:
        return m
    # Letter in the first web (between holes 0 and 1); version in the last web,
    # rotated 90 deg so the longer string runs along Y (the 20 mm depth).
    lx = 1.0 * PITCH          # web between holes 0 and 1
    vx = (nx - 1.0) * PITCH   # web between the last two holes
    ly = ny * PITCH / 2.0
    letter_cap, tag_cap = 2.6, 2.2
    for s, x, cap, yaw in ((letter, lx, letter_cap, 0.0), (tag, vx, tag_cap, 90.0)):
        pts = text_glyph_points(s, x, ly, cap=cap, center=True, x_mirror=True)
        if abs(yaw) > 1e-9:
            # glyph points are already X-mirrored and centred; rotate about (x, ly)
            c, s_ = math.cos(math.radians(yaw)), math.sin(math.radians(yaw))
            rel = pts - np.array([x, ly])
            pts = np.column_stack((rel[:, 0] * c - rel[:, 1] * s_,
                                   rel[:, 0] * s_ + rel[:, 1] * c)) + np.array([x, ly])
        if not _seam_strip_label_ok(pts, nx, ny, hole):
            raise RuntimeError(f"seam strip label {s!r} violates the {LABEL_MARGIN} mm margin")
        m = m - text_on_bed(s, x, ly, 0.0, cap=cap, yaw=yaw, stroke=0.0)
    return m


def _pack_row(parts, bed=256.0, margin=None, gap=8.0):
    if margin is None:
        margin = BED_MARGIN
    placed, x, y = [], margin, margin
    for p in parts:
        b = p.bounding_box()
        w, d = b[3] - b[0], b[4] - b[1]
        if y + d > bed - margin and y > margin:
            y = margin
            x = max((q.bounding_box()[3] for q in placed), default=margin) + gap
        placed.append(p.translate((-b[0] + x, -b[1] + y, -b[2])))
        y += d + gap
    return union(placed) if placed else Manifold()


def seam_edge_test_plate(hole=None, tag=None, bed=256.0, margin=None):
    """Default test plate: two separate 4x1 finished-edge strips, already on the bed."""
    a = seam_edge_strip('A', hole=hole, tag=tag)
    b = seam_edge_strip('B', hole=hole, tag=tag)
    return _pack_row([a, b], bed=bed, margin=margin, gap=10.0)


def plan_leg_layout(nx, ny, xs, ys, cx_off, cy_off):
    """Minimal legs for a snapped shelf of nx x ny cells split as xs, ys.
    Always 4 corner legs. A 4-arm hub at every 2x2 crossing; a T-hub at the
    mid-point of any remaining 1x2 seam. Returns dict with corners, hubs, counts, notes.
    """
    W, D = nx * PITCH, ny * PITCH
    corners = [
        dict(x=PITCH / 2, y=PITCH / 2, role="corner-SW"),
        dict(x=W - PITCH / 2, y=PITCH / 2, role="corner-SE"),
        dict(x=PITCH / 2, y=D - PITCH / 2, role="corner-NW"),
        dict(x=W - PITCH / 2, y=D - PITCH / 2, role="corner-NE"),
    ]
    seam_x = [cx_off[i + 1] * PITCH + PITCH / 2 for i in range(len(xs) - 1)]
    seam_y = [cy_off[j + 1] * PITCH + PITCH / 2 for j in range(len(ys) - 1)]
    hubs = []
    for sx in seam_x:
        for sy in seam_y:
            hubs.append(dict(kind="cross", x=sx, y=sy, role="hub-cross"))
    # leftover 1x2 seams (a split in only one direction, or a seam that doesn't
    # meet a crossing, e.g. a 3x1): put a T at mid-span of that seam
    if seam_x and not seam_y:
        mid_j = ny // 2
        sy = (mid_j + 0.5) * PITCH
        for sx in seam_x:
            hubs.append(dict(kind="tee_x", x=sx, y=sy, role="hub-T"))
    if seam_y and not seam_x:
        mid_i = nx // 2
        sx = (mid_i + 0.5) * PITCH
        for sy in seam_y:
            hubs.append(dict(kind="tee_y", x=sx, y=sy, role="hub-T"))
    n_cross = sum(1 for h in hubs if h["kind"] == "cross")
    n_tee = sum(1 for h in hubs if h["kind"].startswith("tee"))
    per_tier = 4 + n_cross + n_tee
    return dict(
        corners=corners, hubs=hubs,
        n_corners=4, n_hubs_cross=n_cross, n_hubs_tee=n_tee,
        per_tier=per_tier,
        note=("4 corner legs + "
              + (", ".join(s for s in [
                    (f"{n_cross} center hub" + ("s" if n_cross != 1 else "") + " (two Y pieces each)" if n_cross else ""),
                    (f"{n_tee} T-hub" + ("s" if n_tee != 1 else "") + " (one piece each)" if n_tee else ""),
                ] if s) or "no hub (single panel)")
              + f" = {per_tier} supports per tier."),
    )

def shelf_sag_mm(W=380.0, D=260.0, load_kg=5.0, E=2000.0, with_hub=True):
    """Quick two-way beam (full-width) + reported Ritz numbers for the standard case.
    For the 380x260 kitchen shelf the Ritz Kirchhoff-plate values (free edges,
    corner supports, 15-term polynomial) at E=2.0 GPa, 5 kg uniform are:
      4 corners only: 0.44 mm max (mid long-edge), 0.43 mm at centre
      4 corners + hub: 0.04 mm max (mid short-edge)
    This helper returns those locked numbers when the size matches, otherwise a
    simply-supported full-width beam spanning the long side (a lower bound).
    """
    F = load_kg * 9.81
    I = D * T ** 3 / 12.0
    beam = 5 * F * W ** 3 / (384.0 * E * I)
    if abs(W - 380) < 1 and abs(D - 260) < 1 and abs(load_kg - 5) < 0.01 and abs(E - 2000) < 1:
        return dict(E=E, load_kg=load_kg,
                    corners_only_max=0.44, corners_only_center=0.43,
                    corners_plus_hub_max=0.04, beam_long_span=round(beam, 3),
                    unit="mm")
    return dict(E=E, load_kg=load_kg, beam_long_span=round(beam, 3),
                corners_plus_hub_max=None, unit="mm",
                note="non-standard size; beam long-span is a lower bound")


# GridShelf v6 kitchen-item library and packing (lockstep with designer/geometry.js).
PACK_CLEAR_DEFAULT = 8.0
ITEM_LIBRARY = [
    dict(id="mason16", name="Mason jar, regular 16 oz", shape="jar", w=82.0, d=82.0, h=132.0, stack=0,
         note="Ball regular-mouth pint (16 oz). Body Ø 82 mm, 132 mm tall (5.2 in)."),
    dict(id="mason32", name="Mason jar, wide 32 oz", shape="jar", w=99.0, d=99.0, h=175.0, stack=0,
         note="Ball wide-mouth quart (32 oz). Body Ø 99 mm, 175 mm tall (6.9 in)."),
    dict(id="mug", name="Coffee mug", shape="mug", w=115.0, d=82.0, h=95.0, stack=0, body=82.0,
         note="Typical 11–12 oz mug. Body Ø 82 mm, 95 mm tall, 115 mm wide including the handle."),
    dict(id="pint", name="Pint glass", shape="glass", w=87.0, d=87.0, h=152.0, stack=0,
         note="US shaker pint (~16 oz). Rim Ø 87 mm, 152 mm tall (6 in)."),
    dict(id="dinner", name="Dinner plate (stacked)", shape="plate", w=267.0, d=267.0, h=25.0, stack=22.0,
         note="Typical 10.5 in dinner plate. Ø 267 mm, 25 mm tall; stacks at a 22 mm pitch."),
    dict(id="salad", name="Salad plate", shape="plate", w=216.0, d=216.0, h=20.0, stack=18.0,
         note="Typical 8.5 in salad plate. Ø 216 mm, 20 mm tall; stacks at an 18 mm pitch."),
    dict(id="bowl", name="Bowl", shape="bowl", w=152.0, d=152.0, h=70.0, stack=0,
         note="Typical cereal or soup bowl. Ø 152 mm (6 in), 70 mm tall."),
    dict(id="pasta", name="Pasta / dish bowl", shape="bowl", w=229.0, d=229.0, h=55.0, stack=0,
         note="Typical pasta or entrée bowl. Ø 229 mm (9 in), 55 mm tall."),
    dict(id="custom", name="Custom item", shape="box", w=100.0, d=100.0, h=100.0, stack=0,
         note="You set width × depth × height in millimetres."),
]

def find_item(item_id):
    return next((it for it in ITEM_LIBRARY if it["id"] == item_id), ITEM_LIBRARY[0])

def item_size(item):
    return dict(w=float(item["w"]), d=float(item["d"]), h=float(item["h"]), stack=float(item.get("stack") or 0))

def pack_opening(shelf_w, shelf_d, opening_h, item, clearance=PACK_CLEAR_DEFAULT, inset=PACK_CLEAR_DEFAULT):
    sz = item_size(item)
    w, d, h, stack = sz["w"], sz["d"], sz["h"], sz["stack"]
    too_tall = h > opening_h + 1e-6
    usable_w, usable_d = shelf_w - 2 * inset, shelf_d - 2 * inset
    pitch_w, pitch_d = w + clearance, d + clearance
    nx = int((usable_w + clearance) / pitch_w + 1e-9) if pitch_w > 0 else 0
    ny = int((usable_d + clearance) / pitch_d + 1e-9) if pitch_d > 0 else 0
    empty = dict(placements=[], count=0, cols=0, rows=0, stacks=0, area_pct=0.0,
                 too_tall=too_tall, too_wide=True, over=True, opening_h=opening_h, item_h=h)
    if nx < 1 or ny < 1:
        return empty
    stacks = 1
    if stack > 0:
        stacks = (1 + int((opening_h - h) / stack + 1e-9)) if opening_h >= h else 1
        stacks = max(1, stacks)
    grid_w = nx * w + (nx - 1) * clearance
    grid_d = ny * d + (ny - 1) * clearance
    x0 = inset + (usable_w - grid_w) / 2 + w / 2
    y0 = inset + (usable_d - grid_d) / 2 + d / 2
    placements = []
    for j in range(ny):
        for i in range(nx):
            for k in range(stacks):
                placements.append(dict(x=x0 + i * pitch_w, y=y0 + j * pitch_d, z=k * (stack or h), stack=k))
    area_pct = round(100.0 * (nx * ny) * w * d / (shelf_w * shelf_d), 1)
    return dict(placements=placements, count=len(placements), cols=nx, rows=ny, stacks=stacks,
                area_pct=area_pct, too_tall=too_tall, too_wide=False, over=too_tall,
                opening_h=opening_h, item_h=h)

def cabinet_openings(plan, thickness=None, peg_len=None):
    T0 = T if thickness is None else thickness
    PEG0 = PEG_LEN if peg_len is None else peg_len
    hs = plan["legs"]["heights"]
    levels, z = [], 0.0
    for s, h in enumerate(hs):
        levels.append(dict(
            id=s,
            name="Floor (under first shelf)" if s == 0 else f"Shelf {s} (under shelf {s + 1})",
            z=z, h=h, kind="base" if s == 0 else "standard",
            printed=h + (PEG0 if s == 0 else 2 * PEG0),
        ))
        z += h + T0
    levels.append(dict(
        id=len(hs), name="Opening above the top shelf (not a shelf)",
        z=z, h=float(plan["legs"]["top_clearance"]), kind="opening", printed=None,
    ))
    return levels

def lying(m):
    """orient a leg for printing: bed face (-y) -> bed (z=0), long axis -> +x, min corner at origin (+ optional offset)"""
    m = m.rotate((90, 0, 0)).rotate((0, 0, -90))
    b = m.bounding_box()
    return m.translate((-b[0], -b[1], -b[2]))

def lying_label(m):
    """Print orientation for a labeled fit peg: bed down, long axis along +X so a label
    running along the column (along='z') reads left-to-right, tops up, from above as printed."""
    m = lying(m)
    b = m.bounding_box()
    return m.translate((-b[0], -b[1], -b[2]))

def fit_sample(label, delta):
    """Labeled test peg: 24 mm grip column (3x v4.1), 36 mm overall. 5 mm cap DEBOSSED 0.5 mm
    into the +Y face, which is the TOP face when printed lying — never the bed face, so the
    recess does not create an overhang."""
    m = leg(FIT_SAMPLE_H, delta)
    zc = PEG_LEN + FIT_SAMPLE_H/2
    return m - text_on_leg_top(label, zc, cap=FIT_TEXT_CAP, along='z')

def fit_coupon():
    """5 holes of different sizes (HOLE_SIZES), each labeled on the top flange (debossed 0.5 mm,
    5 mm cap, two decimals). Labels sit on the UP-facing surface of a flat-printed coupon, so
    the recess does not create an overhang."""
    n = len(HOLE_SIZES)
    W, D = n*COUPON_PITCH, PITCH + COUPON_FLANGE
    body = hull_levels((0, W, 0, D), PANEL_R, panel_levels())
    holes = union([hole_cutter((i+0.5)*COUPON_PITCH, PITCH/2, h) for i, h in enumerate(HOLE_SIZES)])
    ylbl = PITCH + COUPON_FLANGE/2
    labels = union([text_on_top(f"{h:.2f}", (i+0.5)*COUPON_PITCH, ylbl, T, cap=FIT_TEXT_CAP)
                    for i, h in enumerate(HOLE_SIZES)])
    return body - holes - labels

def fit_plate():
    """Coupon + 5 labeled pegs, all already lying on the bed. Pegs are stacked in Y at
    FIT_PLATE_PEG_PITCH. Each peg's debossed label reads left-to-right from above as printed."""
    parts = [fit_coupon()]
    y0 = PITCH + COUPON_FLANGE + 8
    coupon_w = 5*COUPON_PITCH
    for i, (label, delta, tag) in enumerate(FITS):
        p = lying_label(fit_sample(label, delta))
        b = p.bounding_box()
        xoff = (coupon_w - (b[3]-b[0])) / 2
        parts.append(p.translate((xoff, y0 + i*FIT_PLATE_PEG_PITCH, 0)))
    return union(parts)


def peg_gauge():
    """Universal peg + hole gauge, already in print orientation (flat on the bed).
    Left: a 12.7 mm coupon with one default 13.95 through-hole (depth 12.7 > 6).
    Right: one default 14.05-across peg, lying, 16 mm grip. Debossed 0.5 mm labels
    on the upward face only — never raised, never on the bed face.
    """
    # hole block: 36 x 32 x T, hole centred in a 20 mm cell, labels on the top face
    bw, bd = 36.0, 32.0
    cx, cy = bw / 2, 12.0
    body = hull_levels((0, bw, 0, bd), PANEL_R, panel_levels())
    body = body - hole_cutter(cx, cy, HOLE_DEFAULT)
    body = body - text_on_top("HOLE", cx, 24.5, T, cap=4.0)
    body = body - text_on_top(f"{HOLE_DEFAULT:.2f}", cx, 28.8, T, cap=4.0)
    # lying default peg with a short labeled grip
    d = FIT[FIT_DEFAULT]
    grip = 16.0
    peg_m = leg(grip, d)  # standard: peg both ends, easier to handle than a bare peg
    # Use a single-ended "gauge peg": a short column + one peg, labeled on +Y (top when lying)
    # A full two-ended sample is clearer (same as a tiny standard leg). Label across-ribs and length.
    peg_m = peg_m - text_on_leg_top(f"{PEG_ACROSS_DEFAULT:.2f}", PEG_LEN + grip / 2, cap=4.0, along="z")
    peg_m = lying_label(peg_m)
    pb = peg_m.bounding_box()
    # place to the right of the coupon, aligned on the bed (z=0 already)
    gap = 8.0
    peg_m = peg_m.translate((bw + gap, 2.0, 0.0))
    # a small label block in front of the peg for PEG / L 6, print-flat, labels on top
    lw, ld = (pb[3] - pb[0]), 14.0
    label = hull_levels((bw + gap, bw + gap + lw, -ld - 2.0, -2.0), PANEL_R, panel_levels())
    mid_x = bw + gap + lw / 2
    mid_y = (-ld - 2.0 - 2.0) / 2
    label = label - text_on_top("PEG", mid_x, mid_y + 3.2, T, cap=4.0)
    label = label - text_on_top(f"L {PEG_LEN:.0f}", mid_x, mid_y - 2.2, T, cap=4.0)
    return union([body, peg_m, label])


def save(m, path, info):
    t = to_tm(m)
    t.export(path)
    info[os.path.basename(path)] = dict(watertight=bool(t.is_watertight), volume=bool(t.is_volume),
        mm3=round(float(t.volume), 1), tris=len(t.faces), bounds=np.round(t.bounds, 3).tolist(),
        genus=int(m.genus()))
    return t

if __name__ == "__main__":
    os.makedirs("STL", exist_ok=True); info = {}
    d = FIT[FIT_DEFAULT]
    LP = 22.0                                   # plate pitch across lying production legs (column is 18 wide)
    for n, (nx, ny) in SHELVES.items():
        save(panel(nx, ny), f"STL/{n}.stl", info)
    for g in LEG_GAPS:                          # all leg STLs are already lying on their bed face
        save(lying(leg(g, d)), f"STL/leg_{g}.stl", info)
        save(lying(leg(g, d, corner=True)), f"STL/leg_corner_{g}.stl", info)
        save(lying(leg(g, d, base=True)), f"STL/leg_base_{g}.stl", info)
        save(lying(leg(g, d, corner=True, base=True)), f"STL/leg_base_corner_{g}.stl", info)
    save(fit_coupon(), "STL/fit_coupon.stl", info)
    for label, delta, tag in FITS:
        save(lying_label(fit_sample(label, delta)), f"STL/fit_peg_{label}.stl", info)
    save(fit_plate(), "STL/plate_fit_test.stl", info)
    save(peg_gauge(), "STL/peg_gauge.stl", info)
    save(union([lying(leg(100, d)).translate((0, j*LP, 0)) for j in range(4)]), "STL/plate_legs100_x4.stl", info)
    save(union([lying(leg(100, d, base=True)).translate((0, j*LP, 0)) for j in range(4)]), "STL/plate_base100_x4.stl", info)
    p = dict(PITCH=PITCH, T=T, HOLE_REF=HOLE_REF, HOLE_DEFAULT=HOLE_DEFAULT, HOLE_SIZES=HOLE_SIZES, RIB=PITCH-HOLE_DEFAULT, HOLE_R=HOLE_R, HOLE_CH=HOLE_CH, PANEL_R=PANEL_R, EDGE_R=EDGE_R,
             PEG_LEN=PEG_LEN, PEG_BODY=HOLE_REF-2*PEG_CLR, PEG_FLAT_CLR=PEG_FLAT_CLR, PEG_TIP_CH=PEG_TIP_CH, PEG_ROOT_CH=PEG_ROOT_CH,
             RIBS=6, FITS=[{ "label": lab, "delta": dv, "tag": tag, "across_ribs": round(HOLE_REF+dv, 2),
                             "rib_height_sides": round(PEG_CLR+dv/2, 3),
                             "rib_height_top": round(HOLE_REF+dv-(HOLE_REF/2-PEG_FLAT_CLR)-(HOLE_REF/2-PEG_CLR), 3)}
                           for lab, dv, tag in FITS],
             FIT_DEFAULT=FIT_DEFAULT, FIT_DEFAULT_LABEL=FIT_LABEL[FIT_DEFAULT],
             COL=COL, COL_R=COL_R, COL_CB=COL_CB, SHOULDER=SHOULDER, FOOT_CH=FOOT_CH, CH_BED_DEG=CH_BED_DEG,
             TEXT_CAP=TEXT_CAP, FIT_TEXT_CAP=FIT_TEXT_CAP, TEXT_DEPTH=TEXT_DEPTH, FIT_SAMPLE_H=FIT_SAMPLE_H,
             COUPON_PITCH=COUPON_PITCH, COUPON_FLANGE=COUPON_FLANGE, FIT_PLATE_PEG_PITCH=FIT_PLATE_PEG_PITCH,
             note_holes="v5 coupon holes are 13.85, 13.90, 13.95, 14.00, 14.05 mm, each labeled. Pegs are 14.15, 14.10, 14.05, 14.00, 13.95 mm (the number is the size across the crush ribs). Matrix is centred on the tested 14.05 peg + 13.95 hole, now the designer defaults. Debossed 5 mm labels on the top face as printed.",
             note_stack="A leg above and a leg below a shelf line up flush when both are inserted with the flat bed-face pointing the same way.",
             note_base="A base leg has a flat foot (no peg) that sits on the cabinet floor and a peg only on the top. Height is the clear gap from the floor to the underside of the first shelf. Printed length = height + 6 mm.",
             note_print="Panels (shelves and the fit coupon) print flat: bottom outer edges and hole bottoms are 50 deg chamfers, top edges stay rounded. Legs and pegs print lying on their full-length flat face. Supports OFF.")
    json.dump(dict(params=p, files=info), open("info.json", "w"), indent=1)
    for k, v in info.items(): print(k, v["watertight"], v["volume"], v["genus"], v["mm3"], v["bounds"])
