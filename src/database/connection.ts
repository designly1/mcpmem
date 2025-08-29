import Database from "better-sqlite3";
import { load } from "sqlite-vec";
import path from "path";
import { mkdirSync } from "fs";
import { initializeDatabase } from "./schema.js";

export class DatabaseConnection {
  private db: Database.Database;
  private static instance: DatabaseConnection;

  private constructor(dbPath?: string) {
    const defaultPath = path.join(process.cwd(), "mcpmem.db");
    const finalPath = dbPath || defaultPath;

    // Ensure the directory exists
    const dir = path.dirname(finalPath);
    mkdirSync(dir, { recursive: true });

    this.db = new Database(finalPath);

    // Load sqlite-vec extension
    load(this.db);

    // Initialize schema
    initializeDatabase(this.db);
  }

  public static getInstance(dbPath?: string): DatabaseConnection {
    if (!DatabaseConnection.instance) {
      DatabaseConnection.instance = new DatabaseConnection(dbPath);
    }
    return DatabaseConnection.instance;
  }

  public getDb(): Database.Database {
    return this.db;
  }

  public close(): void {
    this.db.close();
    DatabaseConnection.instance = null as any;
  }

  public backup(backupPath: string): void {
    this.db.backup(backupPath);
  }
}
