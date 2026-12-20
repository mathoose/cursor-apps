const G=require("./queue-groups.js");let f=0;function c(n,x){console.log((x?"PASS ":"FAIL ")+n);if(!x)f++}
c("long ready = overnight",G.classify({readyCount:2,minutes:480})==="overnight");
c("short ready = quick",G.classify({readyCount:1,minutes:77})==="quick");
c("boundary 150 quick / 151 overnight",G.classify({readyCount:1,minutes:150})==="quick"&&G.classify({readyCount:1,minutes:151})==="overnight");
c("nothing ready = future",G.classify({readyCount:0,minutes:0})==="future"&&G.classify({readyCount:0,minutes:600})==="future");
c("override wins",G.classify({override:"future",readyCount:3,minutes:30})==="future"&&G.classify({override:"quick",readyCount:0,minutes:0})==="quick");
c("bad override ignored",G.classify({override:"nope",readyCount:1,minutes:30})==="quick");
const items=[1,2,3,4,5].map(i=>({key:"k"+i,minutes:[300,30,0,90,30][i-1]}));
let h=G.splitHorizon(items,{},"p1p");
c("default first3 short rest long",h.short.map(x=>x.key).join()==="k1,k2,k3"&&h.long.map(x=>x.key).join()==="k4,k5");
h=G.splitHorizon(items,{"p1p:k5":"short","p1p:k1":"long"},"p1p");
c("explicit horizon move wins",h.short.some(x=>x.key==="k5")&&h.long.some(x=>x.key==="k1"));
const h2=G.splitHorizon(items,{"p1p:k5":"short"},"u1");
c("horizon is per-printer",h2.long.some(x=>x.key==="k5"));
c("priority sort = queue order",G.sortItems(items,"priority").map(x=>x.key).join()==="k1,k2,k3,k4,k5");
c("time sort shortest first unknown last stable",G.sortItems(items,"time").map(x=>x.key).join()==="k2,k5,k4,k1,k3");
c("empty safe",G.splitHorizon([],{},"p1p").short.length===0&&G.sortItems(null,"time").length===0);
const fs=require("fs"),rd=fs.readFileSync(__dirname+"/ready.js","utf8"),qt=fs.readFileSync(__dirname+"/queue-tab.js","utf8"),idx=fs.readFileSync(__dirname+"/index.html","utf8"),bk=fs.readFileSync(__dirname+"/../apps-backup.js","utf8");
c("files groups rendered",rd.includes("data-file-group-section")&&rd.includes("Overnight")===false||rd.includes("file-group-head"));
c("move to top one tap",rd.includes("data-q-top")&&rd.includes("Move to top of queue")&&rd.includes("meta.order = keys.concat"));
c("group override persisted+backup",rd.includes("printer-file-groups-v1")&&bk.includes("fileGroups"));
c("queue short/long + sort",qt.includes("Short-term")&&qt.includes("Long-term")&&qt.includes("data-uq-sort")&&qt.includes("data-uq-horizon"));
c("v40 signals",idx.includes("printer-live-v40")&&idx.includes("queue-groups.js?v=40")&&idx.includes("queue-tab.js?v=40")&&idx.includes("ready.js?v=40"));
const mixed=[{key:"a",target:"any",project:"Branch hanger",catalogId:1,sources:["Worked file"]},
{key:"b",target:"p1p",sources:["Review Want"]},{key:"c",target:"u1",sources:["Queued"]},
{key:"d",target:"any",sources:["Review Want"]},{key:"e",target:"any",sources:["Review Want"]},
{key:"f",target:"any",sources:["Review Want"]},{key:"g",target:"any",sources:["Review Want"]}];
let bp=G.splitBuckets(mixed.filter(x=>x.target!=="u1"),{},"p1p");
c("project bucket = worked/project files",bp.project.map(x=>x.key).join()==="a");
c("short = next 3 non-project, long = rest",bp.short.map(x=>x.key).join()==="b,d,e"&&bp.long.map(x=>x.key).join()==="f,g");
bp=G.splitBuckets(mixed,{"p1p:a":"long","p1p:g":"project"},"p1p");
c("explicit Project/Long move wins per printer",bp.long.some(x=>x.key==="a")&&bp.project.some(x=>x.key==="g"));
c("bucket move is per-printer",G.bucketOf(mixed,{"p1p:g":"project"},"u1","g")==="long");
const pos=G.jointPositions(mixed,{});
c("joint # all in one",pos.a.joint===1&&pos.g.joint===7);
c("Any gets P1P and U1 #",pos.a.p1p===1&&pos.a.u1===1&&pos.d.p1p===3&&pos.d.u1===3);
c("printer-only item has no other-printer #",pos.b.p1p===2&&pos.b.u1===0&&pos.c.u1===2&&pos.c.p1p===0);
c("joint buckets per printer",pos.a.bucket.p1p==="project"&&pos.g.bucket.u1==="long");
c("joint/project UI wired",qt.includes("Joint queue")&&qt.includes("Project queue")&&qt.includes("jointPositions")&&qt.includes('data-uq-horizon="project"')&&qt.includes("uq-views"));
c("empty joint safe",Object.keys(G.jointPositions([],{})).length===0&&G.splitBuckets([],{},"p1p").project.length===0);
if(f)process.exit(1);console.log("All queue-groups tests passed");
