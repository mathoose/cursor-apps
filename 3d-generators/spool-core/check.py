import trimesh, sys
from collections import Counter
for n in sys.argv[1:]:
    t = trimesh.load(n)
    cnt = Counter(map(tuple, t.edges_sorted.tolist()))
    bad = [k for k,v in cnt.items() if v!=2]
    print(n.split('/')[-1], "faces", len(t.faces), "watertight", t.is_watertight, "nonmanifold edges", len(bad), "bodies", t.body_count, "vol", round(t.volume,1))
    for k in bad[:3]: print("   ", t.vertices[list(k)].round(3).tolist())
