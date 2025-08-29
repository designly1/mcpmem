export interface Memory {
	id: string;
	content: string;
	metadata?: Record<string, unknown>;
	embedding?: number[];
	created_at: Date;
	updated_at: Date;
}
export interface MemoryInput {
	content: string;
	metadata?: Record<string, unknown>;
}
export interface SearchResult {
	memory: Memory;
	similarity: number;
}
export interface SearchOptions {
	limit?: number;
	threshold?: number;
	includeEmbedding?: boolean;
}
