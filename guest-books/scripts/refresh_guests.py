#!/usr/bin/env python3
"""Weekly guest refresh for Guest Books.

Finds new book guests from the latest days of Democracy Now and The Majority
Report, looks up their audiobooks on Libby (Free Library of Philadelphia) and
Hoopla, and adds new books to guest-books/books.json.

USAGE (from the repo root, Python 3 stdlib only, needs internet):

    python3 guest-books/scripts/refresh_guests.py            # dry run: prints what it would add
    python3 guest-books/scripts/refresh_guests.py --apply    # writes books.json (+ "updated" date)

    --days N                 look back N days (default 10)
    --include-author-matches also add Majority Report guests whose book was NOT
                             named on the episode page but who are the author of
                             a recent nonfiction book at the library (default:
                             listed for review only)
    --verbose                show every candidate that was rejected and why

Sources (all public):
  * Democracy Now  : https://www.democracynow.org/democracynow.rss  (segment text;
                     book titles are the italic <em> titles next to "author of",
                     "book", "memoir", "novel" ...)
  * Majority Report: https://majorityreportradio.com/feed.xml + each episode page
                     (guests come from "w/ Name" in the title; a book counts when
                     its title appears in the episode text)
  * Libby          : thunder.api.overdrive.com, library "freelibrary"
                     (audiobook must be type=audiobook AND isOwned, see
                     guest-books/DAILY-UPDATE.md)
  * Hoopla         : patron-api-gateway.hoopladigital.com/graphql (the same public
                     search the hoopladigital.com web app uses); kind must be
                     AUDIOBOOK and the /title/<id> page is re-checked
  * Book metadata  : OverDrive description/cover, openlibrary.org for year/author
                     when the library has no copy

A book is only added when it is a real book (found at Libby, Hoopla or Open
Library with the author named in the episode text). Books with no verified
audiobook are still added (the app files them under "Audiobook not available"
and the Latest view shows them with a "No audiobook yet" tag). Existing books
are never duplicated: a match on id, title+author or any Libby/Hoopla id only
adds a new appearance. After --apply, bump versions.json / index.html if the
app code changed (data-only refreshes just change books.json "updated").
"""
import argparse, datetime as dt, difflib, email.utils, html, json, os, re, sys, time, unicodedata
import urllib.parse, urllib.request

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
BOOKS = os.path.join(ROOT, "guest-books", "books.json")
UA = {"User-Agent": "Mozilla/5.0 (guest-books refresh)"}
LIB = "freelibrary"
SHOWS = {"democracy-now": "Democracy Now", "majority-report": "Majority Report"}
OUTLETS = set(x.lower() for x in """Guardian,Haaretz,New York Times,Washington Post,Wall Street Journal,Politico,Jacobin,The Nation,
New Yorker,Time,Atlantic,Axios,Reuters,Associated Press,CNN,MSNBC,Fox News,Financial Times,Los Angeles Times,Mother Jones,
The Intercept,Democracy Now,Truthout,Al Jazeera,Foreign Affairs,Foreign Policy,Vox,Slate,Bloomberg,NPR,Economist,Newsweek,
Rolling Stone,Wired,Forbes,Harper's,The Hill,Nature,Science,Lancet,Variety,Vanity Fair,Times of Israel,Le Monde,El Pais,
+972 Magazine,Mondoweiss,Middle East Eye,Ha'aretz,Daily Beast,Huffington Post,Teen Vogue,The Atlantic,The Guardian,Common Dreams,
The New York Times,The Washington Post,The Wall Street Journal,The Bulwark,The American Prospect,In These Times,Current Affairs""".replace("\n", "").split(","))
CUE = re.compile(r"author of|co-author|coauthor|co-editor|editor of|book|memoir|novel|wrote|writes|written|latest|new work|collection", re.I)


