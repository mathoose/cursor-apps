#!/usr/bin/env node
'use strict';
/**
 * Exhaustive central-Philly place sweep.
 *
 * Tiles the box from Girard Ave to Snyder Ave and the Schuylkill to the Delaware
 * (~400 m) and asks OpenStreetMap Overpass for every tile. A Google Places key
 * is not configured (GOOGLE_PLACES_API_KEY), and Nearby Search is billed, so
 * this does not call it. The second source is Open Brewery DB, which needs no
 * key. Jaxx Steaks Taproom is not in OSM; it is added from its official site
 * with the pin on the OSM address for 242 Wharton St.
 *
 *   node coffee-drinks-map/sweep-central-philly.js
 *   node coffee-drinks-map/sweep-central-philly.js --from-cache
 *
 * Raw tile responses stay in sweep-cache/ (gitignored) so a run can resume.
 */
const fs = require('fs');
const path = require('path');
const https = require('https');

const ROOT = path.join(__dirname);
const CACHE = path.join(ROOT, 'sweep-cache');
const SOUTH = 39.921;
const NORTH = 39.972;
const WEST = -75.19;
const EAST = -75.133;
const TILE_M = 400;
const DEDUPE_M = 40;
const VERIFIED = '2026-11-29';
const UA = 'cursor-apps-philly-sweep/1.0 (https://github.com/mathoose/cursor-apps)';
const OVERPASS = [
  'https://overpass.openstreetmap.fr/api/interpreter',
  'https://overpass-api.de/api/interpreter'
];
const DAY_ORDER = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const DAY_FROM = { mo: 'Monday', tu: 'Tuesday', we: 'Wednesday', th: 'Thursday', fr: 'Friday', sa: 'Saturday', su: 'Sunday' };
const FILES = {
  coffee: path.join(ROOT, 'coffee.json'),
  food: path.join(ROOT, 'food.json'),
  drinks: path.join(ROOT, 'drinks.json')
};

/* Official site, 2026-11-29: open daily 11:00 AM to midnight. Kitchen closes at 10:00 PM.
   Pin is the OSM house at 242 Wharton St (Nominatim way/789350219). */
const EXTRAS = [{
  name: 'Jaxx Steaks Taproom',
  catalogs: ['food', 'drinks'],
  address: '242 Wharton St, Philadelphia, PA 19147',
  neighborhood: 'Pennsport',
  lat: 39.9316086,
  lng: -75.1489618,
  phone: '+1 215-336-1308',
  website: 'https://www.jaxxsteaktaproom.com/',
  menu: 'https://www.jaxxsteaktaproom.com/menu',
  cuisine: 'Cheesesteaks',
  hoursRaw: 'Mo-Su 11:00-24:00',
  hoursNote: 'Kitchen closes at 10:00 PM. Hours from jaxxsteaktaproom.com.',
  source: 'official-site',
  osmId: ''
}];

const SPOTS = [
  'Jaxx', 'Rebel', 'Vernick', 'New Deck', 'Prohibition', 'Zahav', 'Suraya',
  "Monk's", 'Village Whiskey', 'Standard Tap', 'Federal Donuts', 'Bloomsday',
  'Royal Boucherie', 'Beddia', 'Hungry Pigeon', "John's Roast Pork", 'Triangle Tavern',
  'Capriccio', 'Good Karma', 'Rival Bros', 'La Colombe', 'Elwood'
];

const HOOD_BOXES = [
  ['Pennsport', 39.925, 39.940, -75.155, -75.140],
  ['Queen Village', 39.933, 39.944, -75.152, -75.140],
  ['Society Hill', 39.943, 39.950, -75.152, -75.142],
  ['Bella Vista', 39.934, 39.945, -75.168, -75.152],
  ['East Passyunk', 39.921, 39.938, -75.172, -75.155],
  ['Whitman', 39.921, 39.929, -75.160, -75.145],
  ['Graduate Hospital', 39.940, 39.948, -75.182, -75.166],
  ['Rittenhouse', 39.944, 39.955, -75.185, -75.168],
  ['Fitler Square', 39.948, 39.956, -75.185, -75.178],
  ['Old City', 39.948, 39.956, -75.150, -75.140],
  ['Northern Liberties', 39.960, 39.972, -75.148, -75.133],
  ['Fairmount', 39.962, 39.972, -75.190, -75.168],
  ['Spring Garden', 39.958, 39.966, -75.175, -75.155],
  ['Washington Square West', 39.944, 39.950, -75.162, -75.152],
  ['Center City', 39.948, 39.960, -75.175, -75.150]
];

