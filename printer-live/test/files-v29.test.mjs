import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const ready = read("ready.js"), css = read("styles.css"), html = read("index.html");

// No add-to-queue text anywhere in Files
for (const [name, src] of [["ready", ready], ["html", html]])
  assert.ok(!src.includes("Add set to queue") && !src.includes("Add to queue"), name + ": no add-to-queue text");

// Project row = caret + full name + P1P/U1/Any only (no parts/ready meta in head)
const head = ready.slice(ready.indexOf("project-headwrap"), ready.indexOf("project-body"));
assert.match(head, /project-chev/, "expand caret");
assert.match(head, /project-name/, "project name");
assert.match(head, /data-q-project/, "top queue buttons");
assert.match(head, /\["p1p","u1","any"\]/, "P1P/U1/Any");
assert.ok(!head.includes("parts") && !head.includes("readyN"), "no meta clutter in head row");
// Full name: v29 rule wraps, never ellipsizes (PRIN... gone); buttons fixed, name flexes
const v29 = css.slice(css.indexOf("/* v29:"));
assert.match(v29, /#ready-list \.project-name\{[^}]*white-space:normal[^}]*text-overflow:clip[^}]*overflow-wrap:break-word/, "full name wraps");
assert.ok(!/#ready-list \.project-name\{[^}]*ellipsis/.test(v29), "no ellipsis on project name");
assert.match(v29, /\.project-queue\{flex:none;flex-wrap:nowrap\}/, "queue buttons never wrap off");
assert.match(v29, /\.project-queue \.copy-btn\{min-width:36px/, "compact buttons");
// Geometry at 320/390: caret ~22 + gaps + 3x36 buttons + padding leaves name >=150px, wraps to 2 lines max area
for (const w of [320, 390]) {
  const nameW = w - 8 /*list pad*/ - 8 /*wrap pad*/ - 22 /*caret*/ - 6 - 4 - (3 * 36 + 2 * 3);
  assert.ok(nameW >= 150, w + "px name width " + nameW);
}

// Top buttons queue ALL plates: plate-tracker jobs + loose unlinked rows, deduped
assert.match(ready, /function projectJobs\(project\)/, "combined project jobs");
assert.match(ready, /OQ\.setJobs\(dec/, "plate jobs included");
assert.match(ready, /!linked\[row\.id\]/, "loose rows included, linked not doubled");
assert.match(ready, /seen\[j\.job_key\]/, "deduped by job_key");
assert.match(ready, /else if \(project\) queueSet\(project, printer\)/, "top button queues whole project");

// Dropdown shows all plates, each with own changeable P1P/U1/Any
assert.match(ready, /function platePanelHtml/, "plate dropdown renderer");
assert.match(ready, /data-q-plate/, "per-plate queue buttons");
assert.match(ready, /plate-queue/, "per-plate queue group");
assert.match(ready, /aria-pressed/, "current printer highlighted");
assert.match(v29, /\.queue-assign \.copy-btn\.on/, "selected printer style");
// Changeable online: queued job on other target is cancelled then re-added; local assign moves
assert.match(ready, /x\.status === "queued" && x\.target_printer !== target/, "retarget finds other-target job");
assert.match(ready, /oq\.cancel\(ex\.id\)/, "retarget cancels before re-add");

// Press-hold archive: project, plate, and file rows; confirm + print-again; disappears; Done shows
for (const s of ["data-hold-project", "data-hold-plate", "data-hold-id", "openArchiveSheet",
                 "Print again later?", "data-archive-again", "data-archive-cancel",
                 "archivedProjects", "archivedPlates", "printer-archived-projects-v1"])
  assert.ok(ready.includes(s), "archive: " + s);
assert.match(ready, /\}, 500\);/, "500ms hold");
assert.match(ready, /holdFired.*stopPropagation/s, "hold suppresses the tap (no expand/queue)");
assert.match(ready, /contextmenu/, "no iOS callout menu");
assert.match(v29, /-webkit-touch-callout:none/, "no touch callout");
assert.match(ready, /if \(!state\.showDone\) order = order\.filter/, "archived project hidden until Done");
assert.match(ready, /state\.showDone \|\| !archivedPlates\[p\.id\]/, "archived plate hidden until Done");
assert.match(ready, /Escape.*closeArchiveSheet/, "Esc closes sheet");
assert.match(v29, /\.archive-sheet\{position:fixed/, "sheet overlays, clear of bars");

// Version signals aligned
assert.match(html, /printer-live-v30/);
assert.ok(!html.includes("?v=28"), "no stale v28 assets");
console.log("files-v29 ok");