def get(url, tries=3, data=None, headers=None):
    last = None
    for i in range(tries):
        try:
            req = urllib.request.Request(url, data=data, headers=dict(UA, **(headers or {})))
            with urllib.request.urlopen(req, timeout=25) as r:
                return r.read().decode("utf-8", "replace")
        except Exception as e:  # noqa
            last = e
            time.sleep(1.5 * (i + 1))
    raise RuntimeError("GET failed %s: %s" % (url, last))


def jget(url, **kw):
    return json.loads(get(url, **kw))


def norm(s):
    s = unicodedata.normalize("NFKD", html.unescape(str(s or ""))).encode("ascii", "ignore").decode().lower()
    s = s.replace("&", " and ")
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9 ]", " ", s)).strip()


def main_title(t):
    t = html.unescape(str(t or ""))
    return norm(re.split(r":| \u2014 | - |\(", t)[0])


def tokens(name):
    return [w for w in norm(name).split() if w not in ("jr", "sr", "ii", "iii", "dr", "phd")]


def name_close(a, b):
    ta, tb = tokens(a), tokens(b)
    if not ta or not tb:
        return False
    return difflib.SequenceMatcher(None, ta[-1], tb[-1]).ratio() >= 0.84 and ta[0][0] == tb[0][0]


def surname_in(name, ctx):
    t = tokens(name)
    if not t:
        return False
    last = t[-1]
    words = set(norm(ctx).split())
    return last in words or any(difflib.SequenceMatcher(None, last, w).ratio() >= 0.86 for w in words if abs(len(w) - len(last)) < 3)


def strip_html(h):
    h = re.sub(r"<(script|style).*?</\1>", " ", h, flags=re.S)
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", h))).strip()


def slug(s):
    return re.sub(r"-+", "-", re.sub(r"[^a-z0-9]+", "-", norm(s))).strip("-")[:60]


# ---------------------------------------------------------------- lookups
def od_search(query):
    u = "https://thunder.api.overdrive.com/v2/libraries/%s/media?query=%s&perPage=24&x-client-id=dewey" % (LIB, urllib.parse.quote(query))
    try:
        return jget(u).get("items", [])
    except Exception:
        return []


def od_detail(mid):
    try:
        return jget("https://thunder.api.overdrive.com/v2/libraries/%s/media/%s?x-client-id=dewey" % (LIB, mid))
    except Exception:
        return None


def hoopla_search(term):
    q = "query($c: SearchCriteria!){search(criteria:$c){hits{id title kind{name} primaryArtist{name}}}}"
    body = json.dumps({"query": q, "variables": {"c": {"q": term, "pagination": {"page": 1, "pageSize": 20}, "availability": "ALL_TITLES"}}}).encode()
    try:
        d = jget("https://patron-api-gateway.hoopladigital.com/graphql", data=body, headers={"content-type": "application/json"})
        return (((d.get("data") or {}).get("search") or {}).get("hits")) or []
    except Exception:
        return []


def hoopla_verify_audiobook(hid, title):
    try:
        h = get("https://www.hoopladigital.com/title/%s" % hid)
    except Exception:
        return False
    m = re.search(r"<title>(.*?)</title>", h)
    t = html.unescape(m.group(1)) if m else ""
    return "audiobook" in t.lower() and main_title(title) in norm(t)


def ol_search(title, author_hint=""):
    u = "https://openlibrary.org/search.json?limit=5&fields=title,subtitle,author_name,first_publish_year&title=%s" % urllib.parse.quote(title)
    if author_hint:
        u += "&author=" + urllib.parse.quote(author_hint)
    try:
        return jget(u).get("docs", [])
    except Exception:
        return []


def clean_about(desc):
    txt = strip_html(re.sub(r"<br\s*/?>", ". ", desc or "", flags=re.I))
    sents = re.split(r"(?<=[.!?])\s+", txt)
    keep = [s.rstrip(".") + "." for s in sents if s and not re.search(r"[\u201c\u201d\"]|\u2014|bestsell|starred review|^praise|must-read|definitive|#1|new york times|pre-?order|available now", s, re.I) and len(s) > 40]
    out = ""
    for s in keep[:3]:
        if len(out) + len(s) > 330:
            break
        out += (" " if out else "") + s
    return out.strip()


