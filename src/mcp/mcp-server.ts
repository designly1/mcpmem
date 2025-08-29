import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  Tool,
} from "@modelcontextprotocol/sdk/types.js";
import { MemoryService } from "./memory-service.js";
import { MCPMemConfig } from "../utils/config.js";

export class MCPMemoryServer {
  private server: Server;
  private memoryService: MemoryService;

  constructor(config: MCPMemConfig) {
    this.server = new Server(
      {
        name: "mcpmem",
        version: "0.1.0",
      },
      {
        capabilities: {
          tools: {},
        },
      }
    );

    this.memoryService = new MemoryService(config);
    this.setupHandlers();
  }

  private setupHandlers(): void {
    // List available tools
    this.server.setRequestHandler(ListToolsRequestSchema, async () => {
      return {
        tools: this.getTools(),
      };
    });

    // Handle tool calls
    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      const { name, arguments: args } = request.params;

      try {
        switch (name) {
          case "store_memory":
            return await this.handleStoreMemory(args);

          case "search_memories":
            return await this.handleSearchMemories(args);

          case "search_memories_text":
            return await this.handleSearchMemoriesText(args);

          case "get_memory":
            return await this.handleGetMemory(args);

          case "get_all_memories":
            return await this.handleGetAllMemories(args);

          case "update_memory":
            return await this.handleUpdateMemory(args);

          case "delete_memory":
            return await this.handleDeleteMemory(args);

          case "get_memory_stats":
            return await this.handleGetMemoryStats();

          default:
            throw new Error(`Unknown tool: ${name}`);
        }
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: `Error: ${
                error instanceof Error ? error.message : "Unknown error"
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
        name: "store_memory",
        description: "Store a new memory with semantic search capabilities",
        inputSchema: {
          type: "object",
          properties: {
            content: {
              type: "string",
              description: "The content of the memory to store",
            },
            metadata: {
              type: "object",
              description: "Optional metadata to associate with the memory",
            },
          },
          required: ["content"],
        },
      },
      {
        name: "search_memories",
        description: "Search memories using semantic similarity",
        inputSchema: {
          type: "object",
          properties: {
            query: {
              type: "string",
              description: "The search query",
            },
            limit: {
              type: "number",
              description: "Maximum number of results to return (default: 10)",
              default: 10,
            },
            threshold: {
              type: "number",
              description: "Similarity threshold (0-1, default: 0.7)",
              default: 0.7,
            },
          },
          required: ["query"],
        },
      },
      {
        name: "search_memories_text",
        description:
          "Search memories using text matching (faster but less semantic)",
        inputSchema: {
          type: "object",
          properties: {
            query: {
              type: "string",
              description: "The text to search for",
            },
            limit: {
              type: "number",
              description: "Maximum number of results to return (default: 10)",
              default: 10,
            },
          },
          required: ["query"],
        },
      },
      {
        name: "get_memory",
        description: "Retrieve a specific memory by ID",
        inputSchema: {
          type: "object",
          properties: {
            id: {
              type: "string",
              description: "The ID of the memory to retrieve",
            },
          },
          required: ["id"],
        },
      },
      {
        name: "get_all_memories",
        description: "Get all memories (most recent first)",
        inputSchema: {
          type: "object",
          properties: {
            limit: {
              type: "number",
              description:
                "Maximum number of memories to return (default: 100)",
              default: 100,
            },
          },
        },
      },
      {
        name: "update_memory",
        description: "Update an existing memory",
        inputSchema: {
          type: "object",
          properties: {
            id: {
              type: "string",
              description: "The ID of the memory to update",
            },
            content: {
              type: "string",
              description: "New content for the memory",
            },
            metadata: {
              type: "object",
              description: "New metadata for the memory",
            },
          },
          required: ["id"],
        },
      },
      {
        name: "delete_memory",
        description: "Delete a memory by ID",
        inputSchema: {
          type: "object",
          properties: {
            id: {
              type: "string",
              description: "The ID of the memory to delete",
            },
          },
          required: ["id"],
        },
      },
      {
        name: "get_memory_stats",
        description: "Get statistics about the memory database",
        inputSchema: {
          type: "object",
          properties: {},
        },
      },
    ];
  }

  private async handleStoreMemory(args: any) {
    const { content, metadata } = args;
    const memory = await this.memoryService.storeMemory({ content, metadata });

    return {
      content: [
        {
          type: "text",
          text: `Memory stored successfully with ID: ${memory.id}`,
        },
      ],
    };
  }

  private async handleSearchMemories(args: any) {
    const { query, limit = 10, threshold = 0.7 } = args;
    const results = await this.memoryService.searchMemories(query, {
      limit,
      threshold,
    });

    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(results, null, 2),
        },
      ],
    };
  }

  private async handleSearchMemoriesText(args: any) {
    const { query, limit = 10 } = args;
    const results = await this.memoryService.searchMemoriesByText(query, limit);

    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(results, null, 2),
        },
      ],
    };
  }

  private async handleGetMemory(args: any) {
    const { id } = args;
    const memory = await this.memoryService.getMemory(id);

    if (!memory) {
      throw new Error(`Memory with ID ${id} not found`);
    }

    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(memory, null, 2),
        },
      ],
    };
  }

  private async handleGetAllMemories(args: any) {
    const { limit = 100 } = args;
    const memories = await this.memoryService.getAllMemories(limit);

    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(memories, null, 2),
        },
      ],
    };
  }

  private async handleUpdateMemory(args: any) {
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
          type: "text",
          text: `Memory updated successfully: ${JSON.stringify(
            memory,
            null,
            2
          )}`,
        },
      ],
    };
  }

  private async handleDeleteMemory(args: any) {
    const { id } = args;
    const deleted = await this.memoryService.deleteMemory(id);

    if (!deleted) {
      throw new Error(`Memory with ID ${id} not found`);
    }

    return {
      content: [
        {
          type: "text",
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
          type: "text",
          text: JSON.stringify(stats, null, 2),
        },
      ],
    };
  }

  public getServer(): Server {
    return this.server;
  }

  public async run(): Promise<void> {
    // Connect to stdio for MCP communication
    const transport = new StdioServerTransport();
    await this.server.connect(transport);
  }
}
