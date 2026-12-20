// Backend. Functions ending in "_" cannot be called from the browser.
const HEADERS = ["id", "title", "content", "mood", "entry_date", "version", "created_at", "updated_at"];
const MAX_CONTENT = 30000;

function doGet() {
  assertOwner_();
  return HtmlService.createHtmlOutputFromFile("index")
    .setTitle("Clearity — Personal journal")
    .addMetaTag("viewport", "width=device-width, initial-scale=1");
}

function getEmail() {
  assertOwner_();
  return Session.getActiveUser().getEmail();
}

function getEntries() {
  assertOwner_();
  return rows_(sheet_()).map(toClient_);
}

/** Creates or updates by id, so a retried save never duplicates an entry. */
function saveEntry(input) {
  assertOwner_();
  const entry = validate_(input);
  return withLock_(() => {
    const sheet = sheet_();
    const rows = rows_(sheet);
    const index = rows.findIndex((row) => row[0] === entry.id);
    const old = rows[index];
    const now = new Date().toISOString();
    const row = [
      entry.id,
      entry.title,
      entry.content,
      entry.mood,
      old ? old[4] : now,
      old ? Number(old[5]) + 1 : 1,
      old ? old[6] : now,
      now,
    ];
    const target = old ? index + 2 : sheet.getLastRow() + 1;
    // A leading apostrophe stores text literally, never as a formula or date.
    const cells = row.map((v) => (typeof v === "string" ? "'" + v : v));
    sheet.getRange(target, 1, 1, HEADERS.length).setValues([cells]);
    return toClient_(row);
  });
}

function deleteEntry(id) {
  assertOwner_();
  withLock_(() => {
    const sheet = sheet_();
    const index = rows_(sheet).findIndex((row) => row[0] === id);
    if (index >= 0) sheet.deleteRow(index + 2);
    removeAnalysis_(id);
  });
}

function assertOwner_() {
  const user = Session.getActiveUser().getEmail();
  if (!user || user !== Session.getEffectiveUser().getEmail()) {
    throw new Error("Access denied");
  }
}

function validate_(input) {
  const { id, title, content, mood } = input || {};
  if (typeof id !== "string" || !/^[\w-]{1,64}$/.test(id)) throw new Error("Invalid id");
  if (typeof content !== "string" || !content.trim()) throw new Error("Please write something before saving.");
  if (content.length > MAX_CONTENT) throw new Error("Entry is too long");
  if (typeof title !== "string" || title.length > 100) throw new Error("Invalid title");
  if (!Number.isInteger(mood) || mood < 1 || mood > 5) throw new Error("Invalid mood");
  return { id, title, content, mood };
}

function toClient_(row) {
  return { id: row[0], title: row[1], content: row[2], mood: Number(row[3]), date: row[4] };
}

function rows_(sheet) {
  const count = sheet.getLastRow() - 1;
  return count > 0 ? sheet.getRange(2, 1, count, HEADERS.length).getValues() : [];
}

/** Opens the private workbook, creating it on first use. */
function sheet_() {
  const properties = PropertiesService.getScriptProperties();
  const id = properties.getProperty("SPREADSHEET_ID");
  if (id) return SpreadsheetApp.openById(id).getSheetByName("Entries");
  return withLock_(() => {
    const existing = properties.getProperty("SPREADSHEET_ID");
    if (existing) return SpreadsheetApp.openById(existing).getSheetByName("Entries");
    const book = SpreadsheetApp.create("Clearity Journal");
    const sheet = book.getSheets()[0].setName("Entries");
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
    properties.setProperty("SPREADSHEET_ID", book.getId());
    return sheet;
  });
}

function withLock_(work) {
  const lock = LockService.getScriptLock();
  const held = lock.hasLock();
  if (!held) lock.waitLock(20000);
  try {
    const result = work();
    SpreadsheetApp.flush();
    return result;
  } finally {
    if (!held) lock.releaseLock();
  }
}
