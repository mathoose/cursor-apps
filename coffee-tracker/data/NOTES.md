# Coffee tracker snapshot notes

## Store
Intended store: Acme Markets, 29 Snyder Ave, Philadelphia, PA 19148 (store id 2771). Confirmed via Acme store resolver (storeresolver v2 all, zipcode 19148, banner acmemarkets) and https://local.acmemarkets.com/pa/philadelphia/29-snyder-ave.html. Hours 7:00 AM–10:00 PM daily. Phone (215) 271-5603. DriveUp & Go and grocery delivery available.

## Prices
The original 12 SKUs were fetched Tuesday, Dec 1, 2026, 8:29 AM Eastern (America/New_York) from official acmemarkets.com product detail pages (daily routine).

An expanded set of SToK flavors, additional cold brew, and nearby iced-coffee bottles was fetched the same day at about 6:34–6:36 PM Eastern from official acmemarkets.com PDPs. Those new SKUs were appended as 2026-12-01 rows (no duplicates of the morning 12).

Each PDP embeds catalog JSON with storeId 2977 (Acme, 6800 New Falls Rd, Levittown, PA 19057), not 2771. Query parameters loc=2771 and storeid=2771 did not change the embedded store or price.

Store-scoped product search (abs/pub/xapi/search/products) and aisle product APIs timed out (0 bytes). Category aisle and search HTML did not embed product IDs (client-rendered). Product IDs for the expansion were found via public Albertsons-family PDP URLs (Safeway, Jewel-Osco, Vons, Albertsons share the same 9-digit product IDs), then confirmed by fetching the matching acmemarkets.com `/shop/pd/.../<id>` pages and reading the embedded catalog JSON (`price`, `basePrice`, `promoEndDate`, `inventoryAvailable`, `shelfName`). Instacart was not used; the store record flagged instacart=false, and Acme runs its own delivery/pickup.

## Weekly ad cross-check (19148)
Flipp Acme Markets flyers for postal code 19148:
- Weekly Ad (8232659), Nov 27–Dec 3, 2026: no cold-brew-specific line (Maxwell House bagged coffee only).
- Big Book of Savings (8227537), Nov 6–Dec 3, 2026: “Starbucks Coffee or Cold Brew” $11.99 ea. This matches the PDP sale on Starbucks Cold Brew Signature Black Concentrate 32 fl oz ($13.99 → $11.99, promo end Dec 3, 2026). That is evidence some banner/ad prices apply in the 19148 zone, but other PDP prices were not independently confirmed at Snyder Ave.

## Coverage
The catalog the daily 8:15 AM routine should re-fetch is the `products` array in `snapshot.json` (every `url` / `product_id` below). Do not stop at the original 12.

SToK 48 fl oz bottles found on acmemarkets.com (Iced & Nitro Coffee shelf unless noted):
- 960192382 Black Unsweet Cold Brew Medium Roast (Bold & Smooth) — already tracked; $7.99 at 8:29 AM
- 971210582 Decaf Unsweetened — already tracked; $7.99 at 8:29 AM
- 960192383 Not Too Sweet Cold Brew Dark Roast Black — $7.99, inventoryAvailable=1. https://www.acmemarkets.com/shop/pd/stok-not-too-sweet-cold-brew-dark-roast-black-iced-coffee-48-fl-oz/960192383
- 970012114 Black Extra Bold Unsweet Cold Brew Dark Roast — $7.99, inventoryAvailable=1. https://www.acmemarkets.com/shop/pd/stok-black-extra-bold-unsweet-cold-brew-dark-roast-iced-coffee-48-fl-oz/970012114
- 970092893 Black Unsweet Cold Brew Light Roast — $7.99, inventoryAvailable=1. https://www.acmemarkets.com/shop/pd/stok-black-unsweet-cold-brew-light-roast-iced-coffee-48-fl-oz/970092893
- 970540333 Black Unsweet Espresso Blend Cold Brew Dark Roast — $7.99, inventoryAvailable=1. https://www.acmemarkets.com/shop/pd/stok-black-unsweet-espresso-blend-cold-brew-dark-roast-iced-coffee-48-fl-oz/970540333
- 970557436 Peppermint Mocha Creamed Sweetened Cold Brew — $7.99 → $7.49, promo end 2026-12-03, inventoryAvailable=1. https://www.acmemarkets.com/shop/pd/stok-peppermint-mocha-creamed-sweetened-cold-brew-iced-coffee-48-fl-oz/970557436
- 970671470 Creamed Cappuccino Cold Brew Dark Roast — $7.99, inventoryAvailable=1. https://www.acmemarkets.com/shop/pd/stok-creamed-cappuccino-cold-brew-dark-roast-iced-coffee-48-fl-oz/970671470
- 971210580 Decaf Not Too Sweet Cold Brew — $6.99 (no inventoryAvailable flag in the payload; JSON-LD listed InStock). https://www.acmemarkets.com/shop/pd/stok-decaf-not-too-sweet-cold-brew-coffee-48-fl-oz/971210580
- 970002915 Pumpkin Creamed Sweetened Cold Brew — PDP exists but price was $0.00 and inventoryAvailable=0 on Dec 1 evening; omitted from prices.csv and snapshot products (do not invent a price). Retry later: https://www.acmemarkets.com/shop/pd/stok-pumpkin-creamed-sweetened-cold-brew-coffee-48-fl-oz/970002915

