# Cold Brew Deals (`coffee-tracker/`)

Cold brew prices at Acme Markets, 29 Snyder Ave, Philadelphia, PA 19148 (store 2771).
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
null), `shelf`. The page uses `url`, `typ`, `prepared_oz` and `promo_end`
(the sale badge's end date) from here, keyed by `product_id`.

`data/NOTES.md` explains how the snapshot was collected and its limits.

## How the page uses the data

- Sale badge when today's `sale_price` is below `reg_price`, with `promo_end` if known.
- "Low /oz" = lowest `per_oz` for that product across all rows.
- Banner on open: a starred coffee that is on sale today, or, once the CSV has 2+ dates,
  at or below its previous lowest per-oz price.
- Chart: per-oz price and regular per-oz for every date in the CSV.
