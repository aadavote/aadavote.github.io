-- D1 schema for the first-party analytics collector (plan section 12.4).
-- Only one index: on the D1 free plan, index writes count toward the daily write quota.
-- There is deliberately no column for an IP address, postal code, coordinates, timezone or ASN.
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ts_hour TEXT NOT NULL,          -- UTC, 'YYYY-MM-DDTHH'
  sid TEXT NOT NULL,
  seq INTEGER NOT NULL,
  n TEXT NOT NULL,
  lang TEXT, bl TEXT, dc TEXT, ref TEXT,
  page_type TEXT, jurisdiction_id TEXT,
  from_lang TEXT, to_lang TEXT, method TEXT,
  action TEXT, link_kind TEXT, source_id TEXT, section TEXT,
  country TEXT, region TEXT, city TEXT,
  v INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_events_ts ON events (ts_hour);
