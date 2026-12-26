# Milk Bag Project - Online Database Setup

The pledge form now sends every submission to an **online database** (a Google Sheet)
that runs 24/7 on Google's servers, instead of an Excel file on your computer.

## Steps (one time, ~5 minutes)

1. **Create the Google Sheet**
   - Go to https://sheets.new
   - (Optional) rename the first tab to "Submissions".

2. **Add the database script**
   - In the sheet: **Extensions -> Apps Script**.
   - Delete the default code and paste the contents of `database.gs`.
   - Click **Save** (Ctrl+S).

3. **Deploy as a web app**
   - Click **Deploy -> New deployment**.
   - Type: **Web app**
   - Description: `Milk Bag Project DB`
   - Execute as: **Me**
   - Who has access: **Anyone**
   - Click **Deploy**, authorize, then **copy the Web app URL**.

4. **Connect the website**
   - Open `script.js` and find:
     ```
     const DATABASE_URL = 'YOUR_GOOGLE_APPS_SCRIPT_WEB_APP_URL_HERE';
     const VIEW_DATA_URL = 'YOUR_GOOGLE_SHEET_URL_HERE';
     ```
   - Paste the Web app URL into `DATABASE_URL`.
   - Paste your Google Sheet's URL into `VIEW_DATA_URL`
     (so the "View submissions" link in the footer works).

5. **Done!** Every new submission is appended as a row in your Google Sheet,
   which is accessible online anytime, from any device.

## Notes
- Submissions are also kept in the visitor's browser (localStorage) as a backup.
- If the database is not configured yet, the form still works and saves locally.
- The headers in the sheet are created automatically on the first submission.
- You can share the Google Sheet with collaborators for live access.
