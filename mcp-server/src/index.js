import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, resolve } from "path";

// Load .env manually (no extra dependency)
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const envPath = resolve(__dirname, "..", ".env");
try {
  const envContent = readFileSync(envPath, "utf-8");
  for (const line of envContent.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIndex = trimmed.indexOf("=");
    if (eqIndex === -1) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    const value = trimmed.slice(eqIndex + 1).trim();
    if (!process.env[key]) process.env[key] = value;
  }
} catch {
  // .env not found, rely on process env
}

import { generateApiConfig, validateSql, refineConfig } from "./groq-client.js";
import { MPAY_SCHEMA, EXAMPLE_DATA } from "./schema.js";

// ─── MCP Server ────────────────────────────────────────────────────────────────

const server = new McpServer({
  name: "mpay-config-generator",
  version: "1.0.0",
});

// ─── Resource: Schema Reference ────────────────────────────────────────────────

server.resource("mpay-schema", "mpay://schema", async (uri) => ({
  contents: [
    {
      uri: uri.href,
      mimeType: "text/plain",
      text: `MPAY DATABASE SCHEMA\n${"=".repeat(60)}\n${MPAY_SCHEMA}\n\nEXAMPLE DATA\n${"=".repeat(60)}\n${EXAMPLE_DATA}`,
    },
  ],
}));

// ─── Tool 1: generate_api_config ───────────────────────────────────────────────

server.tool(
  "generate_api_config",
  `Generate SQL INSERT scripts to configure a new API integration in the mpay system.

Provide the API details and this tool will produce ready-to-run SQL scripts for:
  - ws_config (base URL and type)
  - ws_endpoint_config (endpoint details, templates, headers)
  - ws_req_param_details (parameter mappings and routing)`,
  {
    api_name: z.string().describe("Name of the API being integrated (e.g. 'JazzCash Bill Payment')"),
    base_url: z.string().describe("Base URL of the API (e.g. 'https://api.jazzcash.com/v2')"),
    api_type: z.enum(["REST", "SOAP"]).describe("API type: REST or SOAP"),
    endpoints: z
      .array(
        z.object({
          path: z.string().describe("Endpoint path (e.g. '/bill/inquiry')"),
          method: z.enum(["GET", "POST", "PUT", "DELETE"]).describe("HTTP method"),
          operation_type: z
            .string()
            .describe("Operation type: BILL_INQUIRY, BILL_PAYMENT, FUND_TRANSFER, etc."),
          request_body_fields: z
            .array(z.string())
            .describe("List of field names in the request body"),
          request_format: z.enum(["JSON", "XML"]).describe("Request format"),
          response_format: z.enum(["JSON", "XML"]).describe("Response format"),
          headers: z
            .record(z.string())
            .optional()
            .describe("Custom headers as key-value pairs"),
          response_code_path: z
            .string()
            .optional()
            .describe("JSONPath/XPath to response code (e.g. '$.responseCode')"),
          response_description_path: z
            .string()
            .optional()
            .describe("JSONPath/XPath to response message"),
          success_code: z
            .string()
            .optional()
            .describe("Expected success code value (e.g. '00')"),
          is_financial: z
            .boolean()
            .optional()
            .describe("Whether this is a financial/payment transaction (affects guaranteed & reversal)"),
        })
      )
      .describe("List of API endpoints to configure"),
    host_id: z.number().optional().describe("Host ID for ws_req_param_details"),
    queue_name: z.string().optional().describe("Queue name for message routing"),
    queue_type: z.enum(["KAFKA", "RABBIT", "JMS"]).optional().describe("Queue technology"),
    additional_notes: z.string().optional().describe("Any extra requirements or notes"),
  },
  async (params) => {
    try {
      // Build a structured requirements string for the LLM
      const requirements = buildRequirementsText(params);
      const sql = await generateApiConfig(requirements);

      // Auto-validate
      const validation = await validateSql(sql);

      let resultText = `✅ SQL Configuration Generated for: ${params.api_name}\n`;
      resultText += `${"─".repeat(60)}\n\n`;
      resultText += sql;
      resultText += `\n\n${"─".repeat(60)}\n`;
      resultText += `VALIDATION RESULT:\n`;
      resultText += JSON.stringify(validation, null, 2);

      return { content: [{ type: "text", text: resultText }] };
    } catch (err) {
      return {
        content: [{ type: "text", text: `❌ Error: ${err.message}` }],
        isError: true,
      };
    }
  }
);

