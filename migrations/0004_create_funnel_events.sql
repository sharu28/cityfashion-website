-- Funnel counts for cityfashion.shop: one row per event (page view, add to order, order placed...).
-- No visitor id, no IP address, no user agent, no name, no phone number.
-- `day` is the Sri Lanka date (YYYY-MM-DD). `source` is a coarse traffic source such as "facebook" or "direct".

CREATE TABLE IF NOT EXISTS funnel_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  day TEXT NOT NULL,
  event TEXT NOT NULL,
  product_id TEXT,
  source TEXT,
  path TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS funnel_events_day_event_idx ON funnel_events (day, event);
