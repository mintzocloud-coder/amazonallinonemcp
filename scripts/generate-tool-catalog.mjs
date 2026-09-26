#!/usr/bin/env node
// Generates src/mcp/tool-catalog.generated.ts from every
// server.registerTool('name', { description: '...' }) call found in
// src/mcp/register-*.ts. Idempotent: identical input always produces
// identical output. Fails loudly if zero tools are found.
//
// This keeps the catalog fresh without hand-maintaining a tool list:
// other workers can freely add/remove tools in register-*.ts files and
// the catalog is rebuilt by `npm run check:tools` (which always runs
// before typecheck in `npm run ci`).
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const mcpDir = join(repoRoot, 'src', 'mcp');
const outPath = join(mcpDir, 'tool-catalog.generated.ts');

const ESCAPES = { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f', v: '\v', '0': '\0' };

function unescapeJsString(raw) {
  return raw.replace(/\\(u\{[0-9a-fA-F]+\}|u[0-9a-fA-F]{4}|x[0-9a-fA-F]{2}|.)/g, (m, seq) => {
    if (seq.startsWith('u{')) return String.fromCodePoint(parseInt(seq.slice(2, -1), 16));
    if (seq.startsWith('u')) return String.fromCharCode(parseInt(seq.slice(1), 16));
    if (seq.startsWith('x')) return String.fromCharCode(parseInt(seq.slice(1), 16));
    return ESCAPES[seq] ?? seq;
  });
}

// Parse a JS string literal starting at source[index] (the quote char).
// Returns { value, endIndex } where endIndex is the index after the closing quote.
function parseString(source, index) {
  const quote = source[index];
  let out = '';
  let i = index + 1;
  while (i < source.length) {
    const ch = source[i];
    if (ch === '\\') {
      // Keep the raw escape sequence for later unescaping.
      out += source.slice(i, i + 2);
      i += 2;
      continue;
    }
    if (ch === quote) return { value: unescapeJsString(out), endIndex: i + 1 };
    out += ch;
    i++;
  }
  throw new Error(`unterminated string literal starting at offset ${index}`);
}

const isQuote = ch => ch === "'" || ch === '"' || ch === '`';
const isIdChar = ch => /[A-Za-z0-9_$]/.test(ch);

// Skip whitespace and JS comments from index; returns the next real index.
function skipTrivia(source, index) {
  let i = index;
  while (i < source.length) {
    const ch = source[i];
    if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r' || ch === '\f' || ch === '\v') { i++; continue; }
    if (ch === '/' && source[i + 1] === '/') {
      while (i < source.length && source[i] !== '\n') i++;
      continue;
    }
    if (ch === '/' && source[i + 1] === '*') {
      i += 2;
      while (i < source.length && !(source[i] === '*' && source[i + 1] === '/')) i++;
      i += 2;
      continue;
    }
    break;
  }
  return i;
}

// Skip one arbitrary JS value/expression; returns the index right after it.
// String-aware so braces inside strings don't confuse depth tracking.
function skipValue(source, index) {
  let i = skipTrivia(source, index);
  const stack = [];
  while (i < source.length) {
    const ch = source[i];
    if (isQuote(ch)) {
      i = parseString(source, i).endIndex;
      continue;
    }
    if (ch === '/' && (source[i + 1] === '/' || source[i + 1] === '*')) { i = skipTrivia(source, i); continue; }
    if (ch === '(' || ch === '[' || ch === '{') { stack.push(ch); i++; continue; }
    if (ch === ')' || ch === ']' || ch === '}') {
      if (stack.length === 0) return i; // end of the enclosing value
      stack.pop();
      i++;
      continue;
    }
    if ((ch === ',' || ch === ':') && stack.length === 0) return i;
    i++;
  }
  return i;
}

// Find the value string of the `description` key inside an object literal that
// starts at openBraceIndex (index of '{'). Returns the decoded description.
function extractDescription(source, openBraceIndex) {
  let i = openBraceIndex + 1;
  let depth = 1;
  while (i < source.length && depth > 0) {
    i = skipTrivia(source, i);
    if (i >= source.length) break;
    const ch = source[i];
    if (isQuote(ch)) {
      // Could be a computed key or a value; only the top-level
      // `description: '...'` key pattern matters to us.
      i = parseString(source, i).endIndex;
      continue;
    }
    if (ch === '{' || ch === '[' || ch === '(') { depth++; i++; continue; }
    if (ch === '}' || ch === ']' || ch === ')') { depth--; i++; continue; }
    if (depth === 1 && (isIdChar(ch) || ch === '"' || ch === "'")) {
      // Read a potential key.
      let key;
      if (isQuote(ch)) {
        const parsed = parseString(source, i);
        key = parsed.value;
        i = parsed.endIndex;
      } else {
        const start = i;
        while (i < source.length && isIdChar(source[i])) i++;
        key = source.slice(start, i);
      }
      i = skipTrivia(source, i);
      if (source[i] !== ':') { i = skipValue(source, i); continue; }
      i = skipTrivia(source, i + 1);
      if (key === 'description') {
        if (!isQuote(source[i])) {
          throw new Error(`description for a tool is not a string literal at offset ${i}`);
        }
        return parseString(source, i).value;
      }
      i = skipValue(source, i);
      continue;
    }
    i++;
  }
  throw new Error('no description key found in a registerTool options object');
}

function extractTools(source, path) {
  const tools = [];
  const pattern = /\.registerTool\s*\(/g;
  let match;
  while ((match = pattern.exec(source)) !== null) {
    let i = skipTrivia(source, match.index + match[0].length);
    if (!isQuote(source[i])) {
      throw new Error(`${path}: registerTool name is not a string literal`);
    }
    const name = parseString(source, i);
    i = skipTrivia(source, name.endIndex);
    if (source[i] !== ',') throw new Error(`${path}: expected ',' after tool name '${name.value}'`);
    i = skipTrivia(source, i + 1);
    if (source[i] !== '{') throw new Error(`${path}: expected options object for tool '${name.value}'`);
    const description = extractDescription(source, i);
    tools.push({ name: name.value, description });
    // Advance past this call so nested registerTool-like text can't double count.
    pattern.lastIndex = i;
  }
  return tools;
}

const registerFiles = (await readdir(mcpDir))
  .filter(f => f.startsWith('register-') && f.endsWith('.ts'))
  .sort();

const catalog = [];
for (const file of registerFiles) {
  const path = join(mcpDir, file);
  const source = await readFile(path, 'utf8');
  for (const tool of extractTools(source, file)) catalog.push({ ...tool, file });
}

if (catalog.length === 0) {
  console.error('FATAL: generate-tool-catalog found ZERO tools in src/mcp/register-*.ts — refusing to write an empty catalog.');
  process.exit(1);
}

const seen = new Set();
const unique = [];
for (const tool of catalog) {
  if (seen.has(tool.name)) {
    console.error(`WARNING: duplicate tool name '${tool.name}' also in ${tool.file}; keeping first occurrence.`);
    continue;
  }
  seen.add(tool.name);
  unique.push(tool);
}

const entries = unique
  .map(t => `  { name: ${JSON.stringify(t.name)}, description: ${JSON.stringify(t.description)} }, // ${t.file}`)
  .join('\n');

const output = `// GENERATED by scripts/generate-tool-catalog.mjs — do not edit by hand.
// Rebuilt automatically by \`npm run check:tools\` (runs before typecheck in \`npm run ci\`).
// Source of truth: registerTool('name', { description: '...' }) calls in src/mcp/register-*.ts.
export interface ToolCatalogEntry {
  name: string;
  description: string;
}

export const TOOL_CATALOG: ToolCatalogEntry[] = [
${entries}
];

export const TOOL_COUNT: number = TOOL_CATALOG.length;
`;

await writeFile(outPath, output);
console.log(`Tool catalog generated: ${unique.length} tools from ${registerFiles.length} register files -> ${basename(outPath)}`);
