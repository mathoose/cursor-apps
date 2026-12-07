#!/usr/bin/env python3
"""Builds buffets.json. Edit this file (or buffets.json directly) when prices/hours change.
Days: 0=Sun … 6=Sat. Times are 24h "HH:MM"; end "24:00" = midnight. start/end null = time not published."""
import json
CHECKED = "2026-12-06"
W = [1,2,3,4,5]; WE = [6,0]
places = [
 dict(id="new-delhi", name="New Delhi Indian Restaurant & Buffet", category="indian", neighborhood="University City",
  address="4004 Chestnut St, Philadelphia, PA 19104", lat=39.95536, lng=-75.20262, phone="(215) 386-1941",
  website="https://www.newdelhiweb.com/",
  slots=[
   dict(label="Weekday lunch buffet", kind="lunch", days=[2,3,4,5], start="11:30", end="16:00", price=16.95, verified=True, source="https://www.newdelhiweb.com/"),
   dict(label="Weekend lunch buffet", kind="lunch", days=[6,0], start="11:30", end="16:00", price=18.95, verified=True, source="https://www.newdelhiweb.com/"),
   dict(label="Dinner buffet", kind="dinner", days=[0,2,3,4], start="16:00", end="20:30", price=22.95, verified=True, source="https://www.newdelhiweb.com/"),
   dict(label="Dinner buffet", kind="dinner", days=[5,6], start="16:00", end="21:30", price=22.95, verified=True, source="https://www.newdelhiweb.com/"),
  ],
  hours="Sun & Tue–Thu 11:30 AM–9 PM · Fri–Sat 11:30 AM–10 PM · Closed Monday. Buffet and kitchen end 30 min before closing; last seating 45 min before close.",
  fees="Buffet to-go $9.50/lb. Walk-ins welcome; reservations suggested for 6+.",
  deals=[dict(text="Penn & Drexel students 10% off dine-in incl. buffet (valid student ID; not on delivery; not combinable)", url="https://www.newdelhiweb.com/"),
         dict(text="Beers, wine by the glass, shots from $4 all day", url="https://www.newdelhiweb.com/")],
  notes="City's longest-running Indian restaurant (since 1988). Butter chicken, tikka masala, tandoori, vegetarian, naan, desserts, chai.",
  sources=[dict(label="Restaurant site (buffet prices, hours, FAQ)", url="https://www.newdelhiweb.com/")], flags=[]),

 dict(id="veda", name="Veda – Modern Indian Bistro", category="indian", neighborhood="Center City (Rittenhouse)",
  address="1920 Chestnut St, Philadelphia, PA 19103", lat=39.95176, lng=-75.17289, phone="(267) 519-2001",
  website="https://vedaphilly.com/", reserve="https://www.opentable.com/r/veda-modern-indian-bistro-reservations-philadelphia?restref=271087",
  slots=[
   dict(label="Weekday lunch buffet", kind="lunch", days=W, start="11:30", end="14:30", price=19.99, verified=False, hoursVerified=True,
        note="Price from Veda's Apr/Jun 2025 Instagram posts; the current site lists Mon–Fri lunch 11:30–2:30 but not a buffet price. Confirm it's still running.",
        source="https://www.instagram.com/p/DId9Y4npmuE/"),
   dict(label="Weekend brunch buffet (bottomless mimosas optional)", kind="brunch", days=WE, start="12:00", end="15:30", price=25.99, verified=False,
        note="Hours 12:00–3:30 PM per Veda's site; a 2026 Instagram reel says 11:30–2:30 and the footer of the site also says 11:30–2:30, so the start time is uncertain. Price $25.99 is from an Apr 2025 post.",
        source="https://vedaphilly.com/"),
  ],
  hours="Dinner Sun–Thu 4:30–9:30 PM, Fri–Sat 5–10:30 PM (site lists slightly different times in two places). Happy hour daily 4:30/5–7 PM.",
  fees="Reservations on OpenTable; walk-ins welcome.",
  deals=[dict(text="Happy hour daily (2025 post: $5 beers, $6 wines, $7 cocktails)", url="https://www.instagram.com/p/DLPwXGLsgkm/"),
         dict(text="Bottomless mimosa add-on with the weekend brunch buffet", url="https://www.instagram.com/reel/DVB0Y_eDs7a/")],
  notes="Modern Indian bistro near Rittenhouse. Buffet is lunch/brunch only, no dinner buffet found.",
  sources=[dict(label="Restaurant site (service hours)", url="https://vedaphilly.com/"),
           dict(label="Instagram: weekday lunch $19.99 / weekend brunch $25.99 (Apr 15, 2025)", url="https://www.instagram.com/p/DId9Y4npmuE/"),
           dict(label="Instagram reel: weekend brunch buffet Sat & Sun", url="https://www.instagram.com/reel/DVB0Y_eDs7a/")],
  flags=["Prices are from 2025 posts","Weekend start time conflicts (11:30 vs 12:00)"]),

 dict(id="king-of-tandoor", name="King of Tandoor & Biryani House", category="indian", neighborhood="Callowhill / Spring Garden",
  address="1824 Callowhill St, Philadelphia, PA 19130", lat=39.96038, lng=-75.16945, phone="(215) 568-0750",
  website="https://kingoftandoors.com/page/indian-buffet-in-center-city",
  slots=[
   dict(label="Buffet (Fri–Sun; hours not published)", kind="buffet", days=[5,6,0], start=None, end=None, price=18.99, verified=False,
        note="$18.99 from a Jan 22–23, 2026 Instagram/Facebook post (“Friday buffet special”). The restaurant's site says buffet on weekends; an Instagram reply says Fri/Sat/Sun after Ramadan. No buffet start/end time is published; call to confirm.",
        source="https://www.instagram.com/ktbiryanihouse/p/DT0UQWKgXGz/"),
  ],
  hours="Restaurant open daily ~11 AM–10 PM (to ~10:10–10:30 PM Fri–Sat) per its site.",
  fees="Zabihah halal. Includes starters, tandoor/kebabs, curries, veg/chicken/mutton biryani, desserts, tea.",
  deals=[], notes="Halal buffet with biryani focus.",
  sources=[dict(label="Restaurant buffet page", url="https://kingoftandoors.com/page/indian-buffet-in-center-city"),
           dict(label="Instagram: buffet $18.99 (Jan 2026)", url="https://www.instagram.com/p/DT4Stf0Ad2g/"),
           dict(label="Instagram: Friday buffet special 01/23/2026", url="https://www.instagram.com/ktbiryanihouse/p/DT0UQWKgXGz/")],
  flags=["Buffet times not published","Days/price from Jan 2026 posts"]),

 dict(id="qu-japan", name="Qù Japan Bistro & Bar", category="sushi", neighborhood="Center City (Market St)",
  address="1635 Market St #103, Philadelphia, PA 19103", lat=39.95330, lng=-75.16806, phone="(267) 362-9999",
  website="https://www.qujapanphl.com",
  slots=[
   dict(label="AYCE sushi (sushi & sashimi tier $39.95)", kind="ayce", days=[1,2,3,4], start="11:30", end="21:30", price=32.95, priceNote="$32.95 sushi · $39.95 sushi + sashimi", verified=False,
        note="Hours are the restaurant's posted hours (Sun closed). Whether the AYCE runs all day or splits lunch/dinner is unconfirmed: Oct 2026 posts showed Lunch $26.95 / Dinner $36.95; Oct 28 and Nov 10 posts show $32.95 / $39.95. 90-minute limit per their posts.",
        source="https://www.instagram.com/qujapan_phl/p/DfhotvWTxMV/"),
   dict(label="AYCE sushi (sushi & sashimi tier $39.95)", kind="ayce", days=[5], start="11:30", end="22:30", price=32.95, priceNote="$32.95 sushi · $39.95 sushi + sashimi", verified=False,
        note="Same pricing caveat as above.", source="https://www.instagram.com/qujapan_phl/p/DfhotvWTxMV/"),
   dict(label="AYCE sushi (sushi & sashimi tier $39.95)", kind="ayce", days=[6], start="13:00", end="22:30", price=32.95, priceNote="$32.95 sushi · $39.95 sushi + sashimi", verified=False,
        note="Saturday opens 1 PM. Same pricing caveat as above.", source="https://www.instagram.com/qujapan_phl/p/DfhotvWTxMV/"),
  ],
  hours="Mon–Thu 11:30 AM–9:30 PM · Fri 11:30 AM–10:30 PM · Sat 1–10:30 PM · Sun CLOSED (per restaurant site).",
  fees="90-minute AYCE window (per Instagram). Leftover-fee policy not found.",
  deals=[dict(text="Wed & Thu: 10% off kitchen entrées, 2 special rolls for $27 (not the AYCE)", url="https://www.instagram.com/qujapan_phl/p/DfhotvWTxMV/")],
  notes="Sushi, specialty rolls, hot kitchen items (ramen, rock shrimp) on the AYCE menu.",
  sources=[dict(label="Restaurant site (hours)", url="https://www.qujapanphl.com"),
           dict(label="Instagram: AYCE $32.95 / $39.95 (Nov 10, 2026)", url="https://www.instagram.com/qujapan_phl/p/DfhotvWTxMV/"),
           dict(label="Instagram reel: AYCE game plan (90 min)", url="https://www.instagram.com/qujapan_phl/reel/DfC3UucTneB/")],
  flags=["Lunch vs dinner pricing unclear","AYCE price not on restaurant site"]),

 dict(id="samurai", name="Samurai Japanese Restaurant", category="sushi", neighborhood="Center City (Avenue of the Arts)",
  address="1420 Locust St, Philadelphia, PA 19102", lat=39.94798, lng=-75.16588, phone="(215) 279-7283",
  website="https://samuraiasianfusion.com/menu.html",
  slots=[
   dict(label="AYCE (everyday, all day; dine-in only)", kind="ayce", days=[2,3,4], start="11:30", end="22:00", price=27.00, verified=True, hoursVerified=False,
        note="Price/“everyday, all day” from the restaurant's site (a “limited time promotion”). Open hours are from a third-party listing (Restaurantji, updated Nov 10, 2026); the restaurant's site doesn't list hours.",
        source="https://samuraiasianfusion.com/"),
   dict(label="AYCE (everyday, all day; dine-in only)", kind="ayce", days=[5,6], start="11:30", end="22:30", price=27.00, verified=True, hoursVerified=False,
        note="Hours from Restaurantji (Nov 10, 2026).", source="https://samuraiasianfusion.com/"),
   dict(label="AYCE (everyday, all day; dine-in only)", kind="ayce", days=[0], start="12:30", end="22:00", price=27.00, verified=True, hoursVerified=False,
        note="Hours from Restaurantji (Nov 10, 2026).", source="https://samuraiasianfusion.com/"),
  ],
  hours="Tue–Thu 11:30 AM–10 PM · Fri–Sat 11:30 AM–10:30 PM · Sun 12:30–10 PM · Mon closed (third-party listing; the site says AYCE is “everyday”, so call about Mondays).",
  fees="Includes 1 free can of soda. Sushi/sashimi max 5 pieces per person per round, +$1/piece after. Upgrades: toro +$6, uni +$5, lobster dynamite/fancy spider roll +$5. Cash discount 5%, card fee 3%.",
  deals=[], notes="Lowest AYCE sushi price in Center City that I could verify on the restaurant's own site. Appetizers, rolls, sushi/sashimi, kitchen items, dessert.",
  sources=[dict(label="Restaurant site (AYCE $27)", url="https://samuraiasianfusion.com/"),
           dict(label="Restaurant AYCE menu", url="https://samuraiasianfusion.com/menu.html"),
           dict(label="Hours: Restaurantji (updated Nov 10, 2026)", url="https://www.restaurantji.com/pa/philadelphia/samurai-japanese-restaurant-/")],
  flags=["Hours are third-party","“Limited time promotion” — price may change"]),

 dict(id="aki-nom-nom", name="Aki Nom Nom Sushi & Ramen", category="sushi", neighborhood="Midtown Village (Walnut St)",
  address="1210 Walnut St, Philadelphia, PA 19107", lat=39.94874, lng=-75.16116, phone="(215) 985-1838",
  website="https://www.akinomnom.com/menu/all-you-can-eat-sushi.html", reserve="https://www.opentable.com/r/aki-nom-nom-sushi-and-ramen-reservations-philadelphia?restref=1015834&lang=en-US",
  slots=[
   dict(label="AYCE sushi", kind="ayce", days=[0,1,2,3,4], start="11:30", end="22:30", price=33.95, priceNote="$33.95 sushi · $42.95 sushi + sashimi", verified=True, hoursVerified=False,
        note="Menu page doesn't separate lunch/dinner or give a time limit, so I treat it as the open hours below; confirm if you're going near opening or closing.",
        source="https://www.akinomnom.com/menu/all-you-can-eat-sushi.html"),
   dict(label="AYCE sushi", kind="ayce", days=[5,6], start="11:30", end="24:00", price=33.95, priceNote="$33.95 sushi · $42.95 sushi + sashimi", verified=True, hoursVerified=False,
        note="Same as above.", source="https://www.akinomnom.com/menu/all-you-can-eat-sushi.html"),
  ],
  hours="Sun–Thu 11:30 AM–10:30 PM · Fri–Sat 11:30 AM–midnight (restaurant site).",
  fees="$10 leftover fee. No to-go. 18% gratuity for parties of 6+. Sashimi appetizer limited to 1. Uni +$7, scallop/ikura +$5.",
  deals=[], notes="Ramen is also on the menu. Reservations through OpenTable.",
  sources=[dict(label="AYCE menu (prices, rules)", url="https://www.akinomnom.com/menu/all-you-can-eat-sushi.html"),
           dict(label="Restaurant home (hours)", url="https://www.akinomnom.com")],
  flags=["AYCE start/end times not stated separately from open hours"]),

 dict(id="uni", name="UNI Japanese Cuisine", category="sushi", neighborhood="Rittenhouse / Fitler Square (Pine St)",
  address="1900 Pine St, Philadelphia, PA 19103", lat=39.94652, lng=-75.17320, phone="(215) 986-7719",
  website="https://uniphiladelphia.com/menu/",
  slots=[
   dict(label="AYCE classic & regular rolls (dine-in only)", kind="ayce", days=[0], start="14:00", end="15:45", price=19.99, verified=True,
        note="Sunday only, 2:00–3:45 PM per the restaurant's menu page (it still shows Valentine/Christmas specials, so it may be stale: call to confirm).",
        source="https://uniphiladelphia.com/menu/"),
  ],
  hours="Mon–Sat 4:30 PM–2 AM · Sun 2 PM–1 AM (from the restaurant's ordering-system hours; Yelp also lists 4:30 PM–2 AM).",
  fees="Rolls only (classic & regular), not sashimi. Dine-in only. Leftover policy not found.",
  deals=[], notes="Cheapest AYCE found, but rolls only and just a 1h45m window on Sundays.",
  sources=[dict(label="Restaurant menu (AYCE $19.99, Sun 2–3:45 PM)", url="https://uniphiladelphia.com/menu/")],
  flags=["Menu page may be stale","Rolls only"]),
]

