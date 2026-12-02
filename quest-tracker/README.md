# Quest Bar Prices (`quest-tracker/`)

Amazon prices for Quest bar 12-packs, against a **$2.00/bar** target.
Live: https://mathoose.github.io/cursor-apps/quest-tracker/

The page is static. On load it fetches `data/prices.csv` and `data/catalog.json`, so a
daily job updates prices by committing **only** files in `data/`. No app code changes,
no version bump needed for data-only commits.

Favorites (stars) are stored on the phone in `localStorage` key `quest-tracker-v1`
as `{ "favorites": { "<ASIN>": true } }`.

## `data/prices.csv` (append-only history)

One row per in-stock 12-pack per day. Header:

```
date,asin,flavor,price,per_bar,line,pack_count,seller,sns5,sns15,url
```

| column | meaning |
|---|---|
| `date` | `YYYY-MM-DD` (America/New_York) the price was read |
| `asin` | Amazon ASIN. This is the key for favorites and history |
| `flavor` | display name, e.g. `Blueberry Muffin` |
| `price` | pack price in USD, e.g. `21.37` |
| `per_bar` | `price / pack_count` (the page recomputes it when blank) |
| `line` | `Protein Bar`, `Hero`, `Overload`, `Stacks` (table groups by this) |
| `pack_count` | bars per pack (12) |
| `seller` | e.g. `Amazon.com` |
| `sns5`, `sns15` | Subscribe & Save pack price at 5% / 15%, blank if not offered |
| `url` | product link |

Rules for the daily job: append that day's rows with the new date; never rewrite past rows.
Leave out packs that are unavailable. The newest date in the file is "today": only ASINs
that have a row on the newest date show in the table.

## `data/catalog.json` (current metadata, overwrite freely)

Array of objects, one per ASIN, with camelcamelcamel reference prices:
`line, flavor, asin, price, per_bar, sns5, sns15, seller, avail, low, low_date, high, high_date, avg, low_note, high_note, url, pack_count`,
and `image` (official Amazon main-image URL, typically `https://m.media-amazon.com/images/P/<ASIN>.01._SCLZZZZZZZ_.jpg`).
`low`/`high`/`avg` are pack prices. When `low_note` (or `high_note`) is non-null the
camel low (high) is a known data error and the page hides it.

A 160×160 JPEG at `data/img/<asin>.jpg` is preferred for the thumbnail; the official
`image` URL is the fallback. When the daily job adds a pack, fill `image` from the
Amazon PDP main image (or that m.media-amazon.com URL) and save a small JPEG to
`data/img/<asin>.jpg` if that file is missing. Leave `image` blank if the official
photo cannot be read.

## How the page uses the data

- Colors per bar (rounded to cents): green ≤ $2.00, amber $2.01–$2.25, red above.
- "Low seen" = lowest `per_bar` for that ASIN across every row in `prices.csv`.
- Banner on open: a starred pack that is ≤ $2.00/bar today, or (with 2+ days of rows
  for it) at or below its previous lowest seen per-bar price.
- Chart: per-bar price for every date in the CSV, S&S 15% per bar, the $2 target,
  and camel low/avg per bar as flat reference lines.
