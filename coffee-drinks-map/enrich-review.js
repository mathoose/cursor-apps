#!/usr/bin/env node
'use strict';
/**
 * Mark sweep discoveries as pending review, give cafes and bars a Food
 * category when OSM or a menu says they serve food, and copy social /
 * menu / happy-hour links from OSM contact tags and each place's own site.
 *
 *   node coffee-drinks-map/enrich-review.js
 *
 * Website HTML is cached in sweep-cache/site-socials.json (gitignored).
 */
const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');

const ROOT = __dirname;
const CACHE = path.join(ROOT, 'sweep-cache');
const SITE_CACHE = path.join(CACHE, 'site-socials.json');
const FILES = {
  coffee: path.join(ROOT, 'coffee.json'),
  food: path.join(ROOT, 'food.json'),
  drinks: path.join(ROOT, 'drinks.json')
};
const UA = 'cursor-apps-philly-sweep/1.0 (https://github.com/mathoose/cursor-apps)';
const DRINK_ONLY = {
  coffee: 1, tea: 1, cafe: 1, espresso: 1, coffee_shop: 1, bubble_tea: 1,
  juice: 1, smoothie: 1, beer: 1, wine: 1, cocktail: 1, cocktails: 1,
  drinks: 1, drink: 1, boba: 1
};

function loadOsm() {
  var byId = {};
  fs.readdirSync(CACHE).forEach(function (name) {
    if (!/^tile-.*\.json$/.test(name)) return;
    JSON.parse(fs.readFileSync(path.join(CACHE, name), 'utf8')).forEach(function (el) {
      if (!el || !el.tags || !el.tags.name) return;
      byId[el.type + '/' + el.id] = el.tags;
    });
  });
  return byId;
}

function loose(s) {
  return String(s || '').toLowerCase().replace(/&/g, ' ').replace(/\band\b/g, ' ').replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
}

