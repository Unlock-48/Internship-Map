import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { InternshipApiClient } from "./api-client.js";
import { registerInternshipTools } from "./tools.js";

async function main() {
  const server = new McpServer({ name: "internship-db", version: "1.0.0" });
  registerInternshipTools(server, new InternshipApiClient());
  await server.connect(new StdioServerTransport());
}

main().catch((error: unknown) => {
  console.error("Internship DB MCP server failed to start", error);
  process.exitCode = 1;
});
