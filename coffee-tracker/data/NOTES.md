# Coffee tracker snapshot notes

## Store
Intended store: Acme Markets, 29 Snyder Ave, Philadelphia, PA 19148 (store id 2771). Confirmed via Acme store resolver (`/abs/pub/xapi/storeresolver/v2/all?zipcode=19148&banner=acmemarkets`) and https://local.acmemarkets.com/pa/philadelphia/29-snyder-ave.html. Hours 7:00 AM–10:00 PM daily. Phone (215) 271-5603. DriveUp & Go and grocery delivery available.

## Prices
Fetched Monday, Nov 30, 2026, 8:47–8:48 AM Eastern (America/New_York) from official acmemarkets.com product detail pages.

Each PDP embeds catalog JSON with storeId 2977 (Acme, 6800 New Falls Rd, Levittown, PA 19057), not 2771. Query parameters `?loc=2771` and `?storeid=2771` did not change the embedded store or price.

Store-scoped product search (`/abs/pub/xapi/search/products`) and aisle product APIs timed out (0 bytes). Category aisle HTML for store 2771 was blocked by Imperva. Instacart was not used; the store record flagged instacart=false, and Acme runs its own delivery/pickup.

## Weekly ad cross-check (19148)
Flipp Acme Markets flyers for postal code 19148:
- Weekly Ad (8232659), Nov 27–Dec 3, 2026: no cold-brew-specific line (Maxwell House bagged coffee only).
- Big Book of Savings (8227537), Nov 6–Dec 3, 2026: “Starbucks Coffee or Cold Brew” $11.99 ea. This matches the PDP sale on Starbucks Cold Brew Signature Black Concentrate 32 fl oz ($13.99 → $11.99, promo end Dec 3, 2026). That is evidence some banner/ad prices apply in the 19148 zone, but other PDP prices were not independently confirmed at Snyder Ave.

## Coverage
12 ready-to-drink bottles/cans and concentrates found via public product pages. The Iced & Nitro Coffee / Cold Brew Coffee shelves may have more items (Califia, High Brew, other SToK/Chameleon flavors were not found as PDPs this run). Chameleon 10 oz and Bizzy 48 oz had no inventory flag in the catalog payload.

## CSV
`prices.csv` is append-only for a daily routine. Columns: date, store, product_id, brand, name, size_oz, reg_price, sale_price, per_oz.
`per_oz` is packaged price ÷ size (current/sale price when on sale). Concentrates also have a prepared yield in snapshot.json.
