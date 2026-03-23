import Groq from "groq-sdk";
import { MPAY_SCHEMA, EXAMPLE_DATA } from "./schema.js";

// Lazy-init so .env is loaded before we read process.env
let _groq = null;
function groq() {
  if (!_groq) {
    _groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
  }
  return _groq;
}
function model() {
  return process.env.GROQ_MODEL || "llama-3.3-70b-versatile";
}

/**
 * Build the system prompt that teaches the LLM about the mpay schema
 */
function systemPrompt() {
  return `You are an expert database configuration assistant for the mpay payment platform.
Your job is to generate SQL INSERT scripts for integrating new APIs into the mpay system.

DATABASE SCHEMA:
${MPAY_SCHEMA}

EXAMPLE DATA (use this pattern):
${EXAMPLE_DATA}

RULES:
1. Always generate valid MS SQL Server INSERT statements.
2. Use SET IDENTITY_INSERT ON/OFF if explicit IDs are provided, otherwise let IDENTITY auto-generate.
3. For config_id references in ws_endpoint_config, use a DECLARE @configId variable approach:
   - First insert ws_config, then SELECT @configId = SCOPE_IDENTITY()
   - Reference @configId in subsequent inserts
4. Include clear comments explaining each section.
5. Use realistic placeholder patterns like {fieldName} in data_template.
6. Set appropriate timeouts (connection_timeout: 30000ms, read_timeout: 60000ms as defaults).
7. Match the request_format and response_format to what the API actually uses (JSON/XML).
8. Set guaranteed=1 for payment/financial transactions, 0 for inquiries.
9. Set reversal_type=AUTO for payments, NONE for inquiries.
10. Always wrap the entire script in a USE payapp_mpay_demo; GO block.
11. Return ONLY the SQL script, no markdown fences, no extra explanation.
`;
}

/**
 * Generate SQL configuration for a new API integration
 */
export async function generateApiConfig(requirements) {
  const response = await groq().chat.completions.create({
    model: model(),
    messages: [
      { role: "system", content: systemPrompt() },
      {
        role: "user",
        content: `Generate the complete SQL INSERT scripts for the following API integration:\n\n${requirements}`,
      },
    ],
    temperature: 0.2,
    max_tokens: 4096,
  });

  return response.choices[0]?.message?.content ?? "No response from LLM";
}

/**
 * Validate generated SQL (basic checks)
 */
export async function validateSql(sql) {
  const response = await groq().chat.completions.create({
    model: model(),
    messages: [
      { role: "system", content: systemPrompt() },
      {
        role: "user",
        content: `Review this SQL script for correctness against the mpay schema. Check:
1. All column names exist in the schema
2. Data types are compatible
3. Foreign key references are valid (config_id points to ws_config)
4. No missing required fields
5. Logical consistency (guaranteed, reversal_type, etc.)

Return a JSON object with:
- "valid": true/false
- "issues": [] (list of issues found, empty if valid)
- "suggestions": [] (optional improvements)

SQL to validate:
${sql}`,
      },
    ],
    temperature: 0.1,
    max_tokens: 2048,
  });

  const raw = response.choices[0]?.message?.content ?? "{}";
  try {
    // Try to parse as JSON, strip markdown fences if present
    const cleaned = raw.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
    return JSON.parse(cleaned);
  } catch {
    return { valid: false, issues: ["Could not parse validation response"], raw };
  }
}

/**
 * Conversational refinement — let the user ask follow-up questions
 */
export async function refineConfig(originalRequirements, generatedSql, feedback) {
  const response = await groq().chat.completions.create({
    model: model(),
    messages: [
      { role: "system", content: systemPrompt() },
      {
        role: "user",
        content: `Original requirements:\n${originalRequirements}`,
      },
      {
        role: "assistant",
        content: generatedSql,
      },
      {
        role: "user",
        content: `Please modify the SQL based on this feedback:\n${feedback}\n\nReturn ONLY the updated complete SQL script.`,
      },
    ],
    temperature: 0.2,
    max_tokens: 4096,
  });

  return response.choices[0]?.message?.content ?? "No response from LLM";
}
