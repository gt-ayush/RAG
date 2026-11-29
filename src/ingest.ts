import { createHash } from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import mammoth from 'mammoth';
import { simpleParser } from 'mailparser';
import * as XLSX from 'xlsx';
import type {
  Chunk,
  ChunkMetadata,
  Document,
  DocumentMetadata,
  Result,
  ValidationIssue,
} from './types.js';

export type ParseStatus = 'ok' | 'empty' | 'unsupported' | 'error';

export interface ParsedDocument {
  status: ParseStatus;
  source: string;
  document?: Document;
  issues: readonly ValidationIssue[];
}

/** Supported text-based file extensions for parsing (read as UTF-8 text). */
const SUPPORTED_TEXT_EXTENSIONS = new Set([
  '.txt', '.md', '.markdown', '.text',  // plain text
  '.html', '.htm',                      // HTML
  '.json',                              // JSON
  '.csv',                               // CSV
]);

/** Supported binary file extensions for parsing (read as Buffer). */
const SUPPORTED_BINARY_EXTENSIONS = new Set([
  '.pdf',                               // PDF (best-effort, uncompressed streams only)
  '.docx',                              // DOCX (WordprocessingML zip, text via mammoth)
  '.eml',                               // EML (RFC 822/MIME email, text via mailparser)
  '.xlsx',                              // XLSX (spreadsheet, cell values via SheetJS)
]);

function toDocumentId(sourcePath: string): string {
  return path.resolve(sourcePath);
}

function computeContentHash(content: string): string {
  return createHash('sha256').update(content, 'utf8').digest('hex');
}

function buildMetadata(sourcePath: string, content?: string): DocumentMetadata {
  const resolved = path.resolve(sourcePath);
  return {
    documentId: toDocumentId(resolved),
    source: resolved,
    ...(content !== undefined ? { contentHash: computeContentHash(content) } : {}),
  };
}

function normalizeText(content: string): string {
  return content.replace(/^\uFEFF/, '');
}

/**
 * Parse HTML content into plain text by stripping tags and decoding entities.
 */
function parseHtml(content: string): string {
  let text = content
    // Remove script and style elements
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    // Convert tables to markdown-style grid text before stripping tags
    .replace(/<table[\s\S]*?<\/table>/gi, (table) => parseTableFromHtml(table))
    // Remove HTML tags
    .replace(/<[^>]*>/g, ' ')
    // Decode common HTML entities
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_: string, code: string) => String.fromCharCode(parseInt(code, 10)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_: string, code: string) => String.fromCharCode(parseInt(code, 16)))
    // Collapse whitespace
    .replace(/\s+/g, ' ')
    .trim();
  return text;
}

/**
 * Convert HTML <table> elements to markdown-style grid text.
 * Each table becomes rows of cells separated by " | "; tables are separated
 * by blank lines. No Table type is created; plain-text extraction is the
 * baseline. Regex fallback — no cheerio dependency.
 */
export function parseTableFromHtml(html: string): string {
  const tables = html.match(/<table[\s\S]*?<\/table>/gi) || [];
  return tables.map((table) => tableToGrid(table)).join('\n\n');
}

function tableToGrid(table: string): string {
  const rows = table.match(/<tr[\s\S]*?<\/tr>/gi) || [];
  return rows
    .map((row) => {
      const cells = row.match(/<(th|td)[\s\S]*?<\/\1>/gi) || [];
      return cells
        .map((cell) => cell.replace(/<[^>]*>/g, '').trim())
        .join(' | ');
    })
    .join('\n');
}

/**
 * Parse JSON content by extracting all string values recursively.
 */
function parseJson(content: string): string {
  try {
    const parsed = JSON.parse(content);
    return extractStringsFromJson(parsed);
  } catch {
    throw new Error('invalid JSON');
  }
}

function extractStringsFromJson(value: unknown): string {
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return value.map((v) => extractStringsFromJson(v)).filter(Boolean).join(' ');
  if (value && typeof value === 'object') {
    return Object.values(value).map((v) => extractStringsFromJson(v)).filter(Boolean).join(' ');
  }
  return '';
}