leads = [
 dict(name="Ekta Indian Cuisine – University City", category="indian", address="106 S 40th St, Philadelphia, PA 19104", url="https://www.ektaindiancuisine.com/universitycity",
  text="Site says its buffet has curries and tandoori and Yelp says “lunch and dinner buffet”, but no price, days or buffet hours are published. Restaurant hours Mon–Sat 11 AM–9 PM, Sun 11 AM–8 PM. Student ID 10% off per reviews. Call (215) 222-7122."),
 dict(name="Ekta Indian Cuisine – Fishtown", category="indian", address="1142 Crease St, Philadelphia, PA 19125", url="https://www.ektaindiancuisine.com/fishtown",
  text="Yelp lists it under buffets, but its own site shows no buffet. Hours Mon–Thu 11–9:30, Fri 11–10, Sat 12–10, Sun 12–9."),
 dict(name="Thanal Indian Tavern (unlimited mini-thali lunch?)", category="indian", address="1939 Arch St, Philadelphia, PA 19103", url="https://www.opentable.com/r/thanal-indian-tavern-philadelphia",
  text="Not a buffet on its own site. One OpenTable video caption mentions an “unlimited traditional mini thali special for $20” at lunch; I couldn't confirm days or whether it's current. Lunch daily 11:30–2:30."),
 dict(name="Mr Sushi (Fox Chase / Oxford Ave)", category="sushi", address="7324 Oxford Ave, Philadelphia, PA 19111", url="https://www.restaurantji.com/pa/philadelphia/mr-sushi-/",
  text="Listings describe it as AYCE with a weekly AYCE night (a Yelp review says Mondays), charging for uneaten rolls. I couldn't find a price or current hours on an official page."),
 dict(name="Fat Salmon Sushi", category="sushi", address="719 Walnut St, Philadelphia, PA 19106", url="https://fatsalmonsushi.com",
  text="Yelp tags it AYCE, but its own site shows no AYCE offer. Hours Tue–Thu 4–9, Fri–Sat 4–10, Sun 4–9, Mon closed."),
 dict(name="Madness of Masala (Trooper, Montco – outside Philadelphia)", category="indian", address="2851 Ridge Pike, Trooper, PA 19403", url="https://www.inquirer.com/food/craig-laban/madness-of-masala-indian-restaurant-review-20250220.html",
  text="Weekend lunch buffet, $19.99 per an Inquirer review (Feb 2025); weekday tiffin/thali specials per Instagram. Closed Monday."),
 dict(name="Urban Sushi AYCE (Bensalem – outside Philadelphia)", category="sushi", address="2080 Street Rd, Bensalem, PA 19020", url="https://www.urbansushiayce.com",
  text="AYCE sushi, sashimi, ramen, hibachi from lunch through dinner; prices not on the site."),
 dict(name="Jalsa Indian Kitchen (Somerdale, NJ – outside Philadelphia)", category="indian", address="711 Evesham Rd, Somerdale, NJ 08083", url="https://patch.com/new-jersey/cherryhill/jalsa-indian-kitchen-somerdale-launches-weekend-lunch-buffet-nodx",
  text="Weekend lunch buffet Sat & Sun 11:30–2:30, $19.99 adults, $12 ages 5–10 (Patch, Sep 25, 2026)."),
]
for p in places:
    for s in p["slots"]:
        s.setdefault("hoursVerified", s.get("verified", False) and s["start"] is not None)
        s.setdefault("priceNote", None)
        s.setdefault("note", None)
    p.setdefault("reserve", None); p.setdefault("phone", None)
    for src in p["sources"]: src["checked"] = CHECKED
out = dict(version=1, checked=CHECKED, places=places, leads=leads)
json.dump(out, open("buffets.json","w"), indent=1, ensure_ascii=False)
print(len(places), "places", len(leads), "leads")
