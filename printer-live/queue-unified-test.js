const U=require("./queue-tab.js");let f=0;function c(n,x){console.log((x?"PASS ":"FAIL ")+n);if(!x)f++}
const rows=[{id:1,title:"Branch holder",file_name:"branch.3mf",project:"Branch",status:"ready",printer:"any",created_at:"2026-12-19T10:00:00Z",est_minutes:60,filament_g:20},
{id:2,title:"Schemer hanger",file_name:"schemer.3mf",project:"Schemer",status:"ready",printer:"p1p",created_at:"2026-12-19T12:00:00Z"},
{id:3,title:"Printing thing",status:"printing",created_at:"2026-12-19T09:00:00Z"}];
const list=U.buildUnified({today:"2026-12-19",meta:{order:["file:https://instagram.com/reel/abc","catalog:1"]},
 onlineJobs:[{id:"j1",seq:2,status:"queued",target_printer:"u1",catalog_id:1,title:"Branch holder",job_key:"catalog:1",queued_at:"2026-12-19T11:00:00Z"},
 {id:"j2",seq:1,status:"printing",target_printer:"p1p",claimed_by:"p1p",catalog_id:3,job_key:"catalog:3"}],
 localQueue:{any:[{id:1,note:""}]},
 reviewState:{rank:["r1"],decisions:{r1:{status:"want",at:"2026-12-18T10:00:00Z",note:"cool"}}},
 reviewItems:[{id:"r1",title:"Reel idea",url:"https://instagram.com/reel/abc"}],
 rows});
c("one queue dedupes catalog/local/ready",list.filter(x=>x.key==="catalog:1").length===1);
c("want + worked in same queue",list.length===3&&list.some(x=>x.sources.includes("Review Want"))&&list.some(x=>x.title==="Schemer hanger"));
c("printing removed",!list.some(x=>x.key==="catalog:3"));
c("online target wins",list.find(x=>x.key==="catalog:1").target==="u1");
c("meta order first",list[0].sources.includes("Review Want"));
c("Any in both printer views",U.forPrinter(list,"p1p").some(x=>x.sources.includes("Review Want"))&&U.forPrinter(list,"u1").some(x=>x.sources.includes("Review Want")));
c("assigned only its view",!U.forPrinter(list,"p1p").some(x=>x.key==="catalog:1"));
const done=U.buildUnified({today:"2026-12-19",meta:{doneToday:{"catalog:2":"2026-12-19"}},rows,onlineJobs:[],localQueue:{},reviewState:{},reviewItems:[]});
c("printed today removed",!done.some(x=>x.key==="catalog:2"));
const fs=require("fs"),qt=fs.readFileSync(__dirname+"/queue-tab.js","utf8"),rv=fs.readFileSync(__dirname+"/review.js","utf8"),idx=fs.readFileSync(__dirname+"/index.html","utf8");
c("bottom split previews",qt.includes("uq-split")&&qt.includes('data-q-preview'));
c("tap detail what/when",qt.includes("Worked / wanted")&&qt.includes("data-uq-row"));
c("hold-drag assign",qt.includes("data-q-preview")&&qt.includes("assign(it, prev"));
c("want queues any",rv.includes('queue(x, "any")'));
c("v38 signals",idx.includes("printer-live-v38")&&idx.includes("queue-tab.js?v=38"));
if(f)process.exit(1);console.log("All unified queue tests passed");