Other cold brew / nearby bottled coffee added from confirmed PDPs:
- 960324499 Starbucks Iced White Chocolate Mocha 40 fl oz — $8.99 → $7.99, promo end 2026-12-17 (PDP title typo: “Iec”). https://www.acmemarkets.com/shop/pd/starbucks-iec-white-chocolate-mocha-40-fl-oz/960324499
- 970093795 Starbucks Premium Vanilla Sweet Cream Cold Brew 40 fl oz — $8.29, inventoryAvailable=0 (price still readable). https://www.acmemarkets.com/shop/pd/starbucks-premium-vanilla-sweet-cream-cold-brew-coffee-beverage-40-fl-oz/970093795
- 960111804 Starbucks Iced Coffee Medium Roast Unsweetened 48 fl oz — $8.99 → $7.99, promo end 2026-12-17 (iced coffee, not cold brew; matches the 48 oz unsweetened bottle on the same shelf). https://www.acmemarkets.com/shop/pd/starbucks-iced-coffee-medium-roast-unsweetened-48-fl-oz/960111804
- 960286723 Starbucks Premium Dark Roast Iced Coffee 48 fl oz — $8.99 → $7.99, promo end 2026-12-17 (iced coffee). https://www.acmemarkets.com/shop/pd/starbucks-premium-coffee-dark-roast-iced-coffee-48-fl-oz/960286723
- 960548235 Starbucks Lightly Sweetened Premium Iced Coffee 48 fl oz — $8.99 → $7.99, promo end 2026-12-17 (iced coffee). https://www.acmemarkets.com/shop/pd/starbucks-lightly-sweetened-premium-iced-coffee-beverage-bottle-48-fl-oz/960548235
- 960286566 Califia Farms Pure Black Unsweetened Medium Roast Cold Brew 48 fl oz — $6.99 → $6.49, promo end 2026-12-03. https://www.acmemarkets.com/shop/pd/califia-farms-pure-black-unsweetened-medium-roast-cold-brew-coffee-48-fl-oz/960286566
- 960286567 Califia Farms Pure Black Blonde Roast Cold Brew 48 fl oz — $6.99 → $6.49, promo end 2026-12-03. https://www.acmemarkets.com/shop/pd/califia-farms-pure-black-blonde-roast-cold-brew-coffee-48-fl-oz/960286567
- 971252940 La Colombe Medium Roast Cold Brew 11 fl oz — $3.29, Cold Brew Coffee shelf. https://www.acmemarkets.com/shop/pd/la-colombe-cold-brew-medium-11fz-11-fz/971252940
- 971286761 Signature Select Vanilla Cold Brew Coffee Concentrate 32 fl oz — $8.99, Cold Brew Coffee shelf; prepared yield recorded as 64 fl oz (same 1:1 mix as the Colombian 32 oz concentrate). https://www.acmemarkets.com/shop/pd/signature-select-vanilla-cold-brew-coffee-concentrate-32-fz-32-fz/971286761
- 960517616 Signature Select Cold Brew Black Sweetened 8 fl oz — $2.29 (no inventoryAvailable flag; JSON-LD listed InStock). https://www.acmemarkets.com/shop/pd/signature-select-coffee-cold-brew-black-sweetened-8-fl-oz/960517616

PDP found but no readable price (omitted from CSV/snapshot products):
- 960231256 Chameleon Organic Lightly Sweetened Vanilla 10 fl oz — price $0.00. https://www.acmemarkets.com/shop/pd/chameleon-organic-lightly-sweetened-vanilla-flavored-cold-brew-coffee-10-fl-oz/960231256

Chameleon Espresso 10 oz and Bizzy 48 oz remain in the original 12; they have been inactive / without a reliable inventory flag in earlier payloads.

A Nov 30 attempt to add these SToK SKUs was interrupted after downloading only the Not Too Sweet PDP and was never committed, which is why the Dec 1 8:15 AM routine still saw only the original 12.

## CSV
prices.csv is append-only for a daily routine. Columns: date, store, product_id, brand, name, size_oz, reg_price, sale_price, per_oz.
per_oz is packaged price ÷ size (current/sale price when on sale). Concentrates also have a prepared yield in snapshot.json.
