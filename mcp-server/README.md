# mpay Config Generator — MCP Server

An MCP server that uses **Groq LLM (llama-3.3-70b-versatile)** to automatically generate SQL INSERT scripts for configuring new API integrations in the mpay payment platform.

## Architecture

```
┌─────────────────────┐      stdio        ┌──────────────────────┐
│  VS Code / Copilot  │◄────────────────►│  MCP Server (Node)   │
│  (MCP Client)       │                   │                      │
└─────────────────────┘                   │  ┌────────────────┐  │
                                          │  │  Schema Ref    │  │
                                          │  │  (schema.js)   │  │
                                          │  └────────────────┘  │
                                          │  ┌────────────────┐  │
                                          │  │  Groq LLM      │  │
                                          │  │  (groq-client)  │  │
                                          │  └────────────────┘  │
                                          └──────────────────────┘
                                                    │
                                                    ▼
                                          ┌──────────────────────┐
                                          │  Groq Cloud API      │
                                          │  llama-3.3-70b       │
                                          └──────────────────────┘
```

## MCP Tools

| Tool | Description |
|------|-------------|
| `generate_api_config` | Takes structured API requirements → generates complete SQL INSERT scripts for all 3 tables |
| `validate_mpay_sql` | Validates any SQL script against the mpay schema (columns, types, FKs, logic) |
| `refine_api_config` | Iteratively refine a generated script based on feedback |
| `get_mpay_schema` | Returns the full schema reference + example data |

## Quick Start

```bash
cd mcp-server
npm install
npm test        # runs the end-to-end test client
```

## Usage from VS Code Copilot Chat

The `.vscode/mcp.json` is already configured. In Copilot Chat you can ask:

> "Generate the mpay configuration for a new JazzCash fund transfer API at https://api.jazzcash.com/v3 with endpoints POST /transfer/inquiry and POST /transfer/execute"

The MCP tools will be available automatically.

## Database Tables

- **ws_config** — Base API provider config (base_url, type)
- **ws_endpoint_config** — Per-endpoint config (template, headers, response paths, timeouts)
- **ws_req_param_details** — Transaction routing and parameter mapping

## Files

```
mcp-server/
├── .env                  # Groq API key
├── package.json
└── src/
    ├── index.js          # MCP server (tools, resources)
    ├── groq-client.js    # Groq LLM integration
    ├── schema.js         # mpay schema + example data
    └── test-client.js    # E2E test client
```
