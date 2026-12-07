# Grocery Prices (`coffee-tracker/`, formerly Cold Brew Deals)

Grocery prices at Acme Markets, 29 Snyder Ave, Philadelphia, PA 19148 (store 2771): cold brew coffee
plus, since 2026-12-07, the Chobani 20g Protein Greek yogurt cups (navy 6.7 oz cups and their 4-packs).
The folder and URL stay `coffee-tracker/` so existing bookmarks keep working.
Live: https://mathoose.github.io/cursor-apps/coffee-tracker/

The page is static. On load it fetches `data/prices.csv` and `data/snapshot.json`, so a
daily job updates prices by committing **only** files in `data/`.

Favorites are stored on the phone in `localStorage` key `coffee-tracker-v1`
as `{ "favorites": { "<product_id>": true } }`.

## `data/prices.csv` (append-only history)

```
date,store,product_id,brand,name,size_oz,reg_price,sale_price,per_oz
```

| column | meaning |
|---|---|
| `date` | `YYYY-MM-DD` (America/New_York) |
| `store` | store label (quoted, it has commas) |
| `product_id` | Acme product id. Key for favorites and history |
| `brand`, `name` | display text |
| `size_oz` | package size in fl oz |
| `reg_price` | regular price |
| `sale_price` | sale price, blank when not on sale |
| `per_oz` | (sale price if any, else regular) / `size_oz`; recomputed when blank |

Append that day's rows with the new date; never rewrite past rows. Only products with a
row on the newest date show in the table.

## `data/snapshot.json` (current metadata, overwrite daily)

`as_of`, `intended_store`, `catalog_store_on_pdp`, `source`, `weekly_ad`, and
`products[]` with `product_id, brand, name, size_oz, reg_price, sale_price, url, typ`
(`rtd` or `concentrate`), `prepared_oz` (yield once mixed), `promo_end` (`YYYY-MM-DD` or
null), `shelf`, `image` (official Acme/Albertsons product photo URL), `category` (`Cold Brew` or `Yogurt`;
missing = `Cold Brew`), and `pack_count` (cups in a multipack; the page shows a per-cup price when > 1).
`typ` is `rtd`, `concentrate`, `cup`, or `multipack`. The page uses
`url`, `typ`, `prepared_oz`, `promo_end` (the sale badge's end date), and `image`
from here, keyed by `product_id`.

The table only lists products present in `snapshot.json`, even if `prices.csv` still
has historical rows for dropped SKUs. A 160×160 JPEG at `data/img/<product_id>.jpg`
is preferred for the thumbnail; the official `image` URL is the fallback.

When the daily job adds a product, fill `image` from the PDP `imageUrl` (or `og:image`)
and save a small JPEG to `data/img/<product_id>.jpg` if that file is missing. Leave
`image` blank if the official photo cannot be read.

`data/NOTES.md` explains how the snapshot was collected and its limits.

## How the page uses the data

- Sale badge when today's `sale_price` is below `reg_price`, with `promo_end` if known.
- "Low /oz" = lowest `per_oz` for that product across all rows.
- Banner on open: a starred coffee that is on sale today, or, once the CSV has 2+ dates,
  at or below its previous lowest per-oz price.
- Chart: per-oz price and regular per-oz for every date in the CSV.
- The table groups rows under category headers (Cold Brew, Yogurt) and has a category dropdown filter.
