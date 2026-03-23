import express from "express";
import { fileURLToPath } from "url";
import { dirname, resolve } from "path";
import { readFileSync } from "fs";
import { generateApiConfig, validateSql, refineConfig } from "./groq-client.js";
import { MPAY_SCHEMA, EXAMPLE_DATA } from "./schema.js";

// ── Load .env ──────────────────────────────────────────────────────────────────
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
} catch { /* rely on process env */ }

const app = express();
app.use(express.json({ limit: "2mb" }));
app.use(express.static(resolve(__dirname, "..", "public")));

// ── API Routes ─────────────────────────────────────────────────────────────────

// Get schema reference
app.get("/api/schema", (_req, res) => {
  res.json({ schema: MPAY_SCHEMA, example: EXAMPLE_DATA });
});

// Generate API config
app.post("/api/generate", async (req, res) => {
  try {
    const { requirements } = req.body;
    if (!requirements) return res.status(400).json({ error: "requirements is required" });

    const sql = await generateApiConfig(requirements);
    const validation = await validateSql(sql);
    res.json({ sql, validation });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Validate SQL
app.post("/api/validate", async (req, res) => {
  try {
    const { sql } = req.body;
    if (!sql) return res.status(400).json({ error: "sql is required" });

    const validation = await validateSql(sql);
    res.json({ validation });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Refine config
app.post("/api/refine", async (req, res) => {
  try {
    const { original_requirements, generated_sql, feedback } = req.body;
    if (!feedback) return res.status(400).json({ error: "feedback is required" });

    const sql = await refineConfig(original_requirements, generated_sql, feedback);
    const validation = await validateSql(sql);
    res.json({ sql, validation });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Start ──────────────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3456;
app.listen(PORT, () => {
  console.log(`\n🚀 mpay Config Generator UI running at http://localhost:${PORT}\n`);
});
