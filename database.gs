// ============================================================
// Milk Bag Project — Online Database (Google Apps Script)
// ============================================================
// HOW TO INSTALL (5 steps):
//  1. Open your Google Sheet.
//  2. Extensions -> Apps Script.
//  3. Select ALL the code (Ctrl+A) and delete it.
//  4. Paste THIS entire file.
//  5. Save (Ctrl+S), then Deploy -> New deployment
//       Type: Web app
//       Execute as: Me
//       Who has access: Anyone
//     Click Deploy, approve, and copy the /exec URL.
//
// Send that /exec URL back so it can be put into the website.
//
// Test it any time by adding ?check=1 to the end of the URL.
// ============================================================

const SHEET_ID = '1JPaLoN_qOqOqMe6PvLAObRix219dhitMQXxUs5N7vS4';
const SHEET_NAME = 'Submissions';
const SITE_URL = 'https://throbbing-union-5621.soodulaganti.workers.dev/';

const HEADERS = [
  'Submission ID', 'Date & Time', 'Name', 'Number of Bags',
  'Affiliation', 'Role', 'Branch', 'Class / Grade & Section',
  'Pickup Type', 'Instagram'
];

function getSheet() {
  const ss = SpreadsheetApp.openById(SHEET_ID);
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) sheet = ss.insertSheet(SHEET_NAME);

  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    const head = sheet.getRange(1, 1, 1, HEADERS.length);
    head.setFontWeight('bold');
    head.setBackground('#2563eb');
    head.setFontColor('#ffffff');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function appendRow(data) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const sheet = getSheet();

    // Avoid saving the exact same submission twice.
    const id = String(data.id || '');
    if (id) {
      const lastRow = sheet.getLastRow();
      if (lastRow > 1) {
        const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
        for (let i = 0; i < ids.length; i++) {
          if (String(ids[i][0]) === id) return;
        }
      }
    }

    sheet.appendRow([
      id,
      data.submittedAt || new Date().toLocaleString(),
      data.name || '',
      data.bags || '',
      data.affiliation || '',
      data.role || '',
      data.branch || '',
      data.className || '',
      data.pickupType || '',
      data.instagram || '@milkpackproject'
    ]);
  } finally {
    lock.releaseLock();
  }
}

// Fallback confirmation page (only shown if a browser refuses the normal
// background request and the form had to do a real page load).
function confirmationPage() {
  const back = SITE_URL + '?saved=1#pledge';
  return '<!DOCTYPE html><html><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<title>Pledge saved</title></head>' +
    '<body style="margin:0;font-family:system-ui,-apple-system,Segoe UI,sans-serif;' +
    'background:#eef4ff;color:#1e293b;text-align:center;padding:48px 24px">' +
    '<div style="font-size:60px;line-height:1">&#127881;</div>' +
    '<h1 style="color:#1d4ed8;margin:16px 0 8px;font-size:1.6rem">You&#39;re officially part of the project!</h1>' +
    '<p style="margin:0 0 26px;color:#475569;max-width:400px;margin-left:auto;margin-right:auto">' +
    'Your pledge was saved to the online database.</p>' +
    '<a href="' + back + '" style="display:inline-block;padding:14px 30px;border-radius:999px;' +
    'background:#2563eb;color:#fff;text-decoration:none;font-weight:700">Back to Milk Bag Project</a>' +
    '<script>try{window.top.location.replace(' + JSON.stringify(back) + ');}catch(e){}<\/script>' +
    '</body></html>';
}

function doGet(e) {
  const p = (e && e.parameter) ? e.parameter : {};

  // A submission arrives here.
  if (p.id) {
    appendRow(p);

    // The site asks for JSON when it saves in the background, so it can show
    // the success box without leaving the page.
    if (p.json === '1') {
      return ContentService
        .createTextOutput(JSON.stringify({ status: 'ok', id: p.id }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    // Otherwise this was a real page load - show the confirmation page.
    return HtmlService.createHtmlOutput(confirmationPage()).setTitle('Pledge saved');
  }

  // Verification endpoint: /exec?check=1
  if (p.check === '1') {
    const ss = SpreadsheetApp.openById(SHEET_ID);
    const sheet = getSheet();
    const lastRow = sheet.getLastRow();
    const rows = [];
    if (lastRow > 1) {
      const data = sheet.getRange(2, 1, lastRow - 1, HEADERS.length).getValues();
      for (let i = 0; i < data.length; i++) {
        rows.push(data[i][0] + ' | ' + data[i][2] + ' | ' + data[i][3] + ' bags');
      }
    }
    return ContentService
      .createTextOutput(JSON.stringify({
        status: 'ok',
        totalRows: lastRow - 1,
        rows: rows,
        spreadsheetUrl: ss.getUrl(),
        sheetName: sheet.getName(),
        sheetId: sheet.getSheetId()
      }))
      .setMimeType(ContentService.MimeType.JSON);
  }

  return ContentService
    .createTextOutput('Milk Bag Project database is running. Add ?check=1 to see saved rows.')
    .setMimeType(ContentService.MimeType.TEXT);
}

function doPost(e) {
  try {
    let data = {};
    if (e.postData && e.postData.contents) {
      data = JSON.parse(e.postData.contents);
    } else if (e.parameter) {
      data = e.parameter;
    }
    appendRow(data);
    return ContentService
      .createTextOutput(JSON.stringify({ status: 'ok', id: data.id }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ status: 'error', message: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}