/**
 * Parse CSV content into plain text by joining all field values.
 */
function parseCsv(content: string): string {
  const lines = content.split('\n');
  const rows = lines.map((line) => {
    const fields: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (char === '"') {
        inQuotes = !inQuotes;
      } else if (char === ',' && !inQuotes) {
        fields.push(current);
        current = '';
      } else {
        current += char;
      }
    }
    fields.push(current);
    return fields.join(' ');
  });
  return rows.filter((r) => r.trim().length > 0).join(' ');
}

/**
 * Parse PDF content by extracting text from uncompressed PDF content streams.
 * Note: This handles basic PDF text extraction; complex PDFs with compressed
 * streams or complex encodings may not extract text correctly.
 */
function parsePdf(content: Buffer): string {
  const text = content.toString('latin1');
  const textParts: string[] = [];
  // Find text between stream and endstream markers
  const streamRegex = /stream\r?\n([\s\S]*?)endstream/g;
  let match: RegExpExecArray | null;
  while ((match = streamRegex.exec(text)) !== null) {
    const streamContent = match[1] ?? '';
    // Extract text strings from PDF content stream (parenthesized strings)
    const textMatches = streamContent.match(/\(([^)]*)\)/g) || [];
    for (const match of textMatches) {
      const text = match.slice(1, -1);
      if (text.length > 0) {
        textParts.push(text);
      }
    }
  }
  return textParts.join(' ');
}

/**
 * Parse a DOCX buffer by extracting text from the wordprocessingML XML inside
 * the DOCX zip using mammoth. Only body paragraph text is returned; headers,
 * footers, tables, and images are not extracted in this baseline.
 */
async function parseDocx(buffer: Buffer): Promise<string> {
  const result = await mammoth.extractRawText({ buffer });
  return result.value ?? '';
}

/**
 * Parse an EML buffer by extracting the subject and plain-text body using
 * mailparser. Attachments are listed by mailparser but not parsed; only the
 * message body text is returned.
 */
async function parseEml(buffer: Buffer): Promise<string> {
  const parsed = await simpleParser(buffer);
  const parts = [parsed.subject ?? '', parsed.text ?? ''].filter(Boolean);
  return parts.join('\n');
}

/**
 * Parse an XLSX buffer by reading every sheet and converting each to CSV via
 * SheetJS. Cell values are returned as plain text; formulas, styles, and
 * charts are not preserved in this baseline.
 */
async function parseXlsx(buffer: Buffer): Promise<string> {
  const workbook = XLSX.read(buffer, { type: 'buffer' });
  const sheets = workbook.SheetNames.map((name) => {
    const worksheet = workbook.Sheets[name];
    if (!worksheet) {
      return '';
    }
    return XLSX.utils.sheet_to_csv(worksheet);
  });
  return sheets.join('\n');
}

/**
 * Load and parse a single source file into a Document.
 * Reports unsupported, empty, missing, or unreadable inputs explicitly and does
 * not log document contents or secrets.
 */
