import Database from 'better-sqlite3';
import bcrypt from 'bcryptjs';
import path from 'path';
import fs from 'fs';

const DB_PATH = path.join(__dirname, '..', 'data', 'pruning.db');

// Ensure data directory exists
const dataDir = path.dirname(DB_PATH);
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const db = Database(DB_PATH);

// Enable WAL mode for better performance
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function initDb() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('admin','valideur','reader')),
      function TEXT CHECK(function IN ('Global RGM','Science Hub','M&S','Alliance','ARMS','Finance','Simply')),
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS batches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      filename TEXT NOT NULL,
      uploaded_by INTEGER NOT NULL,
      uploaded_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY(uploaded_by) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      requestor TEXT,
      request_date TEXT,
      gmid_code TEXT,
      gmid_description TEXT,
      go_bi_confirmed TEXT,
      go_gm_confirmed TEXT,
      country TEXT,
      business_rational TEXT,
      sales_recovery_plan TEXT,
      region TEXT,
      api TEXT,
      manufacturing_site TEXT,
      product_family TEXT,
      ns_y REAL,
      vol_y REAL,
      dm_y REAL,
      veeva_link TEXT,
      ma_withdrawn TEXT,
      global_local_inn TEXT,
      batch_id INTEGER,
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','in_progress','awaiting_final','completed')),
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY(batch_id) REFERENCES batches(id)
    );

    CREATE TABLE IF NOT EXISTS stakeholder_routing (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      function TEXT NOT NULL CHECK(function IN ('Global RGM','Science Hub','M&S','Alliance','ARMS','Finance')),
      region TEXT,
      api TEXT,
      global_local_inn TEXT,
      product_family TEXT,
      manufacturing_site TEXT,
      user_id INTEGER NOT NULL,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS validations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      function TEXT NOT NULL,
      decision TEXT NOT NULL DEFAULT 'pending' CHECK(decision IN ('approved','rejected','pending')),
      rational TEXT,
      is_validated INTEGER NOT NULL DEFAULT 0,
      saved_at TEXT,
      validated_at TEXT,
      FOREIGN KEY(product_id) REFERENCES products(id) ON DELETE CASCADE,
      FOREIGN KEY(user_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS final_decisions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL UNIQUE,
      user_id INTEGER NOT NULL,
      decision TEXT NOT NULL CHECK(decision IN ('approved','rejected')),
      comments TEXT,
      validated_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY(product_id) REFERENCES products(id) ON DELETE CASCADE,
      FOREIGN KEY(user_id) REFERENCES users(id)
    );
  `);

  seedUsers();
}

function seedUsers() {
  const count = (db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number }).c;
  if (count > 0) return;

  const users = [
    { email: 'admin@example.com', name: 'Admin User', password: 'admin123', role: 'admin', function: 'Simply' },
    { email: 'rgm@example.com', name: 'RGM Validator', password: 'pass123', role: 'valideur', function: 'Global RGM' },
    { email: 'sciencehub@example.com', name: 'Science Hub Validator', password: 'pass123', role: 'valideur', function: 'Science Hub' },
    { email: 'ms@example.com', name: 'M&S Validator', password: 'pass123', role: 'valideur', function: 'M&S' },
    { email: 'alliance@example.com', name: 'Alliance Validator', password: 'pass123', role: 'valideur', function: 'Alliance' },
    { email: 'arms@example.com', name: 'ARMS Validator', password: 'pass123', role: 'valideur', function: 'ARMS' },
    { email: 'finance@example.com', name: 'Finance Validator', password: 'pass123', role: 'valideur', function: 'Finance' },
    { email: 'reader@example.com', name: 'Reader User', password: 'pass123', role: 'reader', function: null },
  ];

  const insert = db.prepare(
    'INSERT INTO users (email, name, password_hash, role, function) VALUES (?, ?, ?, ?, ?)'
  );

  for (const u of users) {
    const hash = bcrypt.hashSync(u.password, 10);
    insert.run(u.email, u.name, hash, u.role, u.function);
  }

  console.log('Seeded demo users');
}

export default db;
