# Coffee tracker snapshot notes

## Store
Intended store: Acme Markets, 29 Snyder Ave, Philadelphia, PA 19148 (store id 2771). Confirmed via Acme store resolver (storeresolver v2 all, zipcode 19148, banner acmemarkets) and https://local.acmemarkets.com/pa/philadelphia/29-snyder-ave.html. Hours 7:00 AM–10:00 PM daily. Phone (215) 271-5603. DriveUp & Go and grocery delivery available.

## SToK coverage (owner request, 2026-12-01)
On Tuesday, Dec 1, 2026, Mattheus asked to track only these two SToK products:
- 960192382 SToK Black Unsweet Cold Brew Medium Roast (Bold & Smooth) 48 fl oz. https://www.acmemarkets.com/shop/pd/stok-black-unsweet-cold-brew-medium-roast-iced-coffee-48-fl-oz/960192382
- 970012114 SToK Black Extra Bold Unsweet Cold Brew Dark Roast 48 fl oz. https://www.acmemarkets.com/shop/pd/stok-black-extra-bold-unsweet-cold-brew-dark-roast-iced-coffee-48-fl-oz/970012114

Do not auto-add other SToK flavors (Not Too Sweet, Light Roast, Espresso Blend, Peppermint Mocha, Cappuccino, Decaf Unsweetened, Decaf Not Too Sweet, Pumpkin, or new flavors) unless he asks. Historical rows for dropped SKUs stay in prices.csv but those IDs are not in snapshot.json, so the daily 8:15 AM routine should not walk them and the app should not show them.

## Prices
The original 12 SKUs were fetched Tuesday, Dec 1, 2026, 8:29 AM Eastern (America/New_York) from official acmemarkets.com product detail pages (daily routine). Extra Bold Unsweet (970012114) and the other non-SToK SKUs added later that day were fetched from official PDPs at about 6:34–6:36 PM Eastern. No 2026-12-01 rows were duplicated.

Each PDP embeds catalog JSON with storeId 2977 (Acme, 6800 New Falls Rd, Levittown, PA 19057), not 2771. Query parameters loc=2771 and storeid=2771 did not change the embedded store or price.

Store-scoped product search (abs/pub/xapi/search/products) and aisle product APIs timed out (0 bytes). Category aisle and search HTML did not embed product IDs (client-rendered). Product IDs for the expansion were found via public Albertsons-family PDP URLs (Safeway, Jewel-Osco, Vons, Albertsons share the same 9-digit product IDs), then confirmed by fetching the matching acmemarkets.com `/shop/pd/.../<id>` pages and reading the embedded catalog JSON (`price`, `basePrice`, `promoEndDate`, `inventoryAvailable`, `shelfName`). Instacart was not used; the store record flagged instacart=false, and Acme runs its own delivery/pickup.

## Weekly ad cross-check (19148)
Flipp Acme Markets flyers for postal code 19148:
- Weekly Ad (8232659), Nov 27–Dec 3, 2026: no cold-brew-specific line (Maxwell House bagged coffee only).
- Big Book of Savings (8227537), Nov 6–Dec 3, 2026: “Starbucks Coffee or Cold Brew” $11.99 ea. This matches the PDP sale on Starbucks Cold Brew Signature Black Concentrate 32 fl oz ($13.99 → $11.99, promo end Dec 3, 2026). That is evidence some banner/ad prices apply in the 19148 zone, but other PDP prices were not independently confirmed at Snyder Ave.

## Product photos
Each snapshot product has an `image` field: the official Acme/Albertsons scene image from the PDP catalog JSON (`imageUrl`, typically `https://images.albertsons-media.com/is/image/ABS/<product_id>`). A 160×160 JPEG copy lives at `data/img/<product_id>.jpg` so the app does not have to hotlink.

When the daily 8:15 AM routine adds a product, it should fill `image` from that PDP `imageUrl` (or `og:image` if `imageUrl` is missing) and, if `data/img/<product_id>.jpg` is not already present, download a small JPEG there. Do not invent image URLs. Leave `image` blank if the official photo cannot be read.

## Coverage
The catalog the daily 8:15 AM routine should re-fetch is the `products` array in `snapshot.json` (every `url` / `product_id` below). After the 2026-12-01 trim this is 22 products: the two requested SToK bottles plus every non-SToK item already on the list.

SToK (only these two):
- 960192382 Black Unsweet Cold Brew Medium Roast (Bold & Smooth) — $7.99 at 8:29 AM. https://www.acmemarkets.com/shop/pd/stok-black-unsweet-cold-brew-medium-roast-iced-coffee-48-fl-oz/960192382
- 970012114 Black Extra Bold Unsweet Cold Brew Dark Roast — $7.99 at 6:34 PM. https://www.acmemarkets.com/shop/pd/stok-black-extra-bold-unsweet-cold-brew-dark-roast-iced-coffee-48-fl-oz/970012114

