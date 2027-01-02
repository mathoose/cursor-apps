const fs=require("fs"),path=require("path");const h=fs.readFileSync(path.join(__dirname,"index.html"),"utf8");let f=0;function c(n,x){console.log((x?"PASS ":"FAIL ")+n);if(!x)f++}
c("v21",h.includes("v21 · Jan 1, 2027")&&h.includes("habits-2-v21")&&h.includes("apps-backup.js?v=21"));
c("rail stops",[1,2,3,4,5,6].every(n=>h.includes('class="rail-num">'+n+"</span>")));
c("goals panel+editor",h.includes('id="panelGoals"')&&h.includes('id="goalEditSheet"')&&h.includes('id="goalSaveBtn"'));
c("goals examples empty state",h.includes("+ 7 day streak")&&h.includes("+ Steps 30,000/day in 2027"));
c("year arrows",h.includes('data-yg-year-nav="-1"')&&h.includes("bentoExpandYear"));
c("wrapper storage",h.includes('const STORAGE_KEY = "habits-2-v1";')&&h.includes("storedJsonFor"));
c("no HJ key writes",!/(localStorage|sessionStorage)\.(setItem|removeItem)\(\s*"habit-/.test(h));
c("boot fallback",h.includes('id="bootFallback"'));
c("no bottom tabbar",!h.includes('class="tabbar"'));
if(f)process.exit(1);
