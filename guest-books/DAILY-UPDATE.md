# Guest Books — daily tracker logic (grokbot / any agent)

Mattheus only listens to audiobooks on **Libby, Hoopla, or Spotify**.
A book belongs in the main list only if its **audiobook** is verified on at
least one of those three. Everything else stays out of the main list (the app
shows it in the collapsed "Audiobook not available" section; do not delete the record).

## Before adding a book (daily update)

Verify first, add second. For each candidate, check all three and record only
what you actually verified — never guess an ID or URL:

1. **Libby** — audiobook in the Free Library of Philadelphia OverDrive catalog.
   Detail-fetch the candidate id and confirm `type.id` is `audiobook`
   (formats include `audiobook-overdrive`), title+author match, and
   `isOwned=true` at freelibrary — an edition other libraries own but FLP
   does not (recommendable only) does not count. Record `libby.audiobook`
   = OverDrive media id (numeric string). Ebook-only does not count: record
   it as `libby.ebook` only, no bubble. (Example, Dec 13 2026: *The
   Blueprint* audiobook 13334477 exists in OverDrive but FLP does not own
   it, so no Libby bubble; its Hoopla id 19913250 re-verified
   kind=AUDIOBOOK.)
2. **Hoopla** — audiobook title id. Confirm the title lookup kind is
   AUDIOBOOK (not EBOOK, not a summary/companion edition). Record
   `hoopla.audiobook` = numeric title
   id; the app links `https://www.hoopladigital.com/title/<id>`, a universal
   link that opens the Hoopla app. Never link `/search?...` (not a universal
   link — it opens the browser) and never `hoopla://` (invalid scheme).
   Ebook-only (`hoopla.ebook`) does not count as listenable.
3. **Spotify** — audiobook album/show; confirm the page is the actual
   audiobook by that author. Record
   `spotify: { "url": "https://open.spotify.com/album/<id>" }` copied verbatim
   from Spotify. A podcast about the book, a summary, or a same-title music
   album does not count.

If none of the three verifies, **do not add it to the main list**. Either skip
it, or add the record with no `libby.audiobook` / `hoopla.audiobook` /
`spotify.url` so the app files it under Audiobook Audiobook not available until a service picks
it up. Re-check Audiobook not available titles on later runs; when one verifies, fill
in the field and it moves into the main list automatically.

## Bubbles

The app draws a service bubble only when that service is verified for the
book: Libby chip (green borrow now / red waitlist, live OverDrive check),
Hoopla chip (opens `/title/<id>` in the app), Spotify chip (verified link).
No bubble = not verified on that service. Never add a search bubble.

## My library (my-shelf.json)

Daily loan/hold updates keep the existing shape: `checked`, `accounts[]`
(source + account), `entries[]` (source, account, status loan/waiting/
suspended, format, title, author, libbyId/hooplaId, due/percent or
position/waitLabel). Match entries to catalog books by audiobook id.

## Weekly guest refresh (script)

Every week, from the repo root:

    python3 guest-books/scripts/refresh_guests.py --days 10 --include-author-matches          # dry run
    python3 guest-books/scripts/refresh_guests.py --days 10 --include-author-matches --apply  # write books.json

It reads the Democracy Now RSS and the Majority Report feed + episode pages,
finds guests with books, verifies the audiobook on Libby (FLP, owned) and Hoopla
(kind AUDIOBOOK) per the rules above, and adds only new books (existing ids,
titles and Libby/Hoopla ids are never duplicated). Books with no verified
audiobook are still added; they show in the Latest view tagged "Not available".
Majority Report guests whose book is not named on the episode page are added
only with --include-author-matches and carry a libbyNote saying so. Then open
a PR (books.json "updated", versions.json bump, smoke-test.js counts).
