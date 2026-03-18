import * as SQLite from 'expo-sqlite';
import { MENU_CATEGORIES, MENU_ITEMS, type MenuCategoryId } from '../mock/menu';

export type ProductRow = {
  id: string; // stable key used by cart/orders
  code: string;
  name: string;
  description: string;
  price: number; // INR
  imageUrl: string;
  categoryId: MenuCategoryId;
  veg: 0 | 1;
  createdAt: string; // ISO
};

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

async function getDb() {
  if (!dbPromise) {
    dbPromise = SQLite.openDatabaseAsync('invologs.db');
  }
  return dbPromise;
}

export async function initProductsDb() {
  const db = await getDb();

  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY NOT NULL,
      code TEXT NOT NULL,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      price INTEGER NOT NULL,
      imageUrl TEXT NOT NULL,
      categoryId TEXT NOT NULL,
      veg INTEGER NOT NULL DEFAULT 1,
      createdAt TEXT NOT NULL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_products_code ON products(code);
    CREATE INDEX IF NOT EXISTS idx_products_category ON products(categoryId);
    CREATE INDEX IF NOT EXISTS idx_products_createdAt ON products(createdAt DESC);
  `);

  // Seed only if empty
  const countRow = await db.getFirstAsync<{ c: number }>('SELECT COUNT(*) as c FROM products');
  const count = countRow?.c ?? 0;
  if (count > 0) return;

  const createdAt = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    for (const item of MENU_ITEMS) {
      await db.runAsync(
        `INSERT INTO products (id, code, name, description, price, imageUrl, categoryId, veg, createdAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [item.id, item.code, item.name, item.description, item.price, item.imageUrl, item.categoryId, item.veg ? 1 : 0, createdAt]
      );
    }
  });
}

export async function listProducts(): Promise<ProductRow[]> {
  const db = await getDb();
  return await db.getAllAsync<ProductRow>(
    `SELECT id, code, name, description, price, imageUrl, categoryId, veg, createdAt
     FROM products
     ORDER BY categoryId ASC, name ASC`
  );
}

export async function createProduct(input: {
  id: string;
  code: string;
  name: string;
  description: string;
  price: number;
  imageUrl?: string;
  categoryId: MenuCategoryId;
  veg: boolean;
}) {
  const db = await getDb();
  const createdAt = new Date().toISOString();

  const id = input.id.trim();
  const code = input.code.trim().toUpperCase();
  const name = input.name.trim();
  const description = input.description.trim();
  const imageUrl = input.imageUrl?.trim() ?? '';
  const categoryId = input.categoryId;
  const price = Math.max(0, Math.floor(input.price));
  const veg = input.veg ? 1 : 0;

  if (!id) throw new Error('Product id is required.');
  if (!code) throw new Error('Product code is required.');
  if (!name) throw new Error('Product name is required.');
  if (!description) throw new Error('Description is required.');
  if (!MENU_CATEGORIES.some((c) => c.id === categoryId)) throw new Error('Invalid category.');

  await db.runAsync(
    `INSERT INTO products (id, code, name, description, price, imageUrl, categoryId, veg, createdAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, code, name, description, price, imageUrl, categoryId, veg, createdAt]
  );
}

