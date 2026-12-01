"""Overhang check for lying legs: (1) mesh faces facing down steeper than 45 deg, (2) layer-by-layer growth > 0.2 mm (=45 deg at 0.2 layers)"""
import numpy as np
from manifold3d import JoinType
import build as B
def mesh_check(m, name):
    t = B.to_tm(m); n = t.face_normals; c = t.triangles_center
    down = n[:, 2] < -0.7075
    on_bed = np.abs(t.triangles[:, :, 2]).max(1) < 1e-4
    bad = down & ~on_bed
    print(f"{name}: faces steeper than 45deg (not on bed): {bad.sum()}  bed-contact faces: {(down&on_bed).sum()}  min nz={n[:,2].min():.4f}")
    if bad.any(): print('   worst at', c[bad][:5].round(2).tolist())
    return bad.sum()
def layer_check(m, name, lh=0.2, tol=0.03):
    b = m.bounding_box(); zmax = b[5]; worst = 0; wz = None; prev = None
    k = 0
    while (k+0.5)*lh < zmax:
        cs = m.slice((k+0.5)*lh)
        if prev is not None and not cs.is_empty():
            sup = prev.offset(lh+tol, JoinType.Miter, 2.0, 24) if not prev.is_empty() else None
            over = cs - sup if sup is not None else cs
            a = over.area() if not over.is_empty() else 0.0
            if a > worst: worst, wz = a, (k+0.5)*lh
        prev = cs; k += 1
    print(f"{name}: layer check, largest area of a layer not supported within 0.2 mm of the layer below: {worst:.3f} mm2 (z={wz})")
    return worst
if __name__ == "__main__":
    d = B.FIT[B.FIT_DEFAULT]
    for nm, m in [('leg_100 std', B.lying(B.leg(100, d))),
                  ('leg_100 corner', B.lying(B.leg(100, d, corner=True))),
                  ('leg_base_100', B.lying(B.leg(100, d, base=True))),
                  ('leg_base_corner_100', B.lying(B.leg(100, d, corner=True, base=True))),
                  ('fit peg 14.15', B.lying_label(B.fit_sample('14.15', B.FIT['14.15']))),
                  ('fit peg 14.05', B.lying_label(B.fit_sample('14.05', d))),
                  ('fit peg 13.95', B.lying_label(B.fit_sample('13.95', B.FIT['13.95']))),
                  ('fit coupon', B.fit_coupon()),
                  ('plate_fit_test', B.fit_plate()),
                  ('shelf_10x6', B.panel(10, 6)),
                  ('leg_250 std', B.lying(B.leg(240, d)))]:
        mesh_check(m, nm); layer_check(m, nm)
