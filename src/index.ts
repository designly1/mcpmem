export * from "./types/index.js";
export * from "./database/index.js";
export * from "./embedding/index.js";
export * from "./mcp/index.js";
export * from "./utils/index.js";

// Main entry point for programmatic usage
export { MCPMemoryServer } from "./mcp/mcp-server.js";
export { MemoryService } from "./mcp/memory-service.js";
export { ConfigManager } from "./utils/config.js";
