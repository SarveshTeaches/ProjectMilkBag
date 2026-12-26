import json, re

ROOT = 'https://throbbing-union-5621.soodulaganti.workers.dev/'
DB_URL = 'https://script.google.com/macros/s/AKfycbwIc8NIbdQNszM_tGXKLeQUhC-HHthFvYPMgIiiXiPP6B6Q0hngM5oDJAodG7gMWyk4/exec'

html = open('index.html', encoding='utf-8').read()
css = open('styles.css', encoding='utf-8').read()
js = open('script.js', encoding='utf-8').read()

# 1) Inline CSS, replacing the stylesheet link tag
html = re.sub(r'<link rel="stylesheet" href="styles\.css\?v=[^"]+" />',
              '<style>\n' + css + '\n</style>', html)

# 2) Make all local images absolute (they still load fine from Cloudflare)
for i in range(1, 9):
    html = html.replace('src="photo-%d.jpeg"' % i, 'src="%sphoto-%d.jpeg"' % (ROOT, i))
html = html.replace('src="vrajj-foundation-logo.jpeg"', 'src="%svrajj-foundation-logo.jpeg"' % ROOT)

# 3) Add hidden inputs to the form for fields JS fills in
hidden = ('            <input type="hidden" name="id" id="hidId" value="">\n'
          '            <input type="hidden" name="submittedAt" id="hidTime" value="">\n'
          '            <input type="hidden" name="pickupType" id="hidPickup" value="Others">\n'
          '            <input type="hidden" name="instagram" id="hidInstagram" value="@milkpackproject">\n')
marker = '            <button type="submit" class="btn btn-primary btn-block" id="submitBtn" hidden>'
assert marker in html, 'submit button marker missing'
html = html.replace(marker, hidden + marker)

# 4) Patch the JS: point DATABASE_URL to a placeholder and make submission a native GET form
js = re.sub(r"const DATABASE_URL = '[^']+';", "const DATABASE_URL = '__ACTION_URL__';", js)

start = js.find('  // In-app browsers')
end = js.find('  /* ---- Parallax on gallery images', start)
assert start != -1 and end != -1, 'submit block markers missing'
new_submit = '''  // Native form submission to the same Google Apps Script URL.
  // Works in every browser, including in-app browsers.
  const submitToDatabase = (entry) => {
    document.getElementById('hidId').value = entry.id;
    document.getElementById('hidTime').value = entry.submittedAt;
    document.getElementById('hidPickup').value = entry.pickupType;
    document.getElementById('hidInstagram').value = entry.instagram;
    form.setAttribute('action', DATABASE_URL);
    form.setAttribute('method', 'GET');
    form.submit();
    return { ok: true };
  };

'''
js = js[:start] + new_submit + js[end:]

# 5) Inline the JS, replacing the script tag
html = re.sub(r'<script src="script\.js\?v=[^"]+"></script>', '<script>\n' + js + '\n</script>', html)

# 6) Replace the DB URL placeholder in the HTML with a runtime placeholder marker
html = html.replace('__ACTION_URL__', '__ACTION_URL__')  # keep marker for Apps Script to replace

site_literal = json.dumps(html, ensure_ascii=False)

gs = open('database.gs', encoding='utf-8').read()

# 7) Insert SITE_HTML + getSiteHtml() after the HEADERS array
insert_after = '''  'Pickup Type', 'Instagram'
];
'''
assert insert_after in gs, 'HEADERS marker missing'
addition = insert_after + '''
// The full designed site, hosted by Google so it works on every device/browser.
const SITE_HTML = ''' + site_literal + ''';

function getSiteHtml() {
  return SITE_HTML.replace(/__ACTION_URL__/g, ScriptApp.getService().getUrl());
}
'''
gs = gs.replace(insert_after, addition, 1)

# 8) Make the web app root serve the full site instead of the "running" text
old_tail = '''  // Otherwise, confirm the DB is running.
  return ContentService
    .createTextOutput('Milk Bag Project database is running. Submit a form entry to add a row. Add ?form=1 for the pledge form.')
    .setMimeType(ContentService.MimeType.TEXT);
}'''
new_tail = '''  // Otherwise, serve the full designed site.
  return HtmlService.createHtmlOutput(getSiteHtml()).setTitle('Milk Bag Project');
}'''
assert old_tail in gs, 'tail marker missing'
gs = gs.replace(old_tail, new_tail, 1)

open('database.gs', 'w', encoding='utf-8').write(gs)
print('site html chars:', len(html))
print('database.gs chars:', len(gs))
print('has SITE_HTML:', 'SITE_HTML' in gs)
print('has native form.submit:', 'form.submit()' in gs)