function sleep(ms) {
  return new Promise(function (resolve) { setTimeout(resolve, ms); });
}

function haversine(lat1, lng1, lat2, lng2) {
  var R = 6371000;
  var toRad = Math.PI / 180;
  var dLat = (lat2 - lat1) * toRad;
  var dLng = (lng2 - lng1) * toRad;
  var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * toRad) * Math.cos(lat2 * toRad) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

function inBox(lat, lng) {
  return lat >= SOUTH && lat <= NORTH && lng >= WEST && lng <= EAST;
}

function normName(s) {
  return String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, ' ')
    .replace(/\b(the|a|an|and)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function namesMatch(a, b) {
  if (!a || !b) return false;
  if (a === b) return true;
  var shorter = a.length <= b.length ? a : b;
  var longer = a.length <= b.length ? b : a;
  return shorter.length >= 10 && longer.indexOf(shorter) >= 0;
}

function slug(name) {
  return String(name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 52);
}

function toMinutes(hhmm) {
  var parts = String(hhmm).trim().split(':');
  var h = parseInt(parts[0], 10);
  var m = parseInt(parts[1], 10) || 0;
  if (h === 24) return 24 * 60;
  return h * 60 + m;
}

function intervalMinutes(a, b) {
  var s = toMinutes(a);
  var e = toMinutes(b);
  if (e <= s) e += 1440;
  return e - s;
}

function fmt12(hhmm) {
  var mins = toMinutes(hhmm);
  if (mins === 24 * 60) mins = 0;
  var h = Math.floor(mins / 60);
  var m = mins % 60;
  var ap = h >= 12 ? 'PM' : 'AM';
  var h12 = h % 12 || 12;
  return h12 + ':' + String(m).padStart(2, '0') + ' ' + ap;
}

function expandDays(spec) {
  var days = [];
  String(spec || '').split(',').forEach(function (part) {
    part = part.trim();
    if (!part || /^(ph|sh)$/i.test(part)) return;
    var range = part.split('-').map(function (s) { return s.trim().toLowerCase(); });
    var a = DAY_FROM[range[0]];
    if (!a) return;
    if (range.length === 1 || !DAY_FROM[range[1]]) {
      days.push(a);
      return;
    }
    var i = DAY_ORDER.indexOf(a);
    var j = DAY_ORDER.indexOf(DAY_FROM[range[1]]);
    var guard = 0;
    while (guard < 8) {
      days.push(DAY_ORDER[i]);
      if (i === j) break;
      i = (i + 1) % 7;
      guard += 1;
    }
  });
  return days;
}

function parseOpeningHours(raw) {
  var text = String(raw || '').trim();
  if (!text) return null;
  if (/^(closed|off)$/i.test(text)) return { closed: true, hours: {}, partial: false };
  var hours = {};
  var partial = false;
  if (/^24\s*\/\s*7$/.test(text)) {
    DAY_ORDER.forEach(function (d) { hours[d] = { open: '12:00 AM', close: '12:00 AM' }; });
    return { hours: hours, partial: false };
  }
  text.split(';').forEach(function (rule) {
    rule = rule.trim();
    if (!rule || /^(ph|sh)\b/i.test(rule)) {
      partial = true;
      return;
    }
    var daysPart = '';
    var timePart = rule;
    var m = rule.match(/^([A-Za-z]{2}(?:\s*-\s*[A-Za-z]{2})?(?:\s*,\s*[A-Za-z]{2}(?:\s*-\s*[A-Za-z]{2})?)*)\s+(\d{1,2}:\d{2}\s*-\s*\d{1,2}:\d{2}.*)$/);
    if (m) {
      daysPart = m[1];
      timePart = m[2];
    } else if (/^off$/i.test(rule) || /^closed$/i.test(rule)) {
      return;
    } else if (!/^\d{1,2}:\d{2}\s*-/.test(rule)) {
      partial = true;
      return;
    }
    if (/^off$/i.test(timePart) || /^closed$/i.test(timePart)) return;
    var ranges = timePart.split(',').map(function (s) { return s.trim(); }).filter(function (s) {
      return /^\d{1,2}:\d{2}\s*-\s*\d{1,2}:\d{2}$/.test(s);
    });
    if (!ranges.length) {
      partial = true;
      return;
    }
    if (ranges.length > 1) partial = true;
    var best = null;
    var bestLen = -1;
    ranges.forEach(function (r) {
      var bits = r.split('-').map(function (s) { return s.trim(); });
      var len = intervalMinutes(bits[0], bits[1]);
      if (len > bestLen) {
        bestLen = len;
        best = bits;
      }
    });
    var days = daysPart ? expandDays(daysPart) : DAY_ORDER.slice();
    if (!days.length) {
      partial = true;
      return;
    }
    days.forEach(function (d) {
      if (hours[d]) {
        partial = true;
        return;
      }
      hours[d] = { open: fmt12(best[0]), close: fmt12(best[1]) };
    });
  });
  if (!Object.keys(hours).length) return null;
  return { hours: hours, partial: partial };
}

function assertHours() {
  var a = parseOpeningHours('Mo-Fr 08:00-16:00');
  if (!a || a.hours.Monday.open !== '8:00 AM' || a.hours.Monday.close !== '4:00 PM' || a.hours.Saturday) {
    throw new Error('weekday hours failed ' + JSON.stringify(a));
  }
  var b = parseOpeningHours('Mo-Su 11:00-24:00');
  if (!b || b.hours.Sunday.close !== '12:00 AM' || !b.hours.Wednesday) throw new Error('daily hours failed');
  var c = parseOpeningHours('24/7');
  if (!c || c.hours.Friday.open !== '12:00 AM') throw new Error('24/7 failed');
  var d = parseOpeningHours('Mo-Fr 11:00-15:00,17:00-22:00');
  if (!d || !d.partial || d.hours.Monday.open !== '5:00 PM') throw new Error('split shift failed ' + JSON.stringify(d));
  var e = parseOpeningHours('Fr-Sa 16:00-02:00');
  if (!e || e.hours.Friday.close !== '2:00 AM' || e.hours.Monday) throw new Error('overnight failed');
}

function tiles() {
  var mid = (SOUTH + NORTH) / 2;
  var dLat = TILE_M / 111320;
  var dLng = TILE_M / (111320 * Math.cos(mid * Math.PI / 180));
  var out = [];
  for (var s = SOUTH; s < NORTH - 1e-9; s += dLat) {
    for (var w = WEST; w < EAST - 1e-9; w += dLng) {
      out.push({
        south: Math.round(s * 1e6) / 1e6,
        west: Math.round(w * 1e6) / 1e6,
        north: Math.round(Math.min(s + dLat, NORTH) * 1e6) / 1e6,
        east: Math.round(Math.min(w + dLng, EAST) * 1e6) / 1e6
      });
    }
  }
  return out;
}

function fetchBuffer(url, options) {
  options = options || {};
  return new Promise(function (resolve, reject) {
    var u = new URL(url);
    var req = https.request({
      method: options.method || 'GET',
      hostname: u.hostname,
      path: u.pathname + u.search,
      headers: Object.assign({ 'User-Agent': UA, Accept: 'application/json' }, options.headers || {})
    }, function (res) {
      var chunks = [];
      res.on('data', function (c) { chunks.push(c); });
      res.on('end', function () {
        resolve({ status: res.statusCode, body: Buffer.concat(chunks).toString('utf8') });
      });
    });
    req.on('error', reject);
    req.setTimeout(55000, function () { req.destroy(new Error('timeout')); });
    if (options.body) req.write(options.body);
    req.end();
  });
}

function overpassQuery(box) {
  var b = box.south + ',' + box.west + ',' + box.north + ',' + box.east;
  return '[out:json][timeout:40];(' +
    'node["amenity"~"^(restaurant|cafe|bar|pub|fast_food|biergarten|ice_cream)$"]["name"](' + b + ');' +
    'way["amenity"~"^(restaurant|cafe|bar|pub|fast_food|biergarten|ice_cream)$"]["name"](' + b + ');' +
    'relation["amenity"~"^(restaurant|cafe|bar|pub|fast_food|biergarten|ice_cream)$"]["name"](' + b + ');' +
    'node["craft"="brewery"]["name"](' + b + ');' +
    'way["craft"="brewery"]["name"](' + b + ');' +
    'node["shop"="coffee"]["name"](' + b + ');' +
    'way["shop"="coffee"]["name"](' + b + ');' +
    ');out center tags;';
}

async function overpass(box) {
  var body = 'data=' + encodeURIComponent(overpassQuery(box));
  var lastErr = 'no response';
  for (var attempt = 0; attempt < 5; attempt++) {
    var endpoint = OVERPASS[attempt % OVERPASS.length];
    try {
      var res = await fetchBuffer(endpoint, {
        method: 'POST',
        body: body,
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Content-Length': Buffer.byteLength(body) }
      });
      if (res.status === 200 && res.body.trim().charAt(0) === '{') {
        var data = JSON.parse(res.body);
        if (data && Array.isArray(data.elements)) return data.elements;
      }
      lastErr = endpoint + ' ' + res.status + ' ' + res.body.slice(0, 120).replace(/\s+/g, ' ');
    } catch (err) {
      lastErr = err.message;
    }
    await sleep(1500 * Math.pow(2, attempt));
  }
  throw new Error(lastErr);
}

function elementLatLng(el) {
  if (typeof el.lat === 'number') return { lat: el.lat, lng: el.lon };
  if (el.center && typeof el.center.lat === 'number') return { lat: el.center.lat, lng: el.center.lon };
  return null;
}

function tagCount(tags) {
  return Object.keys(tags || {}).length;
}

function foodCuisine(tags) {
  var drinkOnly = { coffee: 1, tea: 1, cafe: 1, espresso: 1, coffee_shop: 1, bubble_tea: 1, juice: 1, smoothie: 1, beer: 1, wine: 1, cocktail: 1, cocktails: 1, drinks: 1, drink: 1, boba: 1 };
  return String(tags.cuisine || '').toLowerCase().split(/[;,|]/).some(function (part) {
    var token = part.trim().replace(/\s+/g, '_');
    return token && !drinkOnly[token];
  });
}

function catalogsFor(tags) {
  var amenity = tags.amenity || '';
  var out = {};
  var foodish = tags.food === 'yes' || tags.breakfast === 'yes' || tags.lunch === 'yes' || foodCuisine(tags);
  if (amenity === 'cafe' || tags.shop === 'coffee') out.coffee = true;
  if (amenity === 'bar' || amenity === 'pub' || amenity === 'biergarten' || tags.craft === 'brewery' || tags.brewery === 'yes') out.drinks = true;
  if (amenity === 'restaurant' || amenity === 'fast_food' || amenity === 'ice_cream') out.food = true;
  if (out.drinks && foodish) out.food = true;
  if (out.coffee && (foodish || tags['website:menu'] || tags['contact:website:menu'])) out.food = true;
  if (out.food && (tags.bar === 'yes' || tags.pub === 'yes')) out.drinks = true;
  return Object.keys(out);
}

function addressFrom(tags) {
  var line = [tags['addr:housenumber'], tags['addr:street']].filter(Boolean).join(' ');
  if (!line && tags['addr:full']) line = tags['addr:full'];
  if (!line) return '';
  var city = tags['addr:city'] || 'Philadelphia';
  var state = tags['addr:state'] || 'PA';
  var zip = tags['addr:postcode'] || '';
  return (line + ', ' + city + ', ' + state + (zip ? ' ' + zip : '')).replace(/\s+/g, ' ').trim();
}

function priceFrom(tags) {
  var raw = tags.price_range || tags['payment:price_range'] || '';
  var m = String(raw).match(/\$+/);
  return m ? m[0] : '';
}

function cuisineFrom(tags) {
  var raw = tags.cuisine || '';
  if (!raw) return '';
  return raw.split(';')[0].replace(/_/g, ' ').replace(/\b\w/g, function (c) { return c.toUpperCase(); });
}

function recordFromOsm(el) {
  var tags = el.tags || {};
  if (tags.disused === 'yes' || tags.abandoned === 'yes' || tags.access === 'private') return null;
  if (/^(closed|off)$/i.test(tags.opening_hours || '')) return null;
  var ll = elementLatLng(el);
  if (!ll || !inBox(ll.lat, ll.lng)) return null;
  var name = String(tags.name || '').trim();
  if (!name) return null;
  var catalogs = catalogsFor(tags);
  if (!catalogs.length) return null;
  var parsed = parseOpeningHours(tags.opening_hours);
  var hours = parsed && !parsed.closed ? parsed.hours : null;
  var menu = tags['website:menu'] || tags['contact:website:menu'] || '';
  var website = tags.website || tags['contact:website'] || tags.url || '';
  return {
    name: name,
    catalogs: catalogs,
    address: addressFrom(tags),
    lat: ll.lat,
    lng: ll.lng,
    phone: tags.phone || tags['contact:phone'] || '',
    website: website,
    menu: menu,
    cuisine: cuisineFrom(tags),
    hours: hours,
    hoursNote: parsed && parsed.partial ? String(tags.opening_hours) : '',
    priceLevel: priceFrom(tags),
    source: 'osm',
    osmId: el.type + '/' + el.id,
    tags: tagCount(tags)
  };
}

function recordFromBrewery(b) {
  var lat = Number(b.latitude);
  var lng = Number(b.longitude);
  if (!isFinite(lat) || !isFinite(lng) || !inBox(lat, lng)) return null;
  if (b.brewery_type === 'closed' || b.brewery_type === 'planning') return null;
  var name = String(b.name || '').trim();
  if (!name) return null;
  var address = [b.street, b.city || 'Philadelphia', b.state || 'PA', b.postal_code].filter(Boolean).join(', ').replace(', ,', ',');
  return {
    name: name,
    catalogs: ['drinks'],
    address: address,
    lat: lat,
    lng: lng,
    phone: b.phone || '',
    website: b.website_url || '',
    menu: '',
    cuisine: 'Brewery',
    hours: null,
    hoursNote: '',
    priceLevel: '',
    source: 'openbrewerydb',
    osmId: '',
    tags: 1
  };
}

function recordFromExtra(extra) {
  var parsed = parseOpeningHours(extra.hoursRaw);
  return {
    name: extra.name,
    catalogs: extra.catalogs,
    address: extra.address,
    neighborhood: extra.neighborhood,
    lat: extra.lat,
    lng: extra.lng,
    phone: extra.phone || '',
    website: extra.website || '',
    menu: extra.menu || '',
    cuisine: extra.cuisine || '',
    hours: parsed && parsed.hours,
    hoursNote: extra.hoursNote || '',
    priceLevel: '',
    source: extra.source,
    osmId: extra.osmId || '',
    tags: 5
  };
}

function dedupeIncoming(list) {
  var kept = [];
  list.forEach(function (item) {
    var name = normName(item.name);
    var hit = null;
    for (var i = 0; i < kept.length; i++) {
      if (namesMatch(name, normName(kept[i].name)) && haversine(item.lat, item.lng, kept[i].lat, kept[i].lng) < DEDUPE_M) {
        hit = kept[i];
        break;
      }
    }
    if (!hit) {
      kept.push(item);
      return;
    }
    item.catalogs.forEach(function (c) {
      if (hit.catalogs.indexOf(c) < 0) hit.catalogs.push(c);
    });
    if ((item.tags || 0) > (hit.tags || 0)) {
      ['address', 'phone', 'website', 'menu', 'cuisine', 'hours', 'hoursNote', 'priceLevel', 'osmId', 'source'].forEach(function (k) {
        if (item[k] && !hit[k]) hit[k] = item[k];
      });
      if (item.hours && !hit.hours) hit.hours = item.hours;
    } else {
      ['address', 'phone', 'website', 'menu', 'cuisine', 'hours', 'hoursNote', 'priceLevel', 'osmId'].forEach(function (k) {
        if (item[k] && !hit[k]) hit[k] = item[k];
      });
    }
  });
  return kept;
}

function hasStructuredHours(hours) {
  if (!hours || typeof hours !== 'object') return false;
  return DAY_ORDER.some(function (d) {
    var h = hours[d];
    return h && h.open && h.close;
  });
}

function neighborhoodFor(lat, lng, anchors) {
  var best = null;
  var bestM = 450;
  anchors.forEach(function (a) {
    var m = haversine(lat, lng, a.lat, a.lng);
    if (m < bestM) {
      bestM = m;
      best = a.neighborhood;
    }
  });
  if (best) return best;
  for (var i = 0; i < HOOD_BOXES.length; i++) {
    var box = HOOD_BOXES[i];
    if (lat >= box[1] && lat <= box[2] && lng >= box[3] && lng <= box[4]) return box[0];
  }
  return '';
}

function fillEmpty(target, incoming) {
  if (!target.address && incoming.address) target.address = incoming.address;
  if (!target.phone && incoming.phone) target.phone = incoming.phone;
  if (!target.website && incoming.website) target.website = incoming.website;
  if (!target.hh_menu && incoming.menu && incoming.menu !== target.website) target.hh_menu = incoming.menu;
  if (!target.cuisine && incoming.cuisine) target.cuisine = incoming.cuisine;
  if (!target.priceLevel && incoming.priceLevel) target.priceLevel = incoming.priceLevel;
  if (!hasStructuredHours(target.hours) && incoming.hours) {
    target.hours = incoming.hours;
    if (!target.hoursSource) target.hoursSource = incoming.source === 'osm' ? 'osm' : incoming.source;
    if (!target.hoursNote && incoming.hoursNote) target.hoursNote = incoming.hoursNote;
  }
  if (!target.osmId && incoming.osmId) target.osmId = incoming.osmId;
  if (!target.osmVerified) target.osmVerified = VERIFIED;
}

function newPlace(incoming, neighborhood, usedIds) {
  var place = {
    name: incoming.name,
    id: slug(incoming.name),
    address: incoming.address || '',
    neighborhood: incoming.neighborhood || neighborhood || '',
    lat: Math.round(incoming.lat * 1e6) / 1e6,
    lng: Math.round(incoming.lng * 1e6) / 1e6
  };
  if (incoming.cuisine) place.cuisine = incoming.cuisine;
  if (incoming.phone) place.phone = incoming.phone;
  if (incoming.website) place.website = incoming.website;
  if (incoming.menu && incoming.menu !== incoming.website) place.hh_menu = incoming.menu;
  if (incoming.hours) {
    place.hours = incoming.hours;
    place.hoursSource = incoming.source === 'osm' ? 'osm' : incoming.source;
  }
  if (incoming.hoursNote) place.hoursNote = incoming.hoursNote;
  if (incoming.priceLevel) place.priceLevel = incoming.priceLevel;
  place.source = incoming.source;
  place.verified = VERIFIED;
  if (incoming.osmId) place.osmId = incoming.osmId;
  var id = place.id || 'place';
  var n = 2;
  while (usedIds[id]) {
    id = place.id + '-' + n;
    n += 1;
  }
  place.id = id;
  usedIds[id] = true;
  return place;
}

async function loadTiles(list, fromCache) {
  fs.mkdirSync(CACHE, { recursive: true });
  var elements = [];
  var tileStats = [];
  for (var i = 0; i < list.length; i++) {
    var box = list[i];
    var file = path.join(CACHE, 'tile-' + String(i).padStart(3, '0') + '.json');
    var els = null;
    if (fromCache && fs.existsSync(file)) {
      els = JSON.parse(fs.readFileSync(file, 'utf8'));
    } else if (fs.existsSync(file) && !process.argv.includes('--refresh')) {
      els = JSON.parse(fs.readFileSync(file, 'utf8'));
    } else {
      els = await overpass(box);
      fs.writeFileSync(file, JSON.stringify(els));
      await sleep(900);
    }
    elements = elements.concat(els);
    var centerLat = (box.south + box.north) / 2;
    var centerLng = (box.west + box.east) / 2;
    tileStats.push({
      i: i,
      n: els.length,
      lat: Math.round(centerLat * 1e5) / 1e5,
      lng: Math.round(centerLng * 1e5) / 1e5
    });
    if ((i + 1) % 10 === 0 || i === list.length - 1) {
      console.log('tiles ' + (i + 1) + '/' + list.length + ' elements ' + elements.length);
    }
  }
  return { elements: elements, tileStats: tileStats };
}

async function loadBreweries() {
  var cache = path.join(CACHE, 'breweries.json');
  if (fs.existsSync(cache) && !process.argv.includes('--refresh')) {
    return JSON.parse(fs.readFileSync(cache, 'utf8'));
  }
  var all = [];
  try {
    for (var page = 1; page <= 15; page++) {
      var url = 'https://api.openbrewerydb.org/v1/breweries?by_dist=39.9465,-75.1615&per_page=50&page=' + page;
      var res = await fetchBuffer(url);
      if (res.status !== 200 || res.body.trim().charAt(0) !== '[') {
        console.log('Open Brewery DB unavailable (' + res.status + '). Brewery craft tags from OSM are still included.');
        return all;
      }
      var rows = JSON.parse(res.body);
      if (!rows.length) break;
      all = all.concat(rows);
      var last = rows[rows.length - 1];
      if (last && haversine(39.9465, -75.1615, Number(last.latitude), Number(last.longitude)) > 12000) break;
      await sleep(400);
    }
  } catch (err) {
    console.log('Open Brewery DB unavailable (' + err.message + '). Brewery craft tags from OSM are still included.');
    return all;
  }
  if (all.length) fs.writeFileSync(cache, JSON.stringify(all));
  return all;
}

function mainCounts(catalogs) {
  var counts = {};
  Object.keys(catalogs).forEach(function (k) { counts[k] = catalogs[k].length; });
  return counts;
}

async function main() {
  assertHours();
  var boxes = tiles();
  console.log('tiles', boxes.length, 'box', SOUTH, WEST, NORTH, EAST);
  var fromCache = process.argv.includes('--from-cache');
  var loaded = await loadTiles(boxes, fromCache);
  var incoming = [];
  var skipped = 0;
  loaded.elements.forEach(function (el) {
    var rec = recordFromOsm(el);
    if (rec) incoming.push(rec);
    else skipped += 1;
  });
  var breweries = await loadBreweries();
  var breweryAdded = 0;
  breweries.forEach(function (b) {
    var rec = recordFromBrewery(b);
    if (rec) {
      incoming.push(rec);
      breweryAdded += 1;
    }
  });
  EXTRAS.forEach(function (extra) { incoming.push(recordFromExtra(extra)); });
  incoming = dedupeIncoming(incoming);
  console.log('osm elements', loaded.elements.length, 'kept', incoming.length, 'skipped', skipped, 'breweries in box', breweryAdded);

  var catalogs = {};
  var before = {};
  Object.keys(FILES).forEach(function (kind) {
    catalogs[kind] = JSON.parse(fs.readFileSync(FILES[kind], 'utf8'));
    before[kind] = catalogs[kind].length;
  });
  var anchors = [];
  Object.keys(catalogs).forEach(function (kind) {
    catalogs[kind].forEach(function (p) {
      if (p.neighborhood && typeof p.lat === 'number') {
        anchors.push({ lat: p.lat, lng: p.lng, neighborhood: p.neighborhood });
      }
    });
  });
  var usedIds = {};
  Object.keys(catalogs).forEach(function (kind) {
    catalogs[kind].forEach(function (p) { if (p.id) usedIds[p.id] = true; });
  });

  var matched = 0;
  var added = { coffee: 0, food: 0, drinks: 0 };
  incoming.forEach(function (item) {
    item.catalogs.forEach(function (kind) {
      var list = catalogs[kind];
      if (!list) return;
      var name = normName(item.name);
      var hit = null;
      for (var i = 0; i < list.length; i++) {
        var existing = list[i];
        if (typeof existing.lat !== 'number') continue;
        if (haversine(item.lat, item.lng, existing.lat, existing.lng) >= DEDUPE_M) continue;
        if (namesMatch(name, normName(existing.name))) {
          hit = existing;
          break;
        }
      }
      if (hit) {
        fillEmpty(hit, item);
        matched += 1;
        return;
      }
      list.push(newPlace(item, neighborhoodFor(item.lat, item.lng, anchors), usedIds));
      added[kind] += 1;
    });
  });

  Object.keys(FILES).forEach(function (kind) {
    fs.writeFileSync(FILES[kind], JSON.stringify(catalogs[kind], null, 2) + '\n');
  });

  var hoodCounts = {};
  var catCounts = { coffee: 0, food: 0, drinks: 0, withHours: 0, withPhone: 0, withMenu: 0, withPrice: 0 };
  var seen = {};
  Object.keys(catalogs).forEach(function (kind) {
    catalogs[kind].forEach(function (p) {
      if (!inBox(p.lat, p.lng)) return;
      var key = normName(p.name) + '@' + Math.round(p.lat * 2000) + ',' + Math.round(p.lng * 2000);
      if (seen[key]) return;
      seen[key] = true;
      catCounts[kind] += 1;
      var hood = p.neighborhood || 'Unknown';
      hoodCounts[hood] = (hoodCounts[hood] || 0) + 1;
      if (hasStructuredHours(p.hours)) catCounts.withHours += 1;
      if (p.phone) catCounts.withPhone += 1;
      if (p.hh_menu) catCounts.withMenu += 1;
      if (p.priceLevel) catCounts.withPrice += 1;
    });
  });

  var names = [];
  Object.keys(catalogs).forEach(function (kind) {
    catalogs[kind].forEach(function (p) { names.push(String(p.name || '').toLowerCase()); });
  });
  var spots = SPOTS.map(function (s) {
    var q = s.toLowerCase();
    return { name: s, found: names.some(function (n) { return n.indexOf(q) >= 0; }) };
  });
  var fringe = 0.004;
  var suspicious = loaded.tileStats.filter(function (t) {
    var inland = t.lat > SOUTH + fringe && t.lat < NORTH - fringe && t.lng > WEST + 0.01 && t.lng < EAST - 0.008;
    return inland && t.n < 2;
  });
  var report = {
    verified: VERIFIED,
    box: { south: SOUTH, north: NORTH, west: WEST, east: EAST },
    tileMeters: TILE_M,
    tileCount: boxes.length,
    sources: {
      osm: 'Overpass, tiled, amenity restaurant|cafe|bar|pub|fast_food|biergarten|ice_cream, craft=brewery, shop=coffee',
      openbrewerydb: 'https://api.openbrewerydb.org/v1/breweries by distance, no key',
      google: 'No GOOGLE_PLACES_API_KEY in the environment. Nearby Search is billed, so it was not called.',
      officialSite: 'Jaxx Steaks Taproom, jaxxsteaktaproom.com, pin from OSM address 242 Wharton St'
    },
    before: before,
    after: mainCounts(catalogs),
    added: added,
    fieldFills: matched,
    inBoxUnique: seenCount(seen),
    inBoxByCatalogFlag: catCounts,
    neighborhoods: hoodCounts,
    spots: spots,
    suspiciousTiles: suspicious,
    limits: [
      'OSM only knows places someone mapped. Jaxx was missing and was added from its website.',
      'City business licenses use the legal name, not the name on the door, so they were not imported.',
      'The app stores one open and close per day. When OSM lists a split shift, the longer stretch is stored and the full string is kept in hoursNote.',
      'Price level is stored only when OSM has a price_range tag.'
    ]
  };
  fs.writeFileSync(path.join(ROOT, 'sweep-report.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify({ before: before, after: report.after, added: added, spots: spots, suspicious: suspicious.length }, null, 2));
}

function seenCount(seen) {
  return Object.keys(seen).length;
}

main().catch(function (err) {
  console.error(err);
  process.exit(1);
});
