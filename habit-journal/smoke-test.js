const fs=require("fs"),path=require("path");const h=fs.readFileSync(path.join(__dirname,"index.html"),"utf8");let f=0;function c(n,x){console.log((x?"PASS ":"FAIL ")+n);if(!x)f++}
c("Compare tab",/Compare\s*<\/button>/.test(h));c("no Build tab label",!h.includes("＋ Build\n"));
["scatter","bars","stackbars","stackarea","lines"].forEach(m=>c("mode "+m,h.includes('"'+m+'"')));
c("per-habit scale",h.includes("data-cmp-scale"));c("all raw/pct",h.includes("All raw")&&h.includes("All %"));
c("scatter axes+swap",h.includes("Swap X/Y")&&h.includes("days both logged"));
c("picker+clear+persist",h.includes("data-cmp-pick")&&h.includes("habit-compare-v1"));
c("v172",h.includes("v172 · Dec 22, 2026"));
c("no Build graph label",!h.includes("Build graph"));
c("category fence",h.includes("cmp-fence")&&h.includes("cmp-cat"));
c("add to bento",h.includes("data-cmp-addbento")&&h.includes("Added to Bento")&&h.includes("habit-compare-bento-v1"));
c("bento card remove/open",h.includes("data-cmp-remove")&&h.includes("data-cmp-open"));
c("footer clearance",h.includes("padding-bottom:110px"));
if(f)process.exit(1);console.log("All smoke tests passed");
