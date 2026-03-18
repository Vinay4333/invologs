import * as SQLite from 'expo-sqlite';

export type OrderRow = {
  id: number;
  customerName: string;
  phone: string | null;
  orderType: 'delivery' | 'pickup' | 'dine_in';
  address: string | null;
  itemsJson: string; // JSON array of line items
  total: number; // INR
  notes: string | null;
  createdAt: string; // ISO string
};

export type OrderLineItem = {
  menuItemId: string;
  code?: string;
  name: string;
  unitPrice: number;
  qty: number;
};

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

async function getDb() {
  if (!dbPromise) {
    dbPromise = SQLite.openDatabaseAsync('invologs.db');
  }
  return dbPromise;
}

async function ensureOrdersColumns(db: SQLite.SQLiteDatabase) {
  const cols = await db.getAllAsync<{ name: string }>('PRAGMA table_info(orders)');
  const names = new Set(cols.map((c) => c.name));

  const alters: string[] = [];
  if (!names.has('phone')) alters.push('ALTER TABLE orders ADD COLUMN phone TEXT');
  if (!names.has('orderType')) alters.push("ALTER TABLE orders ADD COLUMN orderType TEXT NOT NULL DEFAULT 'pickup'");
  if (!names.has('address')) alters.push('ALTER TABLE orders ADD COLUMN address TEXT');
  if (!names.has('itemsJson')) alters.push("ALTER TABLE orders ADD COLUMN itemsJson TEXT NOT NULL DEFAULT '[]'");
  if (!names.has('total')) alters.push('ALTER TABLE orders ADD COLUMN total INTEGER NOT NULL DEFAULT 0');

  for (const sql of alters) {
    await db.execAsync(sql);
  }
}

export async function initOrdersDb() {
  const db = await getDb();
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customerName TEXT NOT NULL,
      phone TEXT,
      orderType TEXT NOT NULL DEFAULT 'pickup',
      address TEXT,
      itemsJson TEXT NOT NULL DEFAULT '[]',
      total INTEGER NOT NULL DEFAULT 0,
      notes TEXT,
      createdAt TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_orders_createdAt ON orders(createdAt DESC);
  `);
  await ensureOrdersColumns(db);
}

export async function createOrder(input: {
  customerName: string;
  phone?: string;
  orderType: 'delivery' | 'pickup' | 'dine_in';
  address?: string;
  items: OrderLineItem[];
  total: number;
  notes?: string;
}) {
  const db = await getDb();
  const createdAt = new Date().toISOString();

  const customerName = input.customerName.trim();
  const phone = input.phone?.trim() ? input.phone.trim() : null;
  const orderType = input.orderType;
  const address = input.address?.trim() ? input.address.trim() : null;
  const items = input.items ?? [];
  const total = Math.max(0, Math.floor(input.total));
  const notes = input.notes?.trim() ? input.notes.trim() : null;

  if (!customerName) throw new Error('Customer name is required.');
  if (!items.length) throw new Error('Cart is empty.');
  if (orderType === 'delivery' && !address) throw new Error('Address is required for delivery.');

  const itemsJson = JSON.stringify(items);

  const result = await db.runAsync(
    `INSERT INTO orders (customerName, phone, orderType, address, itemsJson, total, notes, createdAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [customerName, phone, orderType, address, itemsJson, total, notes, createdAt]
  );

  return { id: result.lastInsertRowId, createdAt };
}

export async function listOrders(limit = 50): Promise<OrderRow[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<OrderRow>(
    `SELECT id, customerName, phone, orderType, address, itemsJson, total, notes, createdAt
     FROM orders
     ORDER BY datetime(createdAt) DESC
     LIMIT ?`,
    [limit]
  );
  return rows;
}

export async function clearOrders() {
  const db = await getDb();
  await db.runAsync('DELETE FROM orders');
}

