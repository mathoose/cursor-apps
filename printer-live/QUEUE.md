# Online print queue — grokbot protocol

ONE queue total for both printers. Review Want, Queue P1P/U1/Any, and worked/approved files all land in this same queue; Bambu/U1 in the app are assignment views of it (Any = either). Printing/printed-today items leave the queue. One shared queue for both printers, in Supabase (same project as
`print_catalog` / `project_plates`). Mattheus queues whole plate sets
(e.g. TV stand drawer) or single plates in Printer Live → **Files to print**
→ **Add to queue → P1P / U1 / Any**. The app polls the queue; grokbot reads
and claims from the same queue. A part can be active only once, so the two
printers cannot print the same plate.

## One-time setup (Mattheus)

1. Supabase dashboard → SQL Editor.
2. Paste all of `printer-live/supabase-queue.sql` → **Run** (safe to re-run).
3. Reload Printer Live. The "NOT online" banner disappears once it can read
   the queue. **Before this runs the queue is phone-only and grokbot cannot
   see it** — the app says so on screen.

## Grokbot: starting a print

Base: `https://ezdurvqypjrnwvnrcjor.supabase.co/rest/v1/rpc/`
Headers: `apikey: <anon key>` and `Authorization: Bearer <anon key>`
(same public anon key the app ships in `ready.js`), `Content-Type: application/json`.

1. **Read** the queue: `POST queue_list` `{}` → queued + printing jobs in
   order (`seq`). Respect `target_printer`: `p1p`, `u1`, or `any`.
2. **Claim BEFORE starting the printer.** Either the specific job:
   `POST queue_claim` `{"p_id":"<job id>","p_printer":"p1p"}` — or the oldest
   job for that printer: `POST queue_claim_next` `{"p_printer":"u1"}`.
3. **Only start the print if the reply is `{"status":"claimed", ...}`.**
   `conflict` means the other printer (or Mattheus) already claimed it —
   the reply names `claimed_by`. Do not start it; pick the next job.
   `empty` means nothing is queued for that printer.
4. The claim sets `status='printing'`, `claimed_by`, `started_at` in one
   atomic update, so a race between P1P and U1 has exactly one winner.
5. **When it finishes:** `POST queue_finish`
   `{"p_id":"<job id>","p_printer":"p1p","p_result":"printed"}` — this also
   marks the linked `project_plates` row printed. On failure use
   `"p_result":"failed"`; that releases the part so it can be queued again.
   Only the claiming printer can finish its job.
6. If a print is abandoned before starting, finish it as `failed` (or
   `queue_cancel` while still `queued`) so the part is not stuck claimed.

P1P loaded color (Queue tab): run `printer-live/supabase-loaded-color.sql` once.
The page calls `loaded_colors_list` and `loaded_color_set` with the same anon key.
U1 colors are read from `printer_latest` (tool names such as `T0white` in the file
or status the Mac hub already reports, or a `loaded_colors` array). Do not set U1 here.

Other RPCs: `queue_add {"p_jobs":[...],"p_target":"any"}` (already-active
parts are skipped), `queue_cancel {"p_id":...}` (queued only),
`queue_move {"p_id":...,"p_dir":-1}` (swap with neighbour within a target),
`queue_reorder {"p_target":"p1p","p_ids":[...]}` (exact queued order for a
target — the app's hold-drag handle; permutes `seq`, printing jobs locked,
`conflict` if the id list is not exactly that target's queued set).
Order is `seq`: `queue_claim_next` always claims the lowest-`seq` queued job
for the printer (or `any`), so reordering changes what prints next.
Re-run `supabase-queue.sql` once after updating to v26 to add `queue_reorder`
(safe to re-run; until then drag-reorder reports it was not saved online).

Job fields: `id`, `seq`, `job_key` (`plate:<id>` / `catalog:<id>`),
`plate_id`, `catalog_id`, `project`, `title`, `file_name`,
`target_printer`, `status`, `claimed_by`, `queued_at`, `started_at`,
`finished_at`.
