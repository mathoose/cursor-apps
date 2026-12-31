# Refreshing Local Events

`things-to-do/` is the Local Events app. `events.json` is the catalog. Refresh it **twice a week** (Monday and Thursday is enough). A scheduled job can follow this file from the top and stop when the checks pass.

Do not invent an event, a time, a price, or a neighborhood. If a page does not confirm it, leave it out.

## Area

Keep events inside the circle Mattheus walks:

- **South:** East Passyunk and the rest of South Philly north of the stadiums. The sports complex is the edge, not a place to fill the list. The Miracle on South 13th Street (1600 block, Tasker to Morris) is inside.
- **East:** the Delaware riverfront, including Penn’s Landing and Old City.
- **North:** Fishtown, Northern Liberties, and the Temple campus edge. Skip deep Kensington, Northeast Philly, and anything past that.
- **West:** Fairmount, Spring Garden, and West Philly through University City and Penn. Skip Wynnefield, Overbrook, and the Main Line.

Center City is in the middle of that circle. Manayunk, Germantown, Chestnut Hill, the airport, and the suburbs are out.

The neighborhood filter in `app.js` (`PHILLY_AREAS`) is this same circle. Put one of those labels in each event’s `neighborhood` string, for example `Passyunk Square · South Philly` or `Penn's Landing · Waterfront`. Chips with no events that day still show, so he can see the circle even on a quiet day.

## What to include

From **today through at least the next 14 days**:

- Street fairs, open streets, festivals, and markets.
- Holiday events when they are actually on. Check these by name every refresh:
  - **Miracle on South 13th Street** (resident lights; confirm the nightly hours).
  - **Christmas Village** and the **Made in Philadelphia** market at City Hall.
  - The **Philly Holiday Tree** lighting, and whether the tree is still up.
  - **Deck the Alley** on Elfreth’s Alley (a ticketed day, not the whole month).
  - **Wanamaker Light Show.** As of Nov 30, 2026 it is paused for 2026 and 2027 and set to return in 2028. Do not list a showtime. Keep the short notice in `notices` until an organizer page says it is back, then replace the notice with the real hours.
- Notable concerts, art, and free events inside the circle. A handful with a real start time is better than every bar listing.

## What to drop

- Any day before today. The app should not open on a stale October.
- Events you cannot open a source URL for.
- Guessed end times that are not labeled. If the organizer posts a start and a length, use those. If they post only a start, say so in `priceNote` and set `end` only as a labeled stand-in for the calendar file.
- Sports-complex schedules, unless he asks. They sit on the edge of the circle and crowd out the walk.

## Schema

Top level:

- `updated`: `YYYY-MM-DD` for the day you checked the pages. The app shows this as “Updated Mon D, YYYY”.
- `area`: one sentence describing the circle, for the next agent.
- `notices`: optional cards above the day. Use one when something he expects is **not** happening, with `title`, `text`, `url`, and `linkLabel`.
- `days`: one object per date, oldest first. Skip a date only if nothing verified falls on it. Repeating markets belong on each day they are open, with that day’s hours.

Each day:

- `date` (`YYYY-MM-DD`), `title` (short), `city` (`Philadelphia`), `note` (when you checked, plus anything true for that day).
- `events`: array.

Each event:

- `id`: stable slug, unique that day. The same id may repeat on another date (the calendar file path includes the date).
- `title`, `tags` (use `free`, `art`, `music`, `dance`, `film`, `market`, `nightlife`, `family`, `outdoors`, `holiday`, `workshop`, `rsvp` when they fit).
- `start` and `end`: `YYYY-MM-DDTHH:MM:00` in America/New_York, no `Z`. If it runs past midnight, `end` is the next date.
- `hours`: the line a person reads, in the organizer’s clock times.
- `price` and `priceNote`: admission in plain language. Say what is free and what costs extra. If a dollar amount is not on the organizer page, write “Tickets required” and do not copy a price from a reseller.
- `venue`, `address`, `neighborhood`.
- `website`: the page he should open. `websiteLabel` is the link text.
- `source`: the page you verified against. A string URL, or `{ "label", "url" }`. Required even when it matches `website`.
- `blurb`: one or two sentences from the source, not a rewrite that adds facts.
- `ticketsUrl` / `ticketsLabel` when there is a real ticket or registration link.

## Steps

1. Read this file. Open `events.json` and delete every day before today.
2. Search organizer sites, not roundup blogs alone. Prefer the venue, the city, Visit Philadelphia, Center City District, or the presenter. Open the page and copy only what it says.
3. Write the new `days`, set `updated` to today, and keep `notices` honest.
4. Run:

```bash
node things-to-do/check-events.js
node things-to-do/build-ics.js
```

`check-events.js` fails if a day is older than `updated`, a source URL is missing, or a neighborhood is outside the circle. `build-ics.js` rewrites `things-to-do/ics/` and deletes stale files. Commit those `.ics` files. iPhone only offers Add to Calendar for the real file URLs.

5. Bump `things-to-do` in `versions.json`, and the `?v=` cache markers in `things-to-do/index.html` and `app.js`.
6. Open a pull request. Do not push to `main` directly. Once checks pass, merge the PR, then send Mattheus the live link and a one-line summary.

## Last refresh

Dec 31, 2026, covering Dec 31 through Jan 14. The Grand Court Wanamaker show stays paused through 2027. While We Wait ended Dec 23. Christmas Village ended Dec 27. New Year’s Eve still has the waterfront fireworks at 6:00 PM and midnight. New Year’s Day still has the Mummers Parade and the Fancy Brigade Finale. Frozen stays on the Walnut Street Theatre dates through Jan 3. Jan 3 adds the Barnes free Sunday. Hell’s Kitchen runs at the Academy of Music from Jan 5. Jan 8 adds Fireside Fridays and the tattoo festival. Jan 9 and 10 add Seong-Jin Cho with the Orchestra. Glengarry Glen Ross opens Jan 12. Jan 14 adds Dilworth Park trivia and Orchestra After 5. Jan 7–10 and Jan 14 keep Chilly Philly Mini Golf on its winter hours. The Center City District game-night series page listed no dates on Dec 31, so those nights are not on the list.