Non-SToK products (unchanged):
- 971286762 Signature Select Cold Brew Colombian Coffee Concentrate 32 fl oz
- 971286761 Signature Select Vanilla Cold Brew Coffee Concentrate 32 fl oz — $8.99. https://www.acmemarkets.com/shop/pd/signature-select-vanilla-cold-brew-coffee-concentrate-32-fz-32-fz/971286761
- 960517616 Signature Select Cold Brew Black Sweetened 8 fl oz — $2.29. https://www.acmemarkets.com/shop/pd/signature-select-coffee-cold-brew-black-sweetened-8-fl-oz/960517616
- 971378554 La Colombe Medium Roast Cold Brew 48 fl oz
- 971378556 La Colombe Espresso Roast Cold Brew 48 fl oz
- 971252940 La Colombe Medium Roast Cold Brew 11 fl oz — $3.29. https://www.acmemarkets.com/shop/pd/la-colombe-cold-brew-medium-11fz-11-fz/971252940
- 970570968 Dunkin' Cold Brew Concentrated Coffee 31 fl oz
- 960551137 Starbucks Cold Brew Signature Black Concentrate 32 fl oz
- 970024529 Starbucks Premium Unsweet Cold Brew Black 40 fl oz
- 970093795 Starbucks Premium Vanilla Sweet Cream Cold Brew 40 fl oz — $8.29, inventoryAvailable=0 (price still readable). https://www.acmemarkets.com/shop/pd/starbucks-premium-vanilla-sweet-cream-cold-brew-coffee-beverage-40-fl-oz/970093795
- 960324499 Starbucks Iced White Chocolate Mocha 40 fl oz — $8.99 → $7.99, promo end 2026-12-17. https://www.acmemarkets.com/shop/pd/starbucks-iec-white-chocolate-mocha-40-fl-oz/960324499
- 960111804 Starbucks Iced Coffee Medium Roast Unsweetened 48 fl oz — $8.99 → $7.99, promo end 2026-12-17 (iced coffee, not cold brew). https://www.acmemarkets.com/shop/pd/starbucks-iced-coffee-medium-roast-unsweetened-48-fl-oz/960111804
- 960286723 Starbucks Premium Dark Roast Iced Coffee 48 fl oz — $8.99 → $7.99, promo end 2026-12-17 (iced coffee). https://www.acmemarkets.com/shop/pd/starbucks-premium-coffee-dark-roast-iced-coffee-48-fl-oz/960286723
- 960548235 Starbucks Lightly Sweetened Premium Iced Coffee 48 fl oz — $8.99 → $7.99, promo end 2026-12-17 (iced coffee). https://www.acmemarkets.com/shop/pd/starbucks-lightly-sweetened-premium-iced-coffee-beverage-bottle-48-fl-oz/960548235
- 960286566 Califia Farms Pure Black Unsweetened Medium Roast Cold Brew 48 fl oz — $6.99 → $6.49, promo end 2026-12-03. https://www.acmemarkets.com/shop/pd/califia-farms-pure-black-unsweetened-medium-roast-cold-brew-coffee-48-fl-oz/960286566
- 960286567 Califia Farms Pure Black Blonde Roast Cold Brew 48 fl oz — $6.99 → $6.49, promo end 2026-12-03. https://www.acmemarkets.com/shop/pd/califia-farms-pure-black-blonde-roast-cold-brew-coffee-48-fl-oz/960286567
- 970951216 Bizzy Organic Espresso Cold Brew 48 fl oz
- 971194272 We Are Happy Cold Brew 11 fl oz
- 960147471 Chameleon Organic Cold Brew Espresso 10 fl oz
- 960324366 RISE Nitro Cold Brew Original Black 7 fl oz can

PDP found but no readable price (omitted from CSV/snapshot products; not a SToK retry):
- 960231256 Chameleon Organic Lightly Sweetened Vanilla 10 fl oz — price $0.00. https://www.acmemarkets.com/shop/pd/chameleon-organic-lightly-sweetened-vanilla-flavored-cold-brew-coffee-10-fl-oz/960231256

Chameleon Espresso 10 oz and Bizzy 48 oz remain in the catalog; they have been inactive / without a reliable inventory flag in earlier payloads.

## CSV
prices.csv is append-only for a daily routine. Columns: date, store, product_id, brand, name, size_oz, reg_price, sale_price, per_oz.
per_oz is packaged price ÷ size (current/sale price when on sale). Concentrates also have a prepared yield in snapshot.json.
Leave historical rows in place, including SToK flavors that are no longer in snapshot.json.

## Grocery Prices + Chobani 20g Protein cups (owner request, 2026-12-07)
On Monday, Dec 7, 2026, Mattheus asked: "add chobani 20 gram navy cup prices to the coffee prices app and have it say grocery prices". The app is now titled **Grocery Prices** (page title, header, and hub entry in apps.json). The folder and URL stay `coffee-tracker/`.