def resolve(title, ctx, author_hint=""):
    """Return a book record or None. ctx is the episode text that must name the author."""
    mt = main_title(title)
    od = {"audiobook": None, "ebook": None}
    creator = ""
    queries = [title if not author_hint else title + " " + author_hint, mt]
    seen = set()
    for q in queries:
        for it in od_search(q):
            if it["id"] in seen:
                continue
            seen.add(it["id"])
            if main_title(it.get("title")) != mt:
                continue
            cr = it.get("firstCreatorName") or ""
            if author_hint and not name_close(cr, author_hint):
                continue
            if not author_hint and not surname_in(cr, ctx):
                continue
            kind = (it.get("type") or {}).get("id")
            if kind in od and it.get("isOwned") and not od[kind]:
                od[kind] = it
                creator = creator or cr
    if od["audiobook"]:  # DAILY-UPDATE.md: detail-fetch and re-confirm
        d = od_detail(od["audiobook"]["id"])
        if not d or (d.get("type") or {}).get("id") != "audiobook" or not d.get("isOwned"):
            od["audiobook"] = None
        else:
            od["audiobook"] = dict(od["audiobook"], _d=d)
    hp = {"audiobook": None, "ebook": None}
    hp_artist = ""
    for q in [title + " " + (author_hint or creator), mt]:
        for h in hoopla_search(q):
            kind = ((h.get("kind") or {}).get("name") or "").upper()
            if kind not in ("AUDIOBOOK", "EBOOK"):
                continue
            if main_title(h.get("title")) != mt:
                continue
            art = (h.get("primaryArtist") or {}).get("name") or ""
            ref = author_hint or creator
            if (ref and not name_close(art, ref)) or (not ref and not surname_in(art, ctx)):
                continue
            k = kind.lower()
            if not hp[k]:
                if k == "audiobook" and not hoopla_verify_audiobook(h["id"], title):
                    continue
                hp[k] = h["id"]
                hp_artist = hp_artist or art
    ol = None
    ref = author_hint or creator or hp_artist
    for doc in ol_search(re.split(r":", title)[0].strip(), ref):
        an = (doc.get("author_name") or [""])
        if main_title(doc.get("title")) == mt and any(name_close(a, ref) if ref else surname_in(a, ctx) for a in an):
            ol = doc
            break
    if not (od["audiobook"] or od["ebook"] or hp["audiobook"] or hp["ebook"] or ol):
        return None
    base = od["audiobook"] or od["ebook"]
    author = creator or (ol or {}).get("author_name", [""])[0] or hp_artist or author_hint
    subtitle = ""
    if base:
        subtitle = base.get("subtitle") or ""
    if not subtitle and ol:
        subtitle = ol.get("subtitle") or ""
    year = (ol or {}).get("first_publish_year")
    if not year and base and base.get("publishDate"):
        year = int(base["publishDate"][:4])
    dd = (od["audiobook"] or {}).get("_d") or (od_detail(od["ebook"]["id"]) if od["ebook"] else None) or {}
    cover = ""
    for src in (od["audiobook"], od["ebook"]):
        if src and (src.get("covers") or {}).get("cover300Wide"):
            cover = src["covers"]["cover300Wide"]["href"].replace("{", "%7B").replace("}", "%7D")
            break
    full = (base or {}).get("title") or title
    if ":" in full:
        full, sub2 = [x.strip() for x in full.split(":", 1)]
        subtitle = subtitle or sub2
    return {
        "title": full,
        "subtitle": subtitle,
        "author": author,
        "year": year,
        "about": clean_about(dd.get("description") or (base or {}).get("description")),
        "libby": {k: v["id"] for k, v in od.items() if v},
        "hoopla": {k: v for k, v in hp.items() if v},
        "cover": cover,
    }


# ---------------------------------------------------------------- sources
def parse_dt(s):
    return email.utils.parsedate_to_datetime(s).date()


