import Database from "better-sqlite3";

const db = new Database("pulse.db");

// Enable foreign keys
db.pragma("foreign_keys = ON");

// Create Callers table
db.exec("CREATE TABLE IF NOT EXISTS callers ( id INTEGER PRIMARY KEY AUTOINCREMENT, phone TEXT UNIQUE NOT NULL, balance INTEGER DEFAULT 0 );");

// Create Listeners table
db.exec("CREATE TABLE IF NOT EXISTS listeners ( id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL );");

// Create OTP table
db.exec("CREATE TABLE IF NOT EXISTS otp_codes ( id INTEGER PRIMARY KEY AUTOINCREMENT, phone TEXT NOT NULL, code TEXT NOT NULL, expires_at INTEGER NOT NULL );");

// Create Calls table
db.exec("CREATE TABLE IF NOT EXISTS calls ( id INTEGER PRIMARY KEY AUTOINCREMENT, caller_id INTEGER NOT NULL, listener_id INTEGER NOT NULL, start_time INTEGER NOT NULL, end_time INTEGER, status TEXT DEFAULT 'active', charged_minutes INTEGER DEFAULT 0, FOREIGN KEY (caller_id) REFERENCES callers(id), FOREIGN KEY (listener_id) REFERENCES listeners(id) );");

// Seed caller
db.prepare("INSERT OR IGNORE INTO callers (phone, balance) VALUES (?, ?)").run("+910000000001", 0);

// Seed listener
db.prepare("INSERT INTO listeners (name) SELECT ? WHERE NOT EXISTS ( SELECT 1 FROM listeners WHERE name = ? )").run("Asha", "Asha");


db.exec(`
    CREATE TABLE IF NOT EXISTS sessions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        token TEXT UNIQUE NOT NULL,
        caller_id INTEGER NOT NULL,
        expires_at INTEGER NOT NULL,
        FOREIGN KEY (caller_id) REFERENCES callers(id)
    );
`);
console.log("Pulse database initialized successfully!");

export default db;