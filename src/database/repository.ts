import { DatabaseConnection } from "./connection.js";
import {
  Memory,
  MemoryInput,
  SearchResult,
  SearchOptions,
} from "../types/index.js";
import { v4 as uuidv4 } from "uuid";

export class MemoryRepository {
  private db;

  constructor(dbPathOrConnection?: string | DatabaseConnection) {
    if (typeof dbPathOrConnection === 'string') {
      this.db = DatabaseConnection.getInstance(dbPathOrConnection).getDb();
    } else {
      this.db = (dbPathOrConnection || DatabaseConnection.getInstance()).getDb();
    }
  }

  async create(input: MemoryInput, embedding?: number[]): Promise<Memory> {
    const id = uuidv4();
    const now = new Date();

    // Insert memory
    const insertMemory = this.db.prepare(`
      INSERT INTO memories (id, content, metadata, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?)
    `);

    insertMemory.run(
      id,
      input.content,
      input.metadata ? JSON.stringify(input.metadata) : null,
      now.toISOString(),
      now.toISOString()
    );

    // Insert embedding if provided
    if (embedding) {
      const insertEmbedding = this.db.prepare(`
        INSERT INTO memory_embeddings (memory_id, embedding)
        VALUES (?, ?)
      `);

      insertEmbedding.run(id, new Float32Array(embedding));
    }

    return this.findById(id) as Memory;
  }

  findById(id: string): Memory | null {
    const stmt = this.db.prepare(`
      SELECT id, content, metadata, created_at, updated_at
      FROM memories
      WHERE id = ?
    `);

    const row = stmt.get(id) as any;
    if (!row) return null;

    return this.rowToMemory(row);
  }

  findAll(limit = 100): Memory[] {
    const stmt = this.db.prepare(`
      SELECT id, content, metadata, created_at, updated_at
      FROM memories
      ORDER BY created_at DESC
      LIMIT ?
    `);

    const rows = stmt.all(limit) as any[];
    return rows.map((row) => this.rowToMemory(row));
  }

  async update(
    id: string,
    input: Partial<MemoryInput>,
    embedding?: number[]
  ): Promise<Memory | null> {
    const existing = this.findById(id);
    if (!existing) return null;

    const updates: string[] = [];
    const values: any[] = [];

    if (input.content !== undefined) {
      updates.push("content = ?");
      values.push(input.content);
    }

    if (input.metadata !== undefined) {
      updates.push("metadata = ?");
      values.push(input.metadata ? JSON.stringify(input.metadata) : null);
    }

    if (updates.length > 0) {
      values.push(id);
      const stmt = this.db.prepare(`
        UPDATE memories
        SET ${updates.join(", ")}
        WHERE id = ?
      `);
      stmt.run(...values);
    }

    // Update embedding if provided
    if (embedding) {
      const updateEmbedding = this.db.prepare(`
        INSERT OR REPLACE INTO memory_embeddings (memory_id, embedding)
        VALUES (?, ?)
      `);

      updateEmbedding.run(id, new Float32Array(embedding));
    }

    return this.findById(id);
  }

  delete(id: string): boolean {
    const deleteEmbedding = this.db.prepare(
      "DELETE FROM memory_embeddings WHERE memory_id = ?"
    );
    const deleteMemory = this.db.prepare("DELETE FROM memories WHERE id = ?");

    deleteEmbedding.run(id);
    const result = deleteMemory.run(id);

    return result.changes > 0;
  }

  searchSimilar(
    queryEmbedding: number[],
    options: SearchOptions = {}
  ): SearchResult[] {
    const { limit = 10, threshold = 0.7 } = options;

    const stmt = this.db.prepare(`
      SELECT 
        m.id, m.content, m.metadata, m.created_at, m.updated_at,
        distance
      FROM memory_embeddings me
      JOIN memories m ON m.id = me.memory_id
      WHERE me.embedding MATCH ?
        AND distance <= ?
      ORDER BY distance ASC
      LIMIT ?
    `);

    const rows = stmt.all(
      new Float32Array(queryEmbedding),
      1 - threshold,
      limit
    ) as any[];

    return rows.map((row) => ({
      memory: this.rowToMemory(row),
      similarity: 1 - row.distance, // Convert distance back to similarity
    }));
  }

  searchByText(query: string, limit = 10): Memory[] {
    const stmt = this.db.prepare(`
      SELECT id, content, metadata, created_at, updated_at
      FROM memories
      WHERE content LIKE ?
      ORDER BY created_at DESC
      LIMIT ?
    `);

    const rows = stmt.all(`%${query}%`, limit) as any[];
    return rows.map((row) => this.rowToMemory(row));
  }

  count(): number {
    const stmt = this.db.prepare("SELECT COUNT(*) as count FROM memories");
    const result = stmt.get() as { count: number };
    return result.count;
  }

  private rowToMemory(row: any): Memory {
    return {
      id: row.id,
      content: row.content,
      metadata: row.metadata ? JSON.parse(row.metadata) : undefined,
      created_at: new Date(row.created_at),
      updated_at: new Date(row.updated_at),
    };
  }
}
