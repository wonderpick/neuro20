-- Neuro20 Global Anonymous Telemetry & O(1) Histogram Ranking Schema (Zero PII)

CREATE TABLE IF NOT EXISTS global_counters (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  total_runs INTEGER NOT NULL DEFAULT 0,
  pc_runs INTEGER NOT NULL DEFAULT 0,
  mobile_runs INTEGER NOT NULL DEFAULT 0,
  age_sum INTEGER NOT NULL DEFAULT 0,
  pc_age_sum INTEGER NOT NULL DEFAULT 0,
  mobile_age_sum INTEGER NOT NULL DEFAULT 0
);

INSERT OR IGNORE INTO global_counters (id, total_runs, pc_runs, mobile_runs, age_sum, pc_age_sum, mobile_age_sum)
VALUES (1, 0, 0, 0, 0, 0, 0);

-- O(1) Histogram buckets for instant percentile & rank calculation even at 100M+ plays
-- device: 'all' | 'pc' | 'mobile'
-- metric: 'age' (18..72) | 'rt' (10ms steps 100..1400) | 'de' (round(de*10) 8..200) | 'mem' (0..12) | 'top' (1..99)
CREATE TABLE IF NOT EXISTS score_histograms (
  device TEXT NOT NULL,
  metric TEXT NOT NULL,
  bucket INTEGER NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (device, metric, bucket)
);

CREATE TABLE IF NOT EXISTS country_stats (
  country TEXT PRIMARY KEY,
  runs INTEGER NOT NULL DEFAULT 0,
  age_sum INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS run_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  device TEXT NOT NULL,
  country TEXT NOT NULL,
  lang TEXT NOT NULL,
  refresh_hz INTEGER NOT NULL,
  target_color TEXT NOT NULL,
  rt_ms INTEGER NOT NULL,
  best_de REAL NOT NULL,
  mem_span INTEGER NOT NULL,
  brain_age INTEGER NOT NULL,
  prior_top_pct INTEGER NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_run_logs_created ON run_logs (created_at);

-- v8.0: Group Ranking Rooms (?room=XXXX) & Streamer Live Raids (?live=XXXX)
CREATE TABLE IF NOT EXISTS rooms (
  code TEXT PRIMARY KEY,
  mode TEXT NOT NULL DEFAULT 'group',
  seed TEXT NOT NULL,
  round_num INTEGER NOT NULL DEFAULT 1,
  host_name TEXT NOT NULL DEFAULT '',
  host_token TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS room_entries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  room_code TEXT NOT NULL,
  round_num INTEGER NOT NULL DEFAULT 1,
  nickname TEXT NOT NULL,
  brain_age INTEGER NOT NULL,
  top_pct INTEGER NOT NULL,
  r1_lv INTEGER NOT NULL DEFAULT 0,
  r2_lv INTEGER NOT NULL DEFAULT 0,
  r3_lv INTEGER NOT NULL DEFAULT 0,
  archetype TEXT NOT NULL DEFAULT 'balanced_tactician',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_room_entries_code_round ON room_entries (room_code, round_num, top_pct, brain_age);

-- v8.0: Zero-PII Daily Viral K-Factor Funnel Telemetry
CREATE TABLE IF NOT EXISTS funnel_daily (
  day TEXT NOT NULL,
  event TEXT NOT NULL,
  src TEXT NOT NULL DEFAULT 'direct',
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, event, src)
);