def dn_candidates(since):
    xml = get("https://www.democracynow.org/democracynow.rss")
    out = []
    for it in re.findall(r"<item>.*?</item>", xml, re.S):
        link = html.unescape(re.search(r"<link>(.*?)</link>", it).group(1)).replace("http://", "https://")
        m = re.search(r"democracynow\.org/(\d{4})/(\d{1,2})/(\d{1,2})/", link)
        if not m:
            continue
        day = dt.date(int(m.group(1)), int(m.group(2)), int(m.group(3)))
        if day < since or link.endswith("/headlines"):
            continue
        title = html.unescape(re.search(r"<title>(.*?)</title>", it, re.S).group(1))
        ce = re.search(r"CDATA\[(.*?)\]\]", it, re.S)
        body = ce.group(1) if ce else it
        text = strip_html(body)
        titles = []
        for sent in re.split(r"(?<=[.!?])\s+(?=[A-Z<\u201c])", re.sub(r"\s+", " ", body)):
            if not CUE.search(strip_html(sent)):
                continue
            for em in re.findall(r"<(?:em|i)>(.*?)</(?:em|i)>", sent):
                t = strip_html(em).strip(" ,.")
                if t and norm(t) not in OUTLETS and len(t) > 3 and t not in titles:
                    titles.append(t)
        out.append({"show": "democracy-now", "date": day.isoformat(), "url": link, "headline": title, "text": text, "titles": titles})
    return out


def guests_from_title(t):
    m = re.search(r"\sw/\s(.+)$", t)
    if not m:
        return []
    return [g.strip() for g in re.split(r";|&|,|\sand\s", m.group(1)) if g.strip()]


def mr_candidates(since):
    xml = get("https://majorityreportradio.com/feed.xml")
    out = []
    for it in re.findall(r"<item>.*?</item>", xml, re.S):
        link = html.unescape(re.search(r"<link>(.*?)</link>", it).group(1))
        title = html.unescape(re.search(r"<title>(.*?)</title>", it, re.S).group(1))
        day = parse_dt(re.search(r"<pubDate>(.*?)</pubDate>", it).group(1))
        if day < since:
            continue
        try:
            page = get(link)
        except Exception:
            page = ""
        i = page.find("Download MP3")
        text = strip_html(page[i:i + 6000]) if i >= 0 else strip_html(it)
        out.append({"show": "majority-report", "date": day.isoformat(), "url": link, "headline": title, "text": text, "guests": guests_from_title(title)})
    return out


def od_author_books(guest):
    found = {}
    for it in od_search(guest):
        cr = it.get("firstCreatorName") or ""
        if not (name_close(cr, guest) and tokens(cr)[-1] == tokens(guest)[-1]):
            continue
        if (it.get("type") or {}).get("id") not in ("audiobook", "ebook") or not it.get("isOwned"):
            continue
        subj = " ".join(s.get("name", "") for s in it.get("subjects", []))
        if "Nonfiction" not in subj:
            continue
        pub = (it.get("publishDate") or "")[:4]
        if not pub or int(pub) < dt.date.today().year - 3:
            continue
        found.setdefault(main_title(it["title"]), it["title"])
    return list(found.values())


# ---------------------------------------------------------------- merge
def existing_match(books, rec):
    mt, au = main_title(rec["title"]), rec.get("author", "")
    ids = set(rec["libby"].values()) | set(rec["hoopla"].values())
    for b in books:
        bids = set((b.get("libby") or {}).values()) | set((b.get("hoopla") or {}).values())
        if ids & bids:
            return b
        if main_title(b["title"]) == mt and (not au or name_close(b.get("author", ""), au) or surname_in(au, b.get("author", ""))):
            return b
    return None


