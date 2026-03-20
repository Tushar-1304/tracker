const Database = require("better-sqlite3");

const db = new Database("tracker.db");

db.exec(`
  CREATE TABLE IF NOT EXISTS visitors (
    session_id TEXT PRIMARY KEY,
    display_name TEXT NOT NULL,
    first_seen_at TEXT NOT NULL,
    last_seen_at TEXT NOT NULL,
    last_ip TEXT,
    user_agent TEXT
  );

  CREATE TABLE IF NOT EXISTS locations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT NOT NULL,
    latitude REAL NOT NULL,
    longitude REAL NOT NULL,
    accuracy REAL,
    altitude REAL,
    heading REAL,
    speed REAL,
    created_at TEXT NOT NULL,
    FOREIGN KEY(session_id) REFERENCES visitors(session_id)
  );
`);

const upsertVisitorStmt = db.prepare(`
  INSERT INTO visitors (
    session_id, display_name, first_seen_at, last_seen_at, last_ip, user_agent
  )
  VALUES (
    @session_id, @display_name, @now, @now, @last_ip, @user_agent
  )
  ON CONFLICT(session_id) DO UPDATE SET
    display_name = excluded.display_name,
    last_seen_at = excluded.last_seen_at,
    last_ip = excluded.last_ip,
    user_agent = excluded.user_agent
`);

const insertLocationStmt = db.prepare(`
  INSERT INTO locations (
    session_id, latitude, longitude, accuracy, altitude, heading, speed, created_at
  ) VALUES (
    @session_id, @latitude, @longitude, @accuracy, @altitude, @heading, @speed, @created_at
  )
`);

const getLatestLocationsStmt = db.prepare(`
  SELECT
    v.session_id,
    v.display_name,
    v.first_seen_at,
    v.last_seen_at,
    v.last_ip,
    v.user_agent,
    l.latitude,
    l.longitude,
    l.accuracy,
    l.altitude,
    l.heading,
    l.speed,
    l.created_at AS location_updated_at
  FROM visitors v
  LEFT JOIN locations l
    ON l.id = (
      SELECT l2.id
      FROM locations l2
      WHERE l2.session_id = v.session_id
      ORDER BY l2.created_at DESC
      LIMIT 1
    )
  ORDER BY v.last_seen_at DESC
`);

module.exports = {
  upsertVisitor(data) {
    upsertVisitorStmt.run(data);
  },

  insertLocation(data) {
    insertLocationStmt.run(data);
  },

  getLatestLocations() {
    return getLatestLocationsStmt.all();
  }
};