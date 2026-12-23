const fs=require("fs"),path=require("path");const h=fs.readFileSync(path.join(__dirname,"index.html"),"utf8");let f=0;function c(n,x){console.log((x?"PASS ":"FAIL ")+n);if(!x)f++}
c("Compare tab",/Compare\s*<\/button>/.test(h));c("no Build tab label",!h.includes("＋ Build\n"));
["scatter","bars","stackbars","stackarea","lines"].forEach(m=>c("mode "+m,h.includes('"'+m+'"')));
c("per-habit scale",h.includes("data-cmp-scale"));c("all raw/pct",h.includes("All raw")&&h.includes("All %"));
c("scatter axes+swap",h.includes("Swap X/Y")&&h.includes("days both logged"));
c("picker+clear+persist",h.includes("data-cmp-pick")&&h.includes("habit-compare-v1"));
c("v171",h.includes("v171"));
if(f)process.exit(1);console.log("All smoke tests passed");
