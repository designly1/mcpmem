import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
	CallToolRequestSchema,
	ListToolsRequestSchema,
	type Tool,
} from '@modelcontextprotocol/sdk/types.js';
import type { MCPMemConfig } from '../utils/config.js';
import { version } from '../version.js';
import { MemoryService } from './memory-service.js';
export class MCPMemoryServer {
	private server: Server;
	private memoryService: MemoryService;
	constructor(config: MCPMemConfig) {
		this.server = new Server(
			{
				name: 'mcpmem',
				version: '0.1.0',
			},
			{
				capabilities: {
					tools: {},
				},
			},
		);
		this.memoryService = new MemoryService(config);
		this.setupHandlers();
	}
	private setupHandlers(): void {
		this.server.setRequestHandler(ListToolsRequestSchema, async () => {
			return {
				tools: this.getTools(),
			};
		});
		this.server.setRequestHandler(CallToolRequestSchema, async request => {
			const { name, arguments: args } = request.params;
			try {
				switch (name) {
					case 'store_memory':
						return await this.handleStoreMemory(
							args as { content: string; metadata?: Record<string, unknown> },
						);
					case 'search_memories':
						return await this.handleSearchMemories(
							args as { query: string; limit?: number; threshold?: number },
						);

					case 'get_memory':
						return await this.handleGetMemory(args as { id: string });
					case 'get_all_memories':
						return await this.handleGetAllMemories(args);
					case 'update_memory':
						return await this.handleUpdateMemory(
							args as {
								id: string;
								content?: string;
								metadata?: Record<string, unknown>;
							},
						);
					case 'delete_memory':
						return await this.handleDeleteMemory(args as { id: string });
					case 'get_memory_stats':
						return await this.handleGetMemoryStats();
					case 'get_version':
						return await this.handleGetVersion();
					case 'ls_db':
						return await this.handleLsDb();
					case 'clear_all_memories':
						return await this.handleClearAllMemories();
					default:
						throw new Error(`Unknown tool: ${name}`);
				}
			} catch (error) {
				return {
					content: [
						{
							type: 'text',
							text: `Error: ${
								error instanceof Error ? error.message : 'Unknown error'
							}`,
						},
					],
					isError: true,
				};
			}
		});
	}
	private getTools(): Tool[] {
		return [
			{
				name: 'store_memory',
				description: 'Store a new memory with semantic search capabilities',
				inputSchema: {
					type: 'object',
					properties: {
						content: {
							type: 'string',
							description: 'The content of the memory to store',
						},
						metadata: {
							type: 'object',
							description: 'Optional metadata to associate with the memory',
						},
					},
					required: ['content'],
				},
			},
			{
				name: 'search_memories',
				description: 'Search memories using semantic similarity',
				inputSchema: {
					type: 'object',
					properties: {
						query: {
							type: 'string',
							description: 'The search query',
						},
						limit: {
							type: 'number',
							description: 'Maximum number of results to return (default: 10)',
							default: 10,
						},
						threshold: {
							type: 'number',
							description: 'Similarity threshold (0-1, default: 0.4)',
							default: 0.4,
						},
					},
					required: ['query'],
				},
			},

			{
				name: 'get_memory',
				description: 'Retrieve a specific memory by ID',
				inputSchema: {
					type: 'object',
					properties: {
						id: {
							type: 'string',
							description: 'The ID of the memory to retrieve',
						},
					},
					required: ['id'],
				},
			},
			{
				name: 'get_all_memories',
				description: 'Get all memories (most recent first)',
				inputSchema: {
					type: 'object',
					properties: {
						limit: {
							type: 'number',
							description: 'Maximum number of memories to return (default: 100)',
							default: 100,
						},
					},
				},
			},
			{
				name: 'update_memory',
				description: 'Update an existing memory',
				inputSchema: {
					type: 'object',
					properties: {
						id: {
							type: 'string',
							description: 'The ID of the memory to update',
						},
						content: {
							type: 'string',
							description: 'New content for the memory',
						},
						metadata: {
							type: 'object',
							description: 'New metadata for the memory',
						},
					},
					required: ['id'],
				},
			},
			{
				name: 'delete_memory',
				description: 'Delete a memory by ID',
				inputSchema: {
					type: 'object',
					properties: {
						id: {
							type: 'string',
							description: 'The ID of the memory to delete',
						},
					},
					required: ['id'],
				},
			},
			{
				name: 'get_memory_stats',
				description: 'Get statistics about the memory database',
				inputSchema: {
					type: 'object',
					properties: {},
				},
			},
			{
				name: 'get_version',
				description: 'Get the version of mcpmem',
				inputSchema: {
					type: 'object',
					properties: {},
				},
			},
			{
				name: 'ls_db',
				description: 'Show database file location and details',
				inputSchema: {
					type: 'object',
					properties: {},
				},
			},
			{
				name: 'clear_all_memories',
				description: 'Delete all memories from the database',
				inputSchema: {
					type: 'object',
					properties: {},
				},
			},
		];
	}
	private async handleStoreMemory(args: { content: string; metadata?: Record<string, unknown> }) {
		const { content, metadata } = args;
		const memory = await this.memoryService.storeMemory({ content, metadata });
		return {
			content: [
				{
					type: 'text',
					text: `Memory stored successfully with ID: ${memory.id}`,
				},
			],
		};
	}
	private async handleSearchMemories(args: {
		query: string;
		limit?: number;
		threshold?: number;
	}) {
		const { query, limit = 10, threshold = 0.4 } = args;
		const results = await this.memoryService.searchMemories(query, {
			limit,
			threshold,
		});
		return {
			content: [
				{
					type: 'text',
					text: JSON.stringify(results, null, 2),
				},
			],
		};
	}