**This tracker now also covers the Chobani 20g Protein Greek yogurt cups** (the navy/dark blue single-serve cup line). The daily routine should re-fetch these 10 Chobani products along with the cold brew products, using the same PDP method (embedded catalog JSON, storeId 2977): `basePrice` = regular price, `price` = sale price (labeled "Club Price" in `promoDescription`), `promoEndDate` = sale end. Append that day's Chobani rows to prices.csv with the other rows; never rewrite old rows. Keep `category` (and `pack_count` for multipacks) on every snapshot product when refreshing snapshot.json.

The cups are **6.7 oz** each (PDP `dispItemSizeQty` 6.7, `unitOfMeasure` OZ). The 4-packs are 4 x 6.7 oz = 26.8 oz. For multipacks, `size_oz` in the CSV/snapshot is the whole pack (26.8), so `per_oz` = pack price / 26.8; the page also shows a per-cup price from snapshot `pack_count`.

Chobani 20g Protein cups added 2026-12-07 (fetched about 4:48 PM Eastern from acmemarkets.com PDPs):
- 971078631 Vanilla cup 6.7 oz — $2.79 → $2.29, promo end 2026-12-10. https://www.acmemarkets.com/shop/pd/chobani-20g-protein-vanilla-6-7-oz/971078631
- 971078622 Strawberry Kiwi cup 6.7 oz — $2.79 → $2.29, promo end 2026-12-10. https://www.acmemarkets.com/shop/pd/chobani-20g-protein-strawberry-kiwi-6-7-oz/971078622
- 971078629 Mango cup 6.7 oz — $2.79 → $2.29, promo end 2026-12-10. https://www.acmemarkets.com/shop/pd/chobani-20g-protein-mango-6-7-oz/971078629
- 971077367 Raspberry Lemon cup 6.7 oz — $2.79 → $2.29, promo end 2026-12-10. https://www.acmemarkets.com/shop/pd/chobani-20g-protein-raspberry-lemon-6-7-oz/971077367
- 971078628 Cherry Berry cup 6.7 oz — $2.79 → $2.29, promo end 2026-12-10. https://www.acmemarkets.com/shop/pd/chobani-20g-protein-cherry-berry-6-7-oz/971078628
- 971307759 Vanilla 4-pack (4 x 6.7 oz) — $8.99 → $8.49, promo end 2026-12-31. https://www.acmemarkets.com/shop/pd/chobani-20g-protein-lowfat-greek-yogurt-vanilla-4-6-7-oz-4-6-7oz/971307759
- 971320862 Strawberry Kiwi 4-pack (4 x 6.7 oz) — $8.99 → $8.49, promo end 2026-12-31. https://www.acmemarkets.com/shop/pd/chobani-20g-protein-lowfat-greek-yogurt-strawberry-kiwi-4-6-7oz-26-8-oz-4-6-7oz/971320862
- 971320864 Mango 4-pack (4 x 6.7 oz) — $8.99 → $8.49, promo end 2026-12-31. https://www.acmemarkets.com/shop/pd/chobani-20g-protein-lowfat-greek-yogurt-mango-6-7oz-4pk-4-6-7oz/971320864
- 971320857 Raspberry Lemon 4-pack (4 x 6.7 oz) — $8.99 → $8.49, promo end 2026-12-31. https://www.acmemarkets.com/shop/pd/chobani-20g-protein-lowfat-greek-yogurt-raspberry-lemon-6-7oz-4pk-4-6-7oz/971320857
- 971307758 Cherry Berry 4-pack (4 x 6.7 oz) — $8.99 → $8.49, promo end 2026-12-31. https://www.acmemarkets.com/shop/pd/chobani-20g-protein-lowfat-greek-yogurt-cherry-berry-4-6-7-oz-4-6-7oz/971307758

Finding product IDs: the Acme product sitemaps (https://www.acmemarkets.com/shop/sitemaps/product-sitemap-N.xml, and Safeway's, which shares Albertsons 9-digit IDs) list these; product-sitemap-5 and higher also return 200 with more URLs even though the index lists only 0–4.

Not added (not the single-serve navy cup line): Chobani 20g Protein 32 oz tubs (Plain 971320441, Vanilla 971303072), 20g Protein drinks, and the 20g Protein Flip. Do not auto-add them unless he asks. The SToK rule above is unchanged.

Weekly ad cross-check (Flipp item search, 19148, 2026-12-07): the only Acme Chobani line was "Chobani Greek, Less Sugar, Zero Sugar or Creations Yogurt 4 for $5" (flyer 8242169, Dec 4–10, 2026). It does not name the 20g Protein line, so it was not applied to these prices.

Photos: 160×160 JPEGs saved at `data/img/<product_id>.jpg` from each PDP `imageUrl`.
