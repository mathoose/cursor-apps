const G=require("./queue-groups.js");let f=0;function c(n,x){console.log((x?"PASS ":"FAIL ")+n);if(!x)f++}
c("long ready = overnight",G.classify({readyCount:2,minutes:480})==="overnight");
c("short ready = quick",G.classify({readyCount:1,minutes:77})==="quick");
c("boundary 150 quick / 151 overnight",G.classify({readyCount:1,minutes:150})==="quick"&&G.classify({readyCount:1,minutes:151})==="overnight");
c("nothing ready = future",G.classify({readyCount:0,minutes:0})==="future"&&G.classify({readyCount:0,minutes:600})==="future");
c("override wins",G.classify({override:"future",readyCount:3,minutes:30})==="future"&&G.classify({override:"quick",readyCount:0,minutes:0})==="quick");
c("bad override ignored",G.classify({override:"nope",readyCount:1,minutes:30})==="quick");
const items=[1,2,3,4,5].map(i=>({key:"k"+i,minutes:[300,30,0,90,30][i-1]}));
let h=G.splitHorizon(items,{},"p1p");
c("v41 duration buckets: <180 short, >=180 long, unknown project",h.short.map(x=>x.key).join()==="k2,k4,k5"&&h.long.map(x=>x.key).join()==="k1"&&h.project.map(x=>x.key).join()==="k3");
h=G.splitHorizon(items,{"p1p:k1":"short","p1p:k2":"long"},"p1p");
c("old manual horizon ignored, auto wins",h.long.some(x=>x.key==="k1")&&h.short.some(x=>x.key==="k2"));
c("durationTag boundary 179/180/unknown",G.durationTag({minutes:116})==="short"&&G.durationTag({minutes:179})==="short"&&G.durationTag({minutes:180})==="long"&&G.durationTag({minutes:0})==="unknown"&&G.durationTag({})==="unknown");
c("tag labels",G.tagLabel({minutes:116})==="Short print"&&G.tagLabel({minutes:240})==="Long print"&&G.tagLabel({})==="? time unknown");
c("priority sort = queue order",G.sortItems(items,"priority").map(x=>x.key).join()==="k1,k2,k3,k4,k5");
c("time sort shortest first unknown last stable",G.sortItems(items,"time").map(x=>x.key).join()==="k2,k5,k4,k1,k3");
c("empty safe",G.splitHorizon([],{},"p1p").short.length===0&&G.sortItems(null,"time").length===0);
const fs=require("fs"),rd=fs.readFileSync(__dirname+"/ready.js","utf8"),qt=fs.readFileSync(__dirname+"/queue-tab.js","utf8"),idx=fs.readFileSync(__dirname+"/index.html","utf8"),bk=fs.readFileSync(__dirname+"/../apps-backup.js","utf8");
c("v43 project log binder replaces files groups",rd.includes("binder-tab")&&rd.includes("Latest edits")&&!rd.includes("data-file-group-section"));
c("move to top one tap",rd.includes("data-q-top")&&rd.includes("Move to top of queue")&&rd.includes("meta.order = keys.concat"));
c("group override persisted+backup",rd.includes("printer-file-groups-v1")&&bk.includes("fileGroups"));
c("queue short/long + sort, no manual bucket buttons",qt.includes("Short-term queue")&&qt.includes("Long-term queue")&&qt.includes("data-uq-sort")&&!qt.includes('data-uq-horizon="'));
c("v43 signals",idx.includes("printer-live-v43")&&idx.includes("queue-groups.js?v=43")&&idx.includes("queue-tab.js?v=43")&&idx.includes("ready.js?v=43")&&idx.includes("project-log.js?v=43"));
const mixed=[{key:"a",target:"any",project:"Branch Hanger",catalogId:1,sources:["Worked file"],minutes:116},
{key:"b",target:"p1p",sources:["Review Want"],minutes:60},{key:"c",target:"u1",sources:["Queued"],minutes:300},
{key:"d",target:"any",sources:["Review Want"]},{key:"e",target:"any",sources:["Worked file"],minutes:400},
{key:"f",target:"any",sources:["Review Want"],minutes:30},{key:"g",target:"any",sources:["Review Want"],minutes:200}];
let bp=G.splitBuckets(mixed.filter(x=>x.target!=="u1"),{},"p1p");
c("Branch Hanger 116m worked = Short-term, not Project",bp.short.map(x=>x.key).join()==="a,b,f");
c("long worked + long want = Long-term",bp.long.map(x=>x.key).join()==="e,g");
c("unknown time = Project/? bucket",bp.project.map(x=>x.key).join()==="d");
c("project tag kept on short worked file",G.isProjectItem(mixed[0])===true);
bp=G.splitBuckets(mixed,{"p1p:a":"project","p1p:g":"short"},"p1p");
c("stale manual moves ignored everywhere",bp.short.some(x=>x.key==="a")&&bp.long.some(x=>x.key==="g"));
c("bucketOf auto",G.bucketOf(mixed,{},"u1","a")==="short"&&G.bucketOf(mixed,{},"u1","d")==="project");
const pos=G.jointPositions(mixed,{});
c("joint # all in one",pos.a.joint===1&&pos.g.joint===7);
c("Any gets P1P and U1 #",pos.a.p1p===1&&pos.a.u1===1&&pos.d.p1p===3&&pos.d.u1===3);
c("printer-only item has no other-printer #",pos.b.p1p===2&&pos.b.u1===0&&pos.c.u1===2&&pos.c.p1p===0);
c("joint buckets per printer",pos.a.bucket.p1p==="short"&&pos.a.bucket.u1==="short"&&pos.g.bucket.u1==="long"&&pos.d.bucket.p1p==="project");
c("short-term ranks per printer",pos.a.short.p1p===1&&pos.a.short.u1===1&&pos.b.short.p1p===2&&pos.f.short.u1===2&&!pos.g.short.u1);
// top/bottom of short-term queue
const q=[{key:"L",target:"any",minutes:300},{key:"A",target:"p1p",minutes:60},{key:"B",target:"u1",minutes:60},
{key:"X",target:"any",minutes:116},{key:"Y",target:"any",minutes:30}];
let mv=G.moveToShortEdge(q,"X","top");
c("ANY top = before every other short print",mv.map(x=>x.key).join()==="L,X,A,B,Y");
let mp=G.jointPositions(mv,{});
c("ANY top = short-term #1 on BOTH printers",mp.X.short.p1p===1&&mp.X.short.u1===1&&mp.X.joint===2);
mv=G.moveToShortEdge(q,"X","bottom");
c("ANY bottom = after every other short print",mv.map(x=>x.key).join()==="L,A,B,Y,X");
mp=G.jointPositions(mv,{});
c("ANY bottom = last short on BOTH printers",mp.X.short.p1p===3&&mp.X.short.u1===3);
const q2=[{key:"U",target:"u1",minutes:60},{key:"A",target:"any",minutes:60},{key:"P",target:"p1p",minutes:116},{key:"Z",target:"p1p",minutes:30}];
mv=G.moveToShortEdge(q2,"P","top");
c("assigned P1P top ignores U1-only short",mv.map(x=>x.key).join()==="U,P,A,Z"&&G.jointPositions(mv,{}).P.short.p1p===1);
mv=G.moveToShortEdge(q2,"P","bottom");
c("assigned P1P bottom = last P1P short",mv.map(x=>x.key).join()==="U,A,Z,P"&&G.jointPositions(mv,{}).P.short.p1p===3);
c("non-short / unknown / missing move = unchanged",G.moveToShortEdge(q,"L","top").map(x=>x.key).join()==="L,A,B,X,Y"&&G.moveToShortEdge(q,"nope","top").length===5&&G.moveToShortEdge([{key:"s",target:"any",minutes:10}],"s","bottom")[0].key==="s");
c("top/bottom UI wired + persisted order",qt.includes("Set to top of short-term queue")&&qt.includes("Set to bottom of short-term queue")&&qt.includes("data-uq-short-edge")&&qt.includes("moveToShortEdge(elist, ek, ev)")&&qt.includes("saveOrder(moved)")&&qt.includes("BOTH the P1P and U1 short-term queues"));
c("duration chips wired",qt.includes("uq-tag")&&qt.includes("tagLabel(it)"));
c("joint/project UI wired",qt.includes("Joint queue")&&qt.includes("Project queue")&&qt.includes("jointPositions")&&qt.includes("uq-views"));
c("empty joint safe",Object.keys(G.jointPositions([],{})).length===0&&G.splitBuckets([],{},"p1p").project.length===0);
const sec=G.splitSections(mixed);
c("v42 project queue = all project plates any duration",sec.project.map(x=>x.key).join()==="a,e");
c("v42 regular queue = non-project short/long/unknown",sec.short.map(x=>x.key).join()==="b,f"&&sec.long.map(x=>x.key).join()==="c,g"&&sec.unknown.map(x=>x.key).join()==="d");
c("v42 project groups preserve queue order",JSON.stringify(G.projectGroups([{project:"B",key:"1"},{project:"A",key:"2"},{project:"B",key:"3"}]).map(g=>g.project+":"+g.items.map(x=>x.key).join("")))==='["B:13","A:2"]');
c("v42 sumStats",G.sumStats([{minutes:60,grams:10.5},{minutes:30,grams:2}]).minutes===90&&Math.abs(G.sumStats([{grams:10.5},{grams:2}]).grams-12.5)<1e-9);
c("v42 project print-plan UI wired",qt.includes("STILL TO PRINT")&&qt.includes("PRINTED")&&qt.includes("uq-proj-bar")&&qt.includes("plates printed")&&qt.includes("uq-next")&&qt.includes("NEXT")&&qt.includes("uq-stats"));
c("v42 snapshot cards + shorter/longer pills",qt.includes("Plate snapshot")&&qt.includes("uq-card")&&qt.includes('"shorter"')&&qt.includes('"longer"')&&qt.includes("TO PRINT")&&qt.includes("DONE"));
c("v42 plate enrichment real data only",qt.includes("allPlates()")&&qt.includes("plate.thumb_url")&&!qt.toLowerCase().includes("pokemon"));
const css=fs.readFileSync(__dirname+"/styles.css","utf8");
c("v42 tight card CSS 320/390/1280",css.includes(".uq-card{display:grid;grid-template-columns:92px")&&css.includes("@media(max-width:360px)")&&css.includes("72px")&&css.includes("@media(min-width:900px)"));

if(f)process.exit(1);console.log("All queue-groups tests passed");