	private async handleGetMemory(args: { id: string }) {
		const { id } = args;
		const memory = await this.memoryService.getMemory(id);
		if (!memory) {
			throw new Error(`Memory with ID ${id} not found`);
		}
		return {
			content: [
				{
					type: 'text',
					text: JSON.stringify(memory, null, 2),
				},
			],
		};
	}
	private async handleGetAllMemories(args?: { limit?: number }) {
		const { limit = 100 } = args || {};
		const memories = await this.memoryService.getAllMemories(limit);
		return {
			content: [
				{
					type: 'text',
					text: JSON.stringify(memories, null, 2),
				},
			],
		};
	}
	private async handleUpdateMemory(args: {
		id: string;
		content?: string;
		metadata?: Record<string, unknown>;
	}) {
		const { id, content, metadata } = args;
		const memory = await this.memoryService.updateMemory(id, {
			content,
			metadata,
		});
		if (!memory) {
			throw new Error(`Memory with ID ${id} not found`);
		}
		return {
			content: [
				{
					type: 'text',
					text: `Memory updated successfully: ${JSON.stringify(memory, null, 2)}`,
				},
			],
		};
	}
	private async handleDeleteMemory(args: { id: string }) {
		const { id } = args;
		const deleted = await this.memoryService.deleteMemory(id);
		if (!deleted) {
			throw new Error(`Memory with ID ${id} not found`);
		}
		return {
			content: [
				{
					type: 'text',
					text: `Memory with ID ${id} deleted successfully`,
				},
			],
		};
	}
	private async handleGetMemoryStats() {
		const count = await this.memoryService.getMemoryCount();
		const embeddingInfo = this.memoryService.getEmbeddingInfo();
		const stats = {
			total_memories: count,
			embedding_model: embeddingInfo.model,
			embedding_dimensions: embeddingInfo.dimensions,
		};
		return {
			content: [
				{
					type: 'text',
					text: JSON.stringify(stats, null, 2),
				},
			],
		};
	}
	private async handleGetVersion() {
		return {
			content: [
				{
					type: 'text',
					text: JSON.stringify({ version }, null, 2),
				},
			],
		};
	}
	private async handleLsDb() {
		try {
			const { ConfigManager } = await import('../utils/index.js');
			const config = ConfigManager.loadConfig();
			const dbPath = config.database?.path || './mcpmem.db';

			// Get absolute path
			const path = await import('node:path');
			const absolutePath = path.resolve(dbPath);

			const dbInfo: Record<string, unknown> = {
				database_path_config: dbPath,
				absolute_path: absolutePath,
				working_directory: process.cwd(),
			};

			// Check if file exists
			const fs = await import('node:fs');
			if (fs.existsSync(absolutePath)) {
				const stats = fs.statSync(absolutePath);
				dbInfo.file_exists = true;
				dbInfo.file_size_kb = parseFloat((stats.size / 1024).toFixed(2));
				dbInfo.last_modified = stats.mtime.toISOString();
				dbInfo.created = stats.birthtime.toISOString();

				// Try to get memory count
				try {
					const count = await this.memoryService.getMemoryCount();
					dbInfo.total_memories = count;
				} catch (error) {
					dbInfo.memory_count_error =
						error instanceof Error ? error.message : 'Unknown error';
				}
			} else {
				dbInfo.file_exists = false;
				dbInfo.note = 'Database will be created on first use';
			}

			return {
				content: [
					{
						type: 'text',
						text: JSON.stringify(dbInfo, null, 2),
					},
				],
			};
		} catch (error) {
			return {
				content: [
					{
						type: 'text',
						text: `Error: ${error instanceof Error ? error.message : 'Unknown error'}`,
					},
				],
				isError: true,
			};
		}
	}
	private async handleClearAllMemories() {
		const deletedCount = await this.memoryService.clearAllMemories();
		return {
			content: [
				{
					type: 'text',
					text: `Successfully deleted ${deletedCount} memories from the database`,
				},
			],
		};
	}
	public getServer(): Server {
		return this.server;
	}
	public async run(): Promise<void> {
		const transport = new StdioServerTransport();
		await this.server.connect(transport);
	}
}
