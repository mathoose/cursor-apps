#!/usr/bin/env node
'use strict';

/**
 * Rebuild 3d-print/test-results.json from a Sheets API read of
 * "Printer Settings & Test Log". Copies cells as written. Blank cells
 * stay empty strings. Does not fill in temperatures, speeds, or results.
 *
 * Usage:
 *   node 3d-print/sync-test-results.js <sheet-export.json> --synced-at YYYY-MM-DD
 *
 * The export is the Sheets values payload: { spreadsheetId, ranges: [{ sheet, content }] }
 * where content is CSV for the "Test Log" and "Printer Profiles" tabs.
 */

var fs = require('fs');
var path = require('path');

var DEFAULT_TESTS_FOLDER_URL = 'https://drive.google.com/drive/folders/1r4SllHrRMSqejXg4VDtJh0lkzexm8azh';
var DEFAULT_SHEET_ID = '1V82kEttkMTJf6YXFiqIA9vxWGfm8psxAWv2W5Flsz5g';

function usage() {
  console.error('Usage: node 3d-print/sync-test-results.js <sheet-export.json> --synced-at YYYY-MM-DD [--out 3d-print/test-results.json] [--tests-folder-url URL]');
  process.exit(1);
}

function argValue(flag) {
  var i = process.argv.indexOf(flag);
  if (i === -1) return '';
  return process.argv[i + 1] || '';
}

function parseCsv(text) {
  var rows = [];
  var row = [];
  var field = '';
  var inQuotes = false;
  var i;
  var c;

  for (i = 0; i < text.length; i++) {
    c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += c;
      }
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === ',') {
      row.push(field);
      field = '';
    } else if (c === '\n') {
      row.push(field);
      field = '';
      rows.push(row);
      row = [];
    } else if (c !== '\r') {
      field += c;
    }
  }
  if (field.length || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter(function (r) {
    return r.some(function (cell) { return String(cell).trim() !== ''; });
  });
}

function sheetByName(payload, name) {
  var ranges = payload.ranges || [];
  var found = null;
  ranges.forEach(function (range) {
    if (range.sheet === name) found = range;
  });
  if (!found) throw new Error('Missing sheet tab: ' + name);
  return parseCsv(found.content || '');
}

function headerIndex(headers) {
  var map = {};
  headers.forEach(function (header, index) {
    map[String(header).trim()] = index;
  });
  return map;
}

function cell(row, index, key) {
  if (index[key] == null) return '';
  var value = row[index[key]];
  return value == null ? '' : String(value).trim();
}

function statusFor(optimalResult, version) {
  if (!optimalResult) return 'pending';
  if (/\(earlier\)/i.test(version)) return 'earlier';
  return 'optimal';
}

var inputPath = process.argv[2];
if (!inputPath || inputPath.indexOf('--') === 0) usage();

var syncedAt = argValue('--synced-at');
if (!/^\d{4}-\d{2}-\d{2}$/.test(syncedAt)) {
  console.error('Pass --synced-at YYYY-MM-DD, the date the sheet was read. The script does not guess the sync date.');
  process.exit(1);
}

var testsFolderUrl = argValue('--tests-folder-url') || DEFAULT_TESTS_FOLDER_URL;
var outPath = argValue('--out') || path.join(__dirname, 'test-results.json');
var payload = JSON.parse(fs.readFileSync(inputPath, 'utf8'));
var sheetId = payload.spreadsheetId || DEFAULT_SHEET_ID;

var logRows = sheetByName(payload, 'Test Log');
if (!logRows.length) throw new Error('Test Log is empty');
var logHeader = headerIndex(logRows[0]);
['Date', 'Printer', 'Test', 'Version', 'Optimal result', 'Notes', 'Test files'].forEach(function (key) {
  if (logHeader[key] == null) throw new Error('Test Log is missing column: ' + key);
});

var tests = [];
logRows.slice(1).forEach(function (row) {
  var testName = cell(row, logHeader, 'Test');
  if (!testName) return;
  var version = cell(row, logHeader, 'Version');
  var optimalResult = cell(row, logHeader, 'Optimal result');
  tests.push({
    date: cell(row, logHeader, 'Date'),
    printer: cell(row, logHeader, 'Printer'),
    test: testName,
    version: version,
    filament: cell(row, logHeader, 'Filament (brand/type/color)'),
    nozzle: cell(row, logHeader, 'Nozzle'),
    layerHeight: cell(row, logHeader, 'Layer height'),
    keySettings: cell(row, logHeader, 'Key settings (speed/temp/cooling)'),
    result: cell(row, logHeader, 'Result'),
    optimalResult: optimalResult,
    notes: cell(row, logHeader, 'Notes'),
    testFiles: cell(row, logHeader, 'Test files'),
    status: statusFor(optimalResult, version)
  });
});

var profileRows = sheetByName(payload, 'Printer Profiles');
if (!profileRows.length) throw new Error('Printer Profiles is empty');
var profileHeader = headerIndex(profileRows[0]);
['Printer', 'Filament', 'Nozzle temp', 'Bed temp', 'Speed', 'Cooling', 'Retraction'].forEach(function (key) {
  if (profileHeader[key] == null) throw new Error('Printer Profiles is missing column: ' + key);
});

var profiles = [];
profileRows.slice(1).forEach(function (row) {
  var printer = cell(row, profileHeader, 'Printer');
  if (!printer) return;
  profiles.push({
    printer: printer,
    filament: cell(row, profileHeader, 'Filament'),
    nozzleTemp: cell(row, profileHeader, 'Nozzle temp'),
    bedTemp: cell(row, profileHeader, 'Bed temp'),
    speed: cell(row, profileHeader, 'Speed'),
    cooling: cell(row, profileHeader, 'Cooling'),
    retraction: cell(row, profileHeader, 'Retraction'),
    notes: cell(row, profileHeader, 'Notes')
  });
});

var doc = {
  syncedAt: syncedAt,
  sheetName: 'Printer Settings & Test Log',
  sheetId: sheetId,
  sheetUrl: 'https://docs.google.com/spreadsheets/d/' + sheetId + '/edit',
  testsFolderUrl: testsFolderUrl,
  profiles: profiles,
  tests: tests
};

fs.writeFileSync(outPath, JSON.stringify(doc, null, 2) + '\n');
var counts = { optimal: 0, earlier: 0, pending: 0 };
tests.forEach(function (test) { counts[test.status] += 1; });
console.log('Wrote ' + outPath);
console.log('tests: ' + tests.length + ' (optimal ' + counts.optimal + ', earlier ' + counts.earlier + ', pending ' + counts.pending + ')');
console.log('profiles: ' + profiles.length);

// Folder names with no URL in the sheet get their Drive link from test-folders.json.
var folderMap = {};
try {
  folderMap = JSON.parse(fs.readFileSync(path.join(__dirname, 'test-folders.json'), 'utf8')).folders || {};
} catch (e) {
  folderMap = {};
}
var unmapped = [];
tests.forEach(function (test) {
  test.testFiles.split(/\s+\|\s+/).forEach(function (part) {
    var name = part.trim();
    if (!name || /https?:\/\//.test(name)) return;
    if (!folderMap[name] && unmapped.indexOf(name) === -1) unmapped.push(name);
  });
});
if (unmapped.length) {
  console.log('No Drive link in test-folders.json for: ' + unmapped.join('; '));
  console.log('Those open the main Tests folder until a link is added.');
}