// ─── Tool 2: validate_sql ──────────────────────────────────────────────────────

server.tool(
  "validate_mpay_sql",
  "Validate SQL INSERT scripts against the mpay schema. Checks column names, data types, FK references, and logical consistency.",
  {
    sql_script: z.string().describe("The SQL script to validate"),
  },
  async ({ sql_script }) => {
    try {
      const validation = await validateSql(sql_script);
      return {
        content: [
          {
            type: "text",
            text: `VALIDATION RESULT:\n${JSON.stringify(validation, null, 2)}`,
          },
        ],
      };
    } catch (err) {
      return {
        content: [{ type: "text", text: `❌ Error: ${err.message}` }],
        isError: true,
      };
    }
  }
);

// ─── Tool 3: refine_config ─────────────────────────────────────────────────────

server.tool(
  "refine_api_config",
  "Refine a previously generated SQL configuration based on feedback. Provide the original requirements, generated SQL, and your feedback.",
  {
    original_requirements: z.string().describe("The original API requirements text"),
    generated_sql: z.string().describe("The previously generated SQL script"),
    feedback: z.string().describe("What needs to be changed or improved"),
  },
  async ({ original_requirements, generated_sql, feedback }) => {
    try {
      const refined = await refineConfig(original_requirements, generated_sql, feedback);
      const validation = await validateSql(refined);

      let resultText = `✅ Refined SQL Configuration\n`;
      resultText += `${"─".repeat(60)}\n\n`;
      resultText += refined;
      resultText += `\n\n${"─".repeat(60)}\n`;
      resultText += `VALIDATION RESULT:\n`;
      resultText += JSON.stringify(validation, null, 2);

      return { content: [{ type: "text", text: resultText }] };
    } catch (err) {
      return {
        content: [{ type: "text", text: `❌ Error: ${err.message}` }],
        isError: true,
      };
    }
  }
);

// ─── Tool 4: get_schema ────────────────────────────────────────────────────────

server.tool(
  "get_mpay_schema",
  "Get the mpay database schema reference and example data for understanding the configuration tables.",
  {},
  async () => ({
    content: [
      {
        type: "text",
        text: `MPAY DATABASE SCHEMA\n${"=".repeat(60)}\n${MPAY_SCHEMA}\n\nEXAMPLE DATA\n${"=".repeat(60)}\n${EXAMPLE_DATA}`,
      },
    ],
  })
);

// ─── Helper ────────────────────────────────────────────────────────────────────

function buildRequirementsText(params) {
  let text = `API Name: ${params.api_name}\n`;
  text += `Base URL: ${params.base_url}\n`;
  text += `API Type: ${params.api_type}\n\n`;

  if (params.host_id) text += `Host ID: ${params.host_id}\n`;
  if (params.queue_name) text += `Queue Name: ${params.queue_name}\n`;
  if (params.queue_type) text += `Queue Type: ${params.queue_type}\n`;
  text += `\n`;

  text += `ENDPOINTS:\n`;
  for (const ep of params.endpoints) {
    text += `\n  Endpoint: ${ep.method} ${ep.path}\n`;
    text += `    Operation Type: ${ep.operation_type}\n`;
    text += `    Request Format: ${ep.request_format}\n`;
    text += `    Response Format: ${ep.response_format}\n`;
    text += `    Request Body Fields: ${ep.request_body_fields.join(", ")}\n`;
    if (ep.headers) text += `    Headers: ${JSON.stringify(ep.headers)}\n`;
    if (ep.response_code_path) text += `    Response Code Path: ${ep.response_code_path}\n`;
    if (ep.response_description_path)
      text += `    Response Desc Path: ${ep.response_description_path}\n`;
    if (ep.success_code) text += `    Success Code: ${ep.success_code}\n`;
    if (ep.is_financial !== undefined)
      text += `    Financial Transaction: ${ep.is_financial ? "Yes" : "No"}\n`;
  }

  if (params.additional_notes) text += `\nAdditional Notes: ${params.additional_notes}\n`;
  return text;
}

// ─── Start ─────────────────────────────────────────────────────────────────────

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("🚀 mpay-config-generator MCP server running on stdio");
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
