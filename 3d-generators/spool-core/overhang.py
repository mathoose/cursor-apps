import json, sys, numpy as np, trimesh
LIMIT = 75.0
def analyze(path, zmin=0.25):
    t = trimesh.load(path)
    n = t.face_normals; c = t.triangles_center; a = t.area_faces
    down = (n[:, 2] < -1e-4) & (c[:, 2] > zmin)
    ang = np.degrees(np.arcsin(np.clip(-n[:, 2], 0, 1)))
    b = t.bounds
    cx, cy = (b[0][0] + b[1][0]) / 2, (b[0][1] + b[1][1]) / 2
    r = np.hypot(c[:, 0] - cx, c[:, 1] - cy)
    return t, ang, down, r, c, a
if __name__ == "__main__":
    for name in sys.argv[1:]:
        t, ang, down, r, c, a = analyze(f"STL/spoolcore_v3.6_{name}.stl")
        print("==", name, "down faces", down.sum(), "max", ang[down].max().round(2))
        for lo, hi in [(0,45),(45,60),(60,70),(70,75),(75,85),(85,90.1)]:
            m = down & (ang>=lo) & (ang<hi)
            print(f"  {lo}-{hi}: n={m.sum()} area={a[m].sum():.1f}")
        m = down & (ang > 61)
        idx = np.argsort(-ang[m])[:15]
        for i in np.where(m)[0][np.argsort(-ang[m])][:25]:
            print(f"   ang={ang[i]:.1f} r={r[i]:.2f} z={c[i,2]:.2f} area={a[i]:.3f}")