function haversine(lat1, lng1, lat2, lng2) {
  var R = 6371000;
  var p = Math.PI / 180;
  var dLat = (lat2 - lat1) * p;
  var dLng = (lng2 - lng1) * p;
  var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(lat1 * p) * Math.cos(lat2 * p) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

function cuisineTokens(s) {
  return String(s || '').toLowerCase().split(/[;,|]/).map(function (t) {
    return t.trim().replace(/\s+/g, '_');
  }).filter(Boolean);
}

function servesFood(tags, record, kind) {
  tags = tags || {};
  if (tags.food === 'yes' || tags.breakfast === 'yes' || tags.lunch === 'yes') return true;
  var tokens = cuisineTokens(tags.cuisine || (record && record.cuisine));
  if (tokens.some(function (t) { return !DRINK_ONLY[t]; })) return true;
  if (kind === 'coffee' && (tags['website:menu'] || tags['contact:website:menu'] || (record && (record.hh_menu || record.menu)))) return true;
  return false;
}

function slug(name) {
  return String(name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 52) || 'place';
}

function reviewId(p) {
  if (typeof p.lat !== 'number') return slug(p.name);
  return slug(p.name) + '@' + p.lat.toFixed(4) + ',' + p.lng.toFixed(4);
}

function decodeEntities(s) {
  return String(s || '')
    .replace(/&amp;/g, '&')
    .replace(/&#x([0-9a-f]+);/gi, function (_, h) { return String.fromCharCode(parseInt(h, 16)); })
    .replace(/&#(\d+);/g, function (_, n) { return String.fromCharCode(+n); });
}

function socialUrl(kind, raw) {
  var text = decodeEntities(String(raw || '').trim());
  if (!text) return '';
  var host = kind === 'instagram' ? 'instagram.com' : kind === 'facebook' ? 'facebook.com' : kind === 'tiktok' ? 'tiktok.com' : '';
  if (!host) return '';
  var handle = '';
  var onHost = text.toLowerCase().indexOf(host) >= 0;
  if (onHost || /^https?:|^\/\//i.test(text)) {
    if (!onHost) return '';
    var match = text.match(new RegExp(host.replace('.', '\\.') + '\\/(?:@)?([^/?#]+)', 'i'));
    if (!match) return '';
    try { handle = decodeURIComponent(match[1]); } catch (e) { handle = match[1]; }
  } else {
    handle = text.replace(/^@/, '');
  }
  handle = handle.replace(/\/$/, '').trim();
  if (!/^[A-Za-z0-9._-]{2,50}$/.test(handle)) return '';
  if (/\.(php|html?|js|png|jpe?g|gif|svg|ico|css|json)$/i.test(handle)) return '';
  if (/^(sharer|share|dialog|plugins|pages|watch|explore|accounts|reel|reels|stories|login|home|intent|https|http|www)$/i.test(handle)) return '';
  if (kind === 'instagram') return 'https://www.instagram.com/' + handle + '/';
  if (kind === 'facebook') return 'https://www.facebook.com/' + handle + '/';
  if (kind === 'tiktok') return 'https://www.tiktok.com/@' + handle;
  return '';
}

function applyOsmSocials(p, tags) {
  if (!tags) return;
  var ig = socialUrl('instagram', tags['contact:instagram'] || tags.instagram);
  var fb = socialUrl('facebook', tags['contact:facebook'] || tags.facebook);
  var tt = socialUrl('tiktok', tags['contact:tiktok'] || tags.tiktok);
  if (ig && !p.instagram && !p.instagramUrl) p.instagram = ig;
  if (fb && !p.facebook) p.facebook = fb;
  if (tt && !p.tiktok) p.tiktok = tt;
  var menu = tags['website:menu'] || tags['contact:website:menu'] || '';
  if (menu && !p.hh_menu && !p.menu) p.hh_menu = menu;
}

function findNear(list, p) {
  var name = loose(p.name);
  for (var i = 0; i < list.length; i++) {
    var other = list[i];
    if (typeof other.lat !== 'number' || typeof p.lat !== 'number') continue;
    if (haversine(p.lat, p.lng, other.lat, other.lng) >= 40) continue;
    var on = loose(other.name);
    if (on === name) return other;
    var shorter = on.length <= name.length ? on : name;
    var longer = on.length <= name.length ? name : on;
    if (shorter.length >= 8 && longer.indexOf(shorter) >= 0) return other;
  }
  return null;
}

function fetchText(url, redirects) {
  return new Promise(function (resolve) {
    if (!/^https?:/i.test(url)) { resolve(''); return; }
    var settled = false;
    function finish(text) {
      if (settled) return;
      settled = true;
      resolve(text || '');
    }
    var lib = url.indexOf('https:') === 0 ? https : http;
    var req;
    try {
      req = lib.get(url, {
        headers: { 'User-Agent': UA, Accept: 'text/html,application/xhtml+xml' },
        timeout: 8000
      }, function (res) {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && redirects < 3) {
          res.resume();
          try {
            var next = new URL(res.headers.location, url).href;
            fetchText(next, redirects + 1).then(finish, function () { finish(''); });
          } catch (err) { finish(''); }
          return;
        }
        if (res.statusCode !== 200) {
          res.resume();
          finish('');
          return;
        }
        var chunks = [];
        var size = 0;
        res.on('data', function (c) {
          size += c.length;
          if (size < 160000) chunks.push(c);
          else res.destroy();
        });
        res.on('end', function () { finish(Buffer.concat(chunks).toString('utf8')); });
        res.on('error', function () { finish(Buffer.concat(chunks).toString('utf8')); });
        res.on('close', function () { finish(Buffer.concat(chunks).toString('utf8')); });
      });
    } catch (err) {
      finish('');
      return;
    }
    req.on('error', function () { finish(''); });
    req.setTimeout(8000, function () { req.destroy(); });
    setTimeout(function () { finish(''); }, 12000);
  });
}

function linksFromHtml(html, pageUrl) {
  var found = {};
  if (!html) return found;
  var hrefs = html.match(/href\s*=\s*["'][^"']+["']/gi) || [];
  hrefs.forEach(function (raw) {
    var href = decodeEntities(raw.replace(/^href\s*=\s*["']/i, '').replace(/["']$/, ''));
    var abs = href;
    try { abs = new URL(href, pageUrl).href; } catch (e) { return; }
    var ig = socialUrl('instagram', abs);
    var fb = socialUrl('facebook', abs);
    var tt = socialUrl('tiktok', abs);
    if (ig) found.instagram = found.instagram || ig;
    if (fb) found.facebook = found.facebook || fb;
    if (tt) found.tiktok = found.tiktok || tt;
    if (/\/menu\b|menu\.pdf|happy-?hour|happyhour/i.test(abs) && !/instagram|facebook|tiktok|google\./i.test(abs)) {
      if (/happy-?hour|happyhour/i.test(abs)) found.happyHourUrl = found.happyHourUrl || abs;
      else found.menu = found.menu || abs;
    }
  });
  return found;
}

function applyFound(p, found) {
  if (!found) return;
  if (found.instagram && !p.instagram && !p.instagramUrl) p.instagram = found.instagram;
  if (found.facebook && !p.facebook) p.facebook = found.facebook;
  if (found.tiktok && !p.tiktok) p.tiktok = found.tiktok;
  if (found.menu && !p.hh_menu && !p.menu) p.hh_menu = found.menu;
  if (found.happyHourUrl && !p.happyHourUrl) p.happyHourUrl = found.happyHourUrl;
}

async function mapPool(items, limit, worker) {
  var i = 0;
  var running = [];
  function next() {
    if (i >= items.length) return Promise.resolve();
    var item = items[i++];
    return worker(item).then(next);
  }
  for (var n = 0; n < limit && n < items.length; n++) running.push(next());
  await Promise.all(running);
}

async function main() {
  var osm = loadOsm();
  var catalogs = {};
  Object.keys(FILES).forEach(function (kind) {
    catalogs[kind] = JSON.parse(fs.readFileSync(FILES[kind], 'utf8'));
  });
  var usedIds = {};
  Object.keys(catalogs).forEach(function (kind) {
    catalogs[kind].forEach(function (p) { if (p.id) usedIds[p.id] = true; });
  });

  var pendingRecords = 0;
  Object.keys(catalogs).forEach(function (kind) {
    catalogs[kind].forEach(function (p) {
      if (p.instagram && !socialUrl('instagram', p.instagram)) p.instagram = '';
      if (p.instagramUrl && !socialUrl('instagram', p.instagramUrl)) p.instagramUrl = '';
      if (p.facebook && !socialUrl('facebook', p.facebook)) p.facebook = '';
      if (p.tiktok && !socialUrl('tiktok', p.tiktok)) p.tiktok = '';
      if (p.happyHourUrl) p.happyHourUrl = decodeEntities(p.happyHourUrl);
      if (p.hh_menu) p.hh_menu = decodeEntities(p.hh_menu);
      var tags = osm[p.osmId] || null;
      applyOsmSocials(p, tags);
      var discovered = p.verified === '2026-11-29' && p.source;
      if (discovered) {
        p.review = 'pending';
        if (!p.reviewId) p.reviewId = reviewId(p);
        pendingRecords += 1;
      }
    });
  });

  var twins = 0;
  ['coffee', 'drinks'].forEach(function (kind) {
    catalogs[kind].forEach(function (p) {
      var tags = osm[p.osmId] || null;
      if (!servesFood(tags, p, kind)) return;
      if (findNear(catalogs.food, p)) return;
      var copy = JSON.parse(JSON.stringify(p));
      var id = slug(p.name);
      if (usedIds[id]) id = slug(p.name) + '-food';
      var n = 2;
      while (usedIds[id]) {
        id = slug(p.name) + '-food-' + n;
        n += 1;
      }
      copy.id = id;
      usedIds[id] = true;
      catalogs.food.push(copy);
      twins += 1;
    });
  });

  var siteCache = {};
  if (fs.existsSync(SITE_CACHE)) siteCache = JSON.parse(fs.readFileSync(SITE_CACHE, 'utf8'));
  var urls = {};
  Object.keys(catalogs).forEach(function (kind) {
    catalogs[kind].forEach(function (p) {
      if (p.review !== 'pending' || !p.website) return;
      if (/instagram\.com|facebook\.com|tiktok\.com/i.test(p.website)) return;
      urls[p.website] = true;
    });
  });
  var todo = Object.keys(urls).filter(function (url) { return !siteCache[url]; });
  console.log('pending records', pendingRecords, 'food twins', twins, 'sites to fetch', todo.length, 'cached', Object.keys(siteCache).length);
  var done = 0;
  await mapPool(todo, 6, async function (url) {
    var html = '';
    try { html = await fetchText(url, 0); } catch (err) { html = ''; }
    siteCache[url] = linksFromHtml(html, url);
    done += 1;
    if (done % 10 === 0 || done === todo.length) {
      fs.writeFileSync(SITE_CACHE, JSON.stringify(siteCache));
      console.log('sites', done + '/' + todo.length);
    }
  });
  fs.writeFileSync(SITE_CACHE, JSON.stringify(siteCache));

  var withSocial = 0;
  var withMenu = 0;
  var withHh = 0;
  Object.keys(catalogs).forEach(function (kind) {
    catalogs[kind].forEach(function (p) {
      if (p.website && siteCache[p.website]) applyFound(p, siteCache[p.website]);
    });
  });
  // A cafe menu discovered on the website earns a Food twin too.
  catalogs.coffee.forEach(function (p) {
    if (!p.hh_menu && !p.menu) return;
    if (findNear(catalogs.food, p)) return;
    var copy = JSON.parse(JSON.stringify(p));
    var id = slug(p.name) + '-food';
    var n = 2;
    while (usedIds[id]) { id = slug(p.name) + '-food-' + n; n += 1; }
    copy.id = id;
    usedIds[id] = true;
    catalogs.food.push(copy);
    twins += 1;
  });

  var stopToken = {
    coffee: 1, cafe: 1, shop: 1, shops: 1, house: 1, south: 1, north: 1, east: 1, west: 1,
    street: 1, philadelphia: 1, philly: 1, center: 1, market: 1, square: 1, village: 1,
    bros: 1, brothers: 1, roasters: 1, roaster: 1, bar: 1, bars: 1, restaurant: 1,
    kitchen: 1, grill: 1, tavern: 1, room: 1, rooms: 1, city: 1, brewery: 1, brewing: 1,
    company: 1, food: 1, drink: 1, drinks: 1, wine: 1, beer: 1, taproom: 1, pizza: 1,
    sushi: 1, place: 1, local: 1, fresh: 1, little: 1
  };
  function distinctiveTokens(name) {
    var seen = {};
    loose(name).split(' ').forEach(function (t) {
      if (t.length >= 5 && !stopToken[t]) seen[t] = true;
    });
    return Object.keys(seen);
  }
  function sharesPlace(a, b) {
    var other = {};
    distinctiveTokens(b.name).forEach(function (t) { other[t] = true; });
    return distinctiveTokens(a.name).some(function (t) { return other[t]; });
  }
  var live = [];
  Object.keys(catalogs).forEach(function (kind) {
    catalogs[kind].forEach(function (p) { if (p.review !== 'pending') live.push(p); });
  });
  var absorbedIds = {};
  var absorbed = 0;
  Object.keys(catalogs).forEach(function (kind) {
    catalogs[kind].forEach(function (p) {
      if (p.review !== 'pending' || typeof p.lat !== 'number') return;
      var match = null;
      for (var i = 0; i < live.length; i++) {
        var other = live[i];
        if (typeof other.lat !== 'number') continue;
        if (haversine(p.lat, p.lng, other.lat, other.lng) > 40) continue;
        if (!sharesPlace(p, other)) continue;
        match = other;
        break;
      }
      if (!match) return;
      ['instagram', 'instagramUrl', 'facebook', 'tiktok', 'hh_menu', 'menu', 'happyHourUrl', 'phone', 'website', 'cuisine', 'osmId'].forEach(function (field) {
        if (p[field] && !match[field]) match[field] = p[field];
      });
      if (!match.hours && p.hours) match.hours = p.hours;
      absorbedIds[p.reviewId || reviewId(p)] = true;
      absorbed += 1;
    });
  });
  Object.keys(catalogs).forEach(function (kind) {
    catalogs[kind] = catalogs[kind].filter(function (p) {
      if (p.review !== 'pending') return true;
      return !absorbedIds[p.reviewId || reviewId(p)];
    });
  });
  console.log('absorbed into existing places', Object.keys(absorbedIds).length, 'rows', absorbed);

  Object.keys(FILES).forEach(function (kind) {
    fs.writeFileSync(FILES[kind], JSON.stringify(catalogs[kind], null, 2) + '\n');
  });

  var seen = {};
  var byCat = { food: 0, coffee: 0, drinks: 0, places: 0 };
  Object.keys(catalogs).forEach(function (kind) {
    catalogs[kind].forEach(function (p) {
      if (p.review !== 'pending') return;
      var id = p.reviewId || reviewId(p);
      if (!seen[id]) {
        seen[id] = { food: false, coffee: false, drinks: false, social: false, menu: false, hh: false };
        byCat.places += 1;
      }
      seen[id][kind] = true;
      if (p.instagram || p.instagramUrl || p.facebook || p.tiktok) seen[id].social = true;
      if (p.hh_menu || p.menu) seen[id].menu = true;
      if (p.happyHourUrl || (p.schedule && Object.keys(p.schedule).length) || /happy hour/i.test(p.hoursNote || '')) seen[id].hh = true;
    });
  });
  Object.keys(seen).forEach(function (id) {
    if (seen[id].food) byCat.food += 1;
    if (seen[id].coffee) byCat.coffee += 1;
    if (seen[id].drinks) byCat.drinks += 1;
    if (seen[id].social) withSocial += 1;
    if (seen[id].menu) withMenu += 1;
    if (seen[id].hh) withHh += 1;
  });
  console.log(JSON.stringify({ twins: twins, pendingPlaces: byCat.places, byCategory: byCat, withSocial: withSocial, withMenu: withMenu, withHappyHour: withHh }, null, 2));
}

main().catch(function (err) {
  console.error(err);
  process.exit(1);
});
