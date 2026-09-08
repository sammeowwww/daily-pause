CREATE TABLE IF NOT EXISTS subscriptions (
  installation_id TEXT PRIMARY KEY,
  subscription_json TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS notification_sessions (
  session_id TEXT PRIMARY KEY,
  installation_id TEXT NOT NULL,
  prayer_at INTEGER,
  ends_at INTEGER NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('active', 'cancelled', 'complete')),
  created_at INTEGER NOT NULL,
  schedule_token TEXT,
  FOREIGN KEY (installation_id) REFERENCES subscriptions(installation_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS notification_sessions_installation ON notification_sessions(installation_id);
CREATE INDEX IF NOT EXISTS notification_sessions_status ON notification_sessions(status);