def has_appearance(book, show, date):
    d = dt.date.fromisoformat(date)
    for a in book.get("appearances", []):
        if a["show"] != show:
            continue
        try:
            ad = dt.date.fromisoformat(a["date"][:10] if len(a["date"]) >= 10 else a["date"] + "-01")
        except ValueError:
            continue
        if abs((ad - d).days) <= 3:
            return True
    return False


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--apply", action="store_true")
    ap.add_argument("--days", type=int, default=10)
    ap.add_argument("--include-author-matches", action="store_true")
    ap.add_argument("--verbose", action="store_true")
    a = ap.parse_args()
    since = dt.date.today() - dt.timedelta(days=a.days)
    data = json.load(open(BOOKS, encoding="utf-8"))
    books = data["books"]
    plan, review, skipped = [], [], []

    def consider(ep, title, ctx, guest="", hint="", tier="mentioned"):
        rec = resolve(title, ctx, hint)
        if not rec:
            skipped.append("%s %s: %r not verified anywhere" % (ep["show"], ep["date"], title))
            return
        guest = guest or rec["author"]
        spot = {"show": ep["show"], "date": ep["date"], "guest": guest, "url": ep["url"]}
        old = existing_match(books + [p["book"] for p in plan], rec)
        if old:
            if not has_appearance(old, ep["show"], ep["date"]):
                old.setdefault("appearances", []).append(spot)
                if ep["show"] not in old["shelves"]:
                    old["shelves"].append(ep["show"])
                plan.append({"book": old, "kind": "appearance", "spot": spot})
            else:
                skipped.append("%s %s: %r already in catalog" % (ep["show"], ep["date"], rec["title"]))
            return
        ids = {s for s in (slug(rec["title"]),) if s}
        bid = slug(rec["title"])
        used = {b["id"] for b in books}
        n = 2
        while bid in used:
            bid = "%s-%d" % (slug(rec["title"]), n)
            n += 1
        about = rec["about"] or ("%s is the author. On %s, %s, in the segment \u201c%s\u201d." % (guest, SHOWS[ep["show"]], ep["date"], ep["headline"]))
        book = {"id": bid, "title": rec["title"], "subtitle": rec["subtitle"], "author": rec["author"], "year": rec["year"],
                "about": about, "shelves": [ep["show"]], "appearances": [spot], "libby": rec["libby"], "hoopla": rec["hoopla"],
                "cover": rec["cover"], "searchAuthor": "", "libbyNote": "", "startHere": False, "order": 0}
        if tier != "mentioned":
            book["libbyNote"] = "Guest is the author; the episode page does not name this book."
        item = {"book": book, "kind": "new", "spot": spot, "tier": tier}
        (plan if tier == "mentioned" or a.include_author_matches else review).append(item)

    for ep in dn_candidates(since):
        for t in ep["titles"]:
            consider(ep, t, ep["text"])
    for ep in mr_candidates(since):
        text_n = norm(ep["text"])
        for g in ep["guests"]:
            for t in od_author_books(g):
                tier = "mentioned" if main_title(t) and main_title(t) in text_n else "author-match"
                consider(ep, t, ep["text"], guest=g, hint=g, tier=tier)

    news = [p for p in plan if p["kind"] == "new"]
    for p in plan:
        b, s = p["book"], p["spot"]
        print("%s  %-14s %-34s %s  [libby %s | hoopla %s]" % (p["kind"].upper(), SHOWS[s["show"]], b["title"][:34], s["date"],
              (b.get("libby") or {}).get("audiobook", "-"), (b.get("hoopla") or {}).get("audiobook", "-")))
    for p in review:
        print("REVIEW (author match, not applied)  %s  %s - %s  %s" % (SHOWS[p["spot"]["show"]], p["book"]["title"], p["book"]["author"], p["spot"]["date"]))
    if a.verbose:
        for s in skipped:
            print("skip:", s)
    print("%d new books, %d new appearances, %d review, %d skipped" % (len(news), len(plan) - len(news), len(review), len(skipped)))
    if a.apply and plan:
        books[0:0] = [p["book"] for p in news]
        data["updated"] = dt.date.today().isoformat()
        with open(BOOKS, "w", encoding="utf-8") as f:
            json.dump(data, f, indent=2, ensure_ascii=False)
            f.write("\n")
        print("wrote", BOOKS)
    elif plan and not a.apply:
        print("dry run: re-run with --apply to write books.json")


if __name__ == "__main__":
    sys.exit(main())