export async function parseSourceFile(sourcePath: string): Promise<ParsedDocument> {
  const resolved = path.resolve(sourcePath);
  const ext = path.extname(resolved).toLowerCase();

  try {
    const fileStat = await stat(resolved);
    if (!fileStat.isFile()) {
      return {
        status: 'error',
        source: resolved,
        issues: [{ path: resolved, message: 'source is not a regular file' }],
      };
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'unable to access source';
    return {
      status: 'error',
      source: resolved,
      issues: [{ path: resolved, message }],
    };
  }

  if (!SUPPORTED_TEXT_EXTENSIONS.has(ext) && !SUPPORTED_BINARY_EXTENSIONS.has(ext)) {
    return {
      status: 'unsupported',
      source: resolved,
      issues: [
        {
          path: resolved,
          message: `unsupported file format "${ext || '(none)'}"; supported baseline formats: ${[...SUPPORTED_TEXT_EXTENSIONS, ...SUPPORTED_BINARY_EXTENSIONS].join(', ')}`,
        },
      ],
    };
  }

  try {
    if (SUPPORTED_BINARY_EXTENSIONS.has(ext)) {
      const buffer = await readFile(resolved);
      return ingestBuffer(resolved, buffer);
    }

    // Text-based formats
    const raw = await readFile(resolved, 'utf8');
    let content: string;

    switch (ext) {
      case '.html':
      case '.htm':
        content = parseHtml(raw);
        break;
      case '.json':
        content = parseJson(raw);
        break;
      case '.csv':
        content = parseCsv(raw);
        break;
      default:
        content = normalizeText(raw);
    }

    if (content.trim().length === 0) {
      return {
        status: 'empty',
        source: resolved,
        issues: [{ path: resolved, message: 'document is empty or contains only whitespace' }],
      };
    }

    const metadata = buildMetadata(resolved, content);
    const document: Document = {
      id: metadata.documentId,
      content,
      metadata,
    };

    return {
      status: 'ok',
      source: resolved,
      document,
      issues: [],
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'failed to read or parse source';
    return {
      status: 'error',
      source: resolved,
      issues: [{ path: resolved, message }],
    };
  }
}

/** Options reserved for future binary-format parser configuration. */
export interface IngestBufferOptions {
  // Reserved for future binary parser options (e.g. PDF page range).
}

/**
 * Parse a buffer into a Document without re-reading from disk.
 * Dispatches to the format-specific parser by extension and reports
 * unsupported, empty, or unreadable inputs explicitly. Text-based formats
 * (HTML, JSON, CSV) are decoded as UTF-8 before parsing; binary formats
 * (PDF, DOCX, XLSX, EML) are parsed from the Buffer directly.
 */
export async function ingestBuffer(
  sourcePath: string,
  buffer: Buffer,
  options: IngestBufferOptions = {},
): Promise<ParsedDocument> {
  const resolved = path.resolve(sourcePath);
  const ext = path.extname(resolved).toLowerCase();
  void options; // reserved for future parser-specific configuration

  let content: string;
  try {
    switch (ext) {
      case '.html':
      case '.htm':
        content = parseHtml(buffer.toString('utf8'));
        break;
      case '.json':
        content = parseJson(buffer.toString('utf8'));
        break;
      case '.csv':
        content = parseCsv(buffer.toString('utf8'));
        break;
      case '.pdf':
        content = await parsePdf(buffer);
        break;
      case '.docx':
        content = await parseDocx(buffer);
        break;
      case '.eml':
        content = await parseEml(buffer);
        break;
      case '.xlsx':
        content = await parseXlsx(buffer);
        break;
      default:
        return {
          status: 'unsupported',
          source: resolved,
          issues: [
            {
              path: resolved,
              message: `unsupported file format "${ext || '(none)'}"`,
            },
          ],
        };
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'failed to parse binary buffer';
    return {
      status: 'error',
      source: resolved,
      issues: [{ path: resolved, message }],
    };
  }

  if (content.trim().length === 0) {
    return {
      status: 'empty',
      source: resolved,
      issues: [{ path: resolved, message: 'document is empty or contains only whitespace' }],
    };
  }

  const metadata = buildMetadata(resolved, content);
  const document: Document = {
    id: metadata.documentId,
    content,
    metadata,
  };
  return {
    status: 'ok',
    source: resolved,
    document,
    issues: [],
  };
}

export interface ChunkingOptions {
  /** Maximum chunk size in characters (baseline deterministic strategy). */
  chunkSize: number;
  /** Overlap between consecutive chunks in characters. */
  chunkOverlap: number;
}

const DEFAULT_CHUNKING_OPTIONS: ChunkingOptions = {
  chunkSize: 512,
  chunkOverlap: 50,
};

export function validateChunkingOptions(
  options: Partial<ChunkingOptions> = {},
): Result<ChunkingOptions> {
  const chunkSize = options.chunkSize ?? DEFAULT_CHUNKING_OPTIONS.chunkSize;
  const chunkOverlap = options.chunkOverlap ?? DEFAULT_CHUNKING_OPTIONS.chunkOverlap;
  const issues: ValidationIssue[] = [];

  if (!Number.isInteger(chunkSize) || chunkSize <= 0) {
    issues.push({ path: 'chunkSize', message: 'must be a positive integer' });
  }
  if (!Number.isInteger(chunkOverlap) || chunkOverlap < 0) {
    issues.push({ path: 'chunkOverlap', message: 'must be a non-negative integer' });
  }
  if (
    Number.isInteger(chunkSize) &&
    Number.isInteger(chunkOverlap) &&
    chunkSize > 0 &&
    chunkOverlap >= 0 &&
    chunkOverlap >= chunkSize
  ) {
    issues.push({ path: 'chunkOverlap', message: 'must be less than chunkSize' });
  }

  if (issues.length > 0) {
    return { ok: false, issues };
  }

  return { ok: true, value: { chunkSize, chunkOverlap } };
}

function buildChunkId(documentId: string, index: number): string {
  return `${documentId}::chunk::${index}`;
}

/**
 * Deterministically split a document into overlapping character chunks while
 * preserving source traceability metadata and offsets.
 */
export function chunkDocument(
  document: Document,
  options: Partial<ChunkingOptions> = {},
): Result<readonly Chunk[]> {
  const validated = validateChunkingOptions(options);
  if (!validated.ok) {
    return validated;
  }

  const { chunkSize, chunkOverlap } = validated.value;
  const content = document.content;
  if (content.length === 0) {
    return { ok: true, value: [] };
  }

  const chunks: Chunk[] = [];
  const step = chunkSize - chunkOverlap;
  let start = 0;
  let index = 0;

  while (start < content.length) {
    const end = Math.min(start + chunkSize, content.length);
    const chunkContent = content.slice(start, end);
    const chunkId = buildChunkId(document.id, index);
    const metadata: ChunkMetadata = {
      ...document.metadata,
      documentId: document.id,
      source: document.metadata.source,
      chunkId,
      chunkIndex: index,
      startOffset: start,
      endOffset: end,
    };

    chunks.push({
      id: chunkId,
      documentId: document.id,
      content: chunkContent,
      index,
      metadata,
    });

    if (end >= content.length) {
      break;
    }

    start += step;
    index += 1;
  }

  return { ok: true, value: chunks };
}

export interface IngestFileResult {
  source: string;
  parse: ParsedDocument;
  chunks?: readonly Chunk[];
  chunkIssues?: readonly ValidationIssue[];
}

export interface IngestBatch {
  files: readonly IngestFileResult[];
  /** Deterministic, deduplicated chunks by chunk id across the batch. */
  chunks: readonly Chunk[];
  duplicatesSkipped: number;
}

/**
 * Parse and chunk multiple sources. Per-file failures/unsupported/empty inputs
 * are reported explicitly without aborting the rest of the batch.
 * Repeated runs over the same unchanged inputs produce identical chunk records.
 */
export async function ingestSources(
  sourcePaths: readonly string[],
  options: Partial<ChunkingOptions> = {},
): Promise<IngestBatch> {
  const files: IngestFileResult[] = [];
  const byChunkId = new Map<string, Chunk>();
  let duplicatesSkipped = 0;

  for (const sourcePath of sourcePaths) {
    const parse = await parseSourceFile(sourcePath);
    if (parse.status !== 'ok' || !parse.document) {
      files.push({ source: parse.source, parse });
      continue;
    }

    const chunked = chunkDocument(parse.document, options);
    if (!chunked.ok) {
      files.push({
        source: parse.source,
        parse,
        chunkIssues: chunked.issues,
      });
      continue;
    }

    files.push({
      source: parse.source,
      parse,
      chunks: chunked.value,
      chunkIssues: [],
    });

    for (const chunk of chunked.value) {
      if (byChunkId.has(chunk.id)) {
        duplicatesSkipped += 1;
        continue;
      }
      byChunkId.set(chunk.id, chunk);
    }
  }

  return {
    files,
    chunks: [...byChunkId.values()],
    duplicatesSkipped,
  };
}


