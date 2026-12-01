import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { addCompanyInput, searchCompanyInput } from "./schemas.js";
import { InternshipApiClient } from "./api-client.js";

function toolResult(value: unknown) {
  return { content: [{ type: "text" as const, text: JSON.stringify(value) }] };
}

function toolError(error: unknown) {
  const message = error instanceof Error ? error.message : "Unexpected Internship API error";
  return { isError: true, content: [{ type: "text" as const, text: message }] };
}

export function registerInternshipTools(server: McpServer, api: InternshipApiClient) {
  server.registerTool("search_companies", {
    description: "Search the internship website by company name, acronym, or website domain before proposing a company. Returns up to 10 existing matches.",
    inputSchema: searchCompanyInput.shape,
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
  }, async ({ query }) => {
    try {
      return toolResult(await api.searchCompanies(query));
    } catch (error) {
      return toolError(error);
    }
  });

  server.registerTool("add_company", {
    description: "Mutating action: only call after search_companies finds no match, summarize the proposed values, and obtain the user's interactive y/N confirmation in Gemini CLI first. Never auto-approve or use Always Allow. Extract ONLY explicitly stated facts. Do NOT guess missing fields; leave optional fields empty if unknown. The website stores this entry as pending for Admin review.",
    inputSchema: addCompanyInput.shape,
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false }
  }, async (input) => {
    try {
      return toolResult(await api.addCompany(addCompanyInput.parse(input)));
    } catch (error) {
      return toolError(error);
    }
  });
}
