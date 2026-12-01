import json, sys
sys.argv=[sys.argv[0]]
exec(open('gap_survival_v4.py').read().split("bar, leaves, _ = B.build()")[0])
import build_v4 as V
out={}
for name, fn, (gx,gy) in (("P1P","slice/out_p1p/plate_1.gcode",(128,128)),("U1","slice/out_u1/plate_1.gcode",(135.5,136))):
    S=parse(fn); res={}
    for z,w,t,pts in S:
        if t not in ("Bridge","Overhang wall","Support","Support interface"): continue
        x=sum(p[0] for p in pts)/len(pts)-gx; y=sum(p[1] for p in pts)/len(pts)-gy+16.75
        # which region
        if y > V.YA+V.R+0.3: reg="leaf paddle (label pocket)"
        elif y < V.YA-V.R-0.3: reg="bar strip (label pocket)"
        else:
            hi=None
            for i in range(4):
                a,b=V.leaf_x(i)
                if a-3.5<x<b+3.5: hi=V.lab_leaf(i)
            reg=f"hinge {hi}" if hi else "bar knuckle end"
        r=res.setdefault(t,{}).setdefault(reg,{"lines":0,"z":[99,0]})
        r["lines"]+=1; r["z"]=[min(r["z"][0],z),max(r["z"][1],z)]
    out[name]=res
print(json.dumps(out,indent=1)); json.dump(out,open("feature_locations.json","w"),indent=1)
