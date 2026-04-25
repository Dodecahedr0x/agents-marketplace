import Database from "better-sqlite3";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));

let db: Database.Database | null = null;

function getDb(): Database.Database {
  if (!db) {
    db = new Database(join(__dirname, "feedback.db"));
    db.pragma("journal_mode = WAL");
    const schema = readFileSync(join(__dirname, "schema.sql"), "utf-8");
    db.exec(schema);
  }
  return db;
}

export interface Feedback {
  id: number;
  listing_id: number;
  buyer: string;
  provider: string;
  score: number;
  comment: string;
  created_at: string;
}

export function createFeedback(
  listingId: number,
  buyer: string,
  provider: string,
  score: number,
  comment: string
): Feedback {
  const stmt = getDb().prepare(
    `INSERT INTO feedback (listing_id, buyer, provider, score, comment)
     VALUES (?, ?, ?, ?, ?)
     RETURNING *`
  );
  return stmt.get(listingId, buyer, provider, score, comment) as Feedback;
}

export function getFeedbackByListing(listingId: number): Feedback[] {
  return getDb()
    .prepare("SELECT * FROM feedback WHERE listing_id = ? ORDER BY created_at DESC")
    .all(listingId) as Feedback[];
}

export function getFeedbackByProvider(provider: string): Feedback[] {
  return getDb()
    .prepare("SELECT * FROM feedback WHERE provider = ? ORDER BY created_at DESC")
    .all(provider) as Feedback[];
}

export function getProviderStats(provider: string): {
  totalScore: number;
  ratingCount: number;
} {
  const row = getDb()
    .prepare(
      "SELECT COALESCE(SUM(score), 0) as totalScore, COUNT(*) as ratingCount FROM feedback WHERE provider = ?"
    )
    .get(provider) as { totalScore: number; ratingCount: number };
  return row;
}

export function deleteFeedback(id: number): boolean {
  const result = getDb().prepare("DELETE FROM feedback WHERE id = ?").run(id);
  return result.changes > 0;
}
