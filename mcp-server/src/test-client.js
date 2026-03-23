/**
 * Test client — spawns the MCP server as a subprocess and calls its tools
 * Usage: node src/test-client.js
 */
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { fileURLToPath } from "url";
import { dirname, resolve } from "path";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

async function main() {
  console.log("═".repeat(70));
  console.log("  mpay Config Generator MCP — Test Client");
  console.log("═".repeat(70));

  // 1. Connect to MCP server
  console.log("\n🔌 Connecting to MCP server...");
  const transport = new StdioClientTransport({
    command: "node",
    args: [resolve(__dirname, "index.js")],
  });

  const client = new Client({ name: "test-client", version: "1.0.0" });
  await client.connect(transport);
  console.log("✅ Connected!\n");

  // 2. List available tools
  console.log("📋 Available tools:");
  const { tools } = await client.listTools();
  for (const tool of tools) {
    console.log(`   • ${tool.name} — ${tool.description?.slice(0, 80)}...`);
  }

  // 3. List resources
  console.log("\n📚 Available resources:");
  const { resources } = await client.listResources();
  for (const r of resources) {
    console.log(`   • ${r.name} (${r.uri})`);
  }

  // 4. Test: get_mpay_schema
  console.log("\n" + "─".repeat(70));
  console.log("TEST 1: get_mpay_schema");
  console.log("─".repeat(70));
  const schemaResult = await client.callTool({ name: "get_mpay_schema", arguments: {} });
  console.log(schemaResult.content[0].text.slice(0, 300) + "...\n");

  // 5. Test: generate_api_config — a realistic scenario
  console.log("─".repeat(70));
  console.log("TEST 2: generate_api_config (Easypaisa Bill Payment)");
  console.log("─".repeat(70));
  const genResult = await client.callTool({
    name: "generate_api_config",
    arguments: {
      api_name: "Easypaisa Bill Payment",
      base_url: "https://api.easypaisa.com/v1",
      api_type: "REST",
      endpoints: [
        {
          path: "/bills/inquiry",
          method: "POST",
          operation_type: "BILL_INQUIRY",
          request_body_fields: ["consumerNumber", "companyCode"],
          request_format: "JSON",
          response_format: "JSON",
          headers: {
            "Content-Type": "application/json",
            "X-Channel": "MPAY",
            Authorization: "Bearer {token}",
          },
          response_code_path: "$.responseCode",
          response_description_path: "$.responseMessage",
          success_code: "0000",
          is_financial: false,
        },
        {
          path: "/bills/payment",
          method: "POST",
          operation_type: "BILL_PAYMENT",
          request_body_fields: [
            "consumerNumber",
            "companyCode",
            "amount",
            "tranAuthId",
            "tranDate",
          ],
          request_format: "JSON",
          response_format: "JSON",
          headers: {
            "Content-Type": "application/json",
            "X-Channel": "MPAY",
            Authorization: "Bearer {token}",
          },
          response_code_path: "$.responseCode",
          response_description_path: "$.responseMessage",
          success_code: "0000",
          is_financial: true,
        },
      ],
      host_id: 201,
      queue_name: "easypaisa-bill-queue",
      queue_type: "KAFKA",
      additional_notes:
        "Token-based auth with OAuth2. The token endpoint is /auth/token. Company codes should map to utility company IDs.",
    },
  });
  console.log(genResult.content[0].text);

  // 6. Test: validate_mpay_sql with a deliberately bad script
  console.log("\n" + "─".repeat(70));
  console.log("TEST 3: validate_mpay_sql (bad script)");
  console.log("─".repeat(70));
  const badSql = `
INSERT INTO ws_config (base_url, type, unknown_column) VALUES ('https://bad.com', 'REST', 'oops');
INSERT INTO ws_endpoint_config (data_template, config_id) VALUES ('{}', 999);
  `;
  const valResult = await client.callTool({
    name: "validate_mpay_sql",
    arguments: { sql_script: badSql },
  });
  console.log(valResult.content[0].text);

  // Done
  console.log("\n" + "═".repeat(70));
  console.log("  All tests completed!");
  console.log("═".repeat(70));

  await client.close();
  process.exit(0);
}

main().catch((err) => {
  console.error("Test failed:", err);
  process.exit(1);
});
