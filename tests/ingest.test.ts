import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ingestBuffer,
  parseSourceFile,
  parseTableFromHtml,
} from '../src/ingest.js';
import * as XLSX from 'xlsx';

async function makeTempDir(): Promise<string> {
  return mkdtemp(path.join(os.tmpdir(), 'rag-ingest-'));
}

describe('parseSourceFile', () => {
  it('parses a supported text file', async () => {
    const dir = await makeTempDir();
    const file = path.join(dir, 'note.txt');
    await writeFile(file, 'Hello RAG\nSecond line', 'utf8');

    const result = await parseSourceFile(file);

    expect(result.status).toBe('ok');
    expect(result.issues).toEqual([]);
    expect(result.document?.content).toContain('Hello RAG');
    expect(result.document?.metadata.source).toBe(path.resolve(file));
    expect(result.document?.id).toBe(path.resolve(file));
  });

  it('reports empty documents explicitly', async () => {
    const dir = await makeTempDir();
    const file = path.join(dir, 'empty.md');
    await writeFile(file, '   \n\t', 'utf8');

    const result = await parseSourceFile(file);

    expect(result.status).toBe('empty');
    expect(result.document).toBeUndefined();
    expect(result.issues[0]?.message).toMatch(/empty/i);
  });

  it('reports unsupported formats explicitly', async () => {
    const dir = await makeTempDir();
    const file = path.join(dir, 'scan.xyz');
    await writeFile(file, 'binary garbage content', 'utf8');

    const result = await parseSourceFile(file);

    expect(result.status).toBe('unsupported');
    expect(result.document).toBeUndefined();
    expect(result.issues[0]?.message).toMatch(/unsupported file format/i);
  });

  it('reports missing/unreadable sources explicitly', async () => {
    const dir = await makeTempDir();
    const file = path.join(dir, 'missing.txt');

    const result = await parseSourceFile(file);

    expect(result.status).toBe('error');
    expect(result.document).toBeUndefined();
    expect(result.issues.length).toBeGreaterThan(0);
    expect(result.issues[0]?.path).toBe(path.resolve(file));
  });

  it('reports non-file paths explicitly', async () => {
    const dir = await makeTempDir();
    const subdir = path.join(dir, 'folder');
    await mkdir(subdir);

    const result = await parseSourceFile(subdir);

    expect(result.status).toBe('error');
    expect(result.issues[0]?.message).toMatch(/not a regular file/i);
  });

  it('parses HTML files and extracts text content', async () => {
    const dir = await makeTempDir();
    const file = path.join(dir, 'page.html');
    await writeFile(
      file,
      '<html><head><title>Test Page</title></head><body><h1>Hello World</h1><p>This is a <b>test</b> paragraph.</p></body></html>',
      'utf8'
    );

    const result = await parseSourceFile(file);

    expect(result.status).toBe('ok');
    expect(result.document?.content).toContain('Hello World');
    expect(result.document?.content).toContain('This is a test paragraph');
    expect(result.document?.content).not.toContain('<html>');
    expect(result.document?.content).not.toContain('<p>');
  });

  it('parses JSON files and extracts string values', async () => {
    const dir = await makeTempDir();
    const file = path.join(dir, 'data.json');
    await writeFile(
      file,
      JSON.stringify({ name: 'John Doe', role: 'Engineer', skills: ['Rust', 'TypeScript'] }),
      'utf8'
    );

    const result = await parseSourceFile(file);

    expect(result.status).toBe('ok');
    expect(result.document?.content).toContain('John Doe');
    expect(result.document?.content).toContain('Engineer');
    expect(result.document?.content).toContain('Rust');
    expect(result.document?.content).toContain('TypeScript');
  });

  it('parses JSON files with invalid JSON as error', async () => {
    const dir = await makeTempDir();
    const file = path.join(dir, 'bad.json');
    await writeFile(file, '{invalid json', 'utf8');

    const result = await parseSourceFile(file);

    expect(result.status).toBe('error');
    expect(result.document).toBeUndefined();
    expect(result.issues[0]?.message).toMatch(/invalid JSON/i);
  });

  it('parses CSV files and extracts field values', async () => {
    const dir = await makeTempDir();
    const file = path.join(dir, 'data.csv');
    await writeFile(file, 'name,role,skill\nJohn Doe,Engineer,Rust\nJane Smith,Designer,TypeScript', 'utf8');

    const result = await parseSourceFile(file);

    expect(result.status).toBe('ok');
    expect(result.document?.content).toContain('John Doe');
    expect(result.document?.content).toContain('Engineer');
    expect(result.document?.content).toContain('Rust');
    expect(result.document?.content).toContain('Jane Smith');
    expect(result.document?.content).toContain('Designer');
    expect(result.document?.content).toContain('TypeScript');
  });

  it('parses PDF files and extracts text content', async () => {
    const dir = await makeTempDir();
    const file = path.join(dir, 'document.pdf');
    // Minimal PDF with a text stream containing "Hello PDF World"
    const pdfContent = Buffer.from(
      '%PDF-1.4\nstream\n(Hello PDF World)\nendstream\n%%EOF',
      'latin1'
    );
    await writeFile(file, pdfContent);

    const result = await parseSourceFile(file);

    expect(result.status).toBe('ok');
    expect(result.document?.content).toContain('Hello PDF World');
  });

  it('parses PDF files with no text content as empty', async () => {
    const dir = await makeTempDir();
    const file = path.join(dir, 'empty.pdf');
    await writeFile(file, '%PDF-1.4', 'utf8');

    const result = await parseSourceFile(file);

    expect(result.status).toBe('empty');
    expect(result.document).toBeUndefined();
    expect(result.issues[0]?.message).toMatch(/empty/i);
  });
});

describe('ingestBuffer', () => {
  const pdfBuffer = Buffer.from('%PDF-1.4\nstream\n(Hello PDF World)\nendstream\n%%EOF', 'latin1');

  it('parses a PDF buffer and returns non-empty content with a contentHash', async () => {
    const result = await ingestBuffer('/tmp/rag/document.pdf', pdfBuffer);

    expect(result.status).toBe('ok');
    expect(result.document).toBeDefined();
    expect(result.document?.content).toContain('Hello PDF World');
    expect(result.document?.metadata.contentHash).toBeDefined();
    expect(result.issues).toEqual([]);
  });

  it('reports an empty PDF buffer as empty', async () => {
    const result = await ingestBuffer('/tmp/rag/empty.pdf', Buffer.from('%PDF-1.4', 'utf8'));

    expect(result.status).toBe('empty');
    expect(result.document).toBeUndefined();
    expect(result.issues[0]?.message).toMatch(/empty/i);
  });

  it('reports an unsupported format explicitly', async () => {
    const result = await ingestBuffer('/tmp/rag/archive.zip', Buffer.from('PK\x03\x04', 'binary'));

    expect(result.status).toBe('unsupported');
    expect(result.document).toBeUndefined();
    expect(result.issues[0]?.message).toMatch(/unsupported file format/i);
  });

  it('dispatches .pdf files from disk through ingestBuffer', async () => {
    const dir = await makeTempDir();
    const file = path.join(dir, 'document.pdf');
    await writeFile(file, pdfBuffer);

    const result = await parseSourceFile(file);

    expect(result.status).toBe('ok');
    expect(result.document?.content).toContain('Hello PDF World');
  });

  it('parses an HTML buffer through ingestBuffer', async () => {
    const htmlBuffer = Buffer.from(
      '<html><body><h1>Hello HTML</h1><p>Paragraph text</p></body></html>',
      'utf8'
    );
    const result = await ingestBuffer('/tmp/rag/page.html', htmlBuffer);

    expect(result.status).toBe('ok');
    expect(result.document?.content).toContain('Hello HTML');
    expect(result.document?.content).toContain('Paragraph text');
    expect(result.document?.metadata.contentHash).toBeDefined();
  });

  it('parses a JSON buffer through ingestBuffer', async () => {
    const jsonBuffer = Buffer.from(
      JSON.stringify({ name: 'Jane', role: 'Engineer', skills: ['Rust', 'TypeScript'] }),
      'utf8'
    );
    const result = await ingestBuffer('/tmp/rag/data.json', jsonBuffer);

    expect(result.status).toBe('ok');
    expect(result.document?.content).toContain('Jane');
    expect(result.document?.content).toContain('Engineer');
    expect(result.document?.metadata.contentHash).toBeDefined();
  });

  it('parses a CSV buffer through ingestBuffer', async () => {
    const csvBuffer = Buffer.from(
      'name,role,skill\nJohn Doe,Engineer,Rust\nJane Smith,Designer,TypeScript',
      'utf8'
    );
    const result = await ingestBuffer('/tmp/rag/data.csv', csvBuffer);

    expect(result.status).toBe('ok');
    expect(result.document?.content).toContain('John Doe');
    expect(result.document?.content).toContain('Engineer');
    expect(result.document?.metadata.contentHash).toBeDefined();
  });

  it('reports an empty HTML buffer as empty', async () => {
    const result = await ingestBuffer('/tmp/rag/empty.html', Buffer.from('   ', 'utf8'));

    expect(result.status).toBe('empty');
    expect(result.document).toBeUndefined();
    expect(result.issues[0]?.message).toMatch(/empty/i);
  });

  it('reports invalid JSON buffer as error', async () => {
    const result = await ingestBuffer('/tmp/rag/bad.json', Buffer.from('{invalid json', 'utf8'));

    expect(result.status).toBe('error');
    expect(result.document).toBeUndefined();
    expect(result.issues[0]?.message).toMatch(/invalid JSON/i);
  });
});

describe('parseDocx', () => {
  function crc32(buf: Buffer): number {
    let crc = 0xFFFFFFFF;
    for (let i = 0; i < buf.length; i++) {
      crc ^= buf[i];
      for (let j = 0; j < 8; j++) {
        crc = (crc >>> 1) ^ (0xedb88320 & (-(crc & 1) | 0));
      }
    }
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }

  function buildDocxBuffer(files: Record<string, string>): Buffer {
    const entries = Object.entries(files).map(([name, content]) => ({
      name,
      data: Buffer.from(content, 'utf8'),
    }));

    const parts: Buffer[] = [];
    const centralDirParts: Buffer[] = [];

    for (const entry of entries) {
      const localHeaderOffset = parts.reduce((sum, part) => sum + part.length, 0);
      const nameBuf = Buffer.from(entry.name, 'utf8');
      const crc = crc32(entry.data);

      // Local file header (stored, method 0)
      const localHeader = Buffer.alloc(30);
      localHeader.writeUInt32LE(0x04034b50, 0); // PK\x03\x04
      localHeader.writeUInt16LE(20, 4); // version needed
      localHeader.writeUInt16LE(0, 6); // flag
      localHeader.writeUInt16LE(0, 8); // method = stored
      localHeader.writeUInt16LE(0, 10); // mod time
      localHeader.writeUInt16LE(0, 12); // mod date
      localHeader.writeUInt32LE(crc, 14);
      localHeader.writeUInt32LE(entry.data.length, 18); // compressed size
      localHeader.writeUInt32LE(entry.data.length, 22); // uncompressed size
      localHeader.writeUInt16LE(nameBuf.length, 26);
      localHeader.writeUInt16LE(0, 28); // extra length

      parts.push(localHeader, nameBuf, entry.data);

      // Central directory header
      const cdHeader = Buffer.alloc(46);
      cdHeader.writeUInt32LE(0x02014b50, 0); // PK\x01\x02
      cdHeader.writeUInt16LE(20, 4); // version made by
      cdHeader.writeUInt16LE(20, 6); // version needed
      cdHeader.writeUInt16LE(0, 8);
      cdHeader.writeUInt16LE(0, 10); // method
      cdHeader.writeUInt16LE(0, 12);
      cdHeader.writeUInt16LE(0, 14);
      cdHeader.writeUInt32LE(crc, 16);
      cdHeader.writeUInt32LE(entry.data.length, 20);
      cdHeader.writeUInt32LE(entry.data.length, 24);
      cdHeader.writeUInt16LE(nameBuf.length, 28);
      cdHeader.writeUInt16LE(0, 30);
      cdHeader.writeUInt16LE(0, 32);
      cdHeader.writeUInt16LE(0, 34); // disk start
      cdHeader.writeUInt16LE(0, 36);
      cdHeader.writeUInt32LE(0, 38); // external attr
      cdHeader.writeUInt32LE(localHeaderOffset, 42);

      centralDirParts.push(cdHeader, nameBuf);
    }

    const centralDir = Buffer.concat(centralDirParts);
    const centralDirOffset = parts.reduce((sum, part) => sum + part.length, 0);

    const cdEnd = Buffer.alloc(22);
    cdEnd.writeUInt32LE(0x06054b50, 0); // PK\x05\x06
    cdEnd.writeUInt16LE(0, 4); // disk
    cdEnd.writeUInt16LE(0, 6); // cd disk
    cdEnd.writeUInt16LE(entries.length, 8);
    cdEnd.writeUInt16LE(entries.length, 10);
    cdEnd.writeUInt32LE(centralDir.length, 12);
    cdEnd.writeUInt32LE(centralDirOffset, 16);
    cdEnd.writeUInt16LE(0, 20); // comment length

    return Buffer.concat([...parts, centralDir, cdEnd]);
  }

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    <w:p>
      <w:r><w:t>Hello DOCX World</w:t></w:r>
    </w:p>
  </w:body>
</w:document>`;

  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="xml" ContentType="application/xml"/>
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`;

  const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

  const docxRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"/>`;

  function makeDocx(text: string): Buffer {
    const documentXmlWithText = documentXml.replace('Hello DOCX World', text);
    return buildDocxBuffer({
      '[Content_Types].xml': contentTypes,
      '_rels/.rels': rels,
      'word/document.xml': documentXmlWithText,
      'word/_rels/document.xml.rels': docxRels,
    });
  }

  it('parses a DOCX buffer and returns non-empty content with a contentHash', async () => {
    const buffer = makeDocx('Hello DOCX World');
    const result = await ingestBuffer('/tmp/rag/document.docx', buffer);

    expect(result.status).toBe('ok');
    expect(result.document).toBeDefined();
    expect(result.document?.content).toContain('Hello DOCX World');
    expect(result.document?.metadata.contentHash).toBeDefined();
    expect(result.issues).toEqual([]);
  });

  it('reports a DOCX with no text as empty', async () => {
    const buffer = makeDocx('');
    const result = await ingestBuffer('/tmp/rag/empty.docx', buffer);

    expect(result.status).toBe('empty');
    expect(result.document).toBeUndefined();
    expect(result.issues[0]?.message).toMatch(/empty/i);
  });

  it('dispatches .docx files from disk through ingestBuffer', async () => {
    const dir = await makeTempDir();
    const file = path.join(dir, 'document.docx');
    await writeFile(file, makeDocx('Hello DOCX World'));

    const result = await parseSourceFile(file);

    expect(result.status).toBe('ok');
    expect(result.document?.content).toContain('Hello DOCX World');
  });
});

describe('parseEml', () => {
  const emlBuffer = Buffer.from(
    'From: sender@example.com\n' +
    'To: recipient@example.com\n' +
    'Subject: Meeting Notes\n' +
    '\n' +
    'Hello EML World\n' +
    'This is the body.\n',
    'utf8'
  );

  it('parses an EML buffer and returns subject and body with a contentHash', async () => {
    const result = await ingestBuffer('/tmp/rag/document.eml', emlBuffer);

    expect(result.status).toBe('ok');
    expect(result.document).toBeDefined();
    expect(result.document?.content).toContain('Meeting Notes');
    expect(result.document?.content).toContain('Hello EML World');
    expect(result.document?.metadata.contentHash).toBeDefined();
    expect(result.issues).toEqual([]);
  });

  it('reports an EML with no text as empty', async () => {
    const result = await ingestBuffer('/tmp/rag/empty.eml', Buffer.from('', 'utf8'));

    expect(result.status).toBe('empty');
    expect(result.document).toBeUndefined();
    expect(result.issues[0]?.message).toMatch(/empty/i);
  });

  it('dispatches .eml files from disk through ingestBuffer', async () => {
    const dir = await makeTempDir();
    const file = path.join(dir, 'document.eml');
    await writeFile(file, emlBuffer);

    const result = await parseSourceFile(file);

    expect(result.status).toBe('ok');
    expect(result.document?.content).toContain('Hello EML World');
  });
});

describe('parseXlsx', () => {
  function makeXlsxBuffer(rows: string[][]): Buffer {
    const worksheet = XLSX.utils.aoa_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Sheet1');
    return XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
  }

  it('parses an XLSX buffer and returns cell values with a contentHash', async () => {
    const buffer = makeXlsxBuffer([
      ['Name', 'Role'],
      ['Alice', 'Engineer'],
      ['Bob', 'Designer'],
    ]);
    const result = await ingestBuffer('/tmp/rag/document.xlsx', buffer);

    expect(result.status).toBe('ok');
    expect(result.document).toBeDefined();
    expect(result.document?.content).toContain('Alice');
    expect(result.document?.content).toContain('Engineer');
    expect(result.document?.content).toContain('Bob');
    expect(result.document?.metadata.contentHash).toBeDefined();
    expect(result.issues).toEqual([]);
  });

  it('reports an XLSX with no sheets as empty', async () => {
    const buffer = makeXlsxBuffer([[]]);
    const result = await ingestBuffer('/tmp/rag/empty.xlsx', buffer);

    expect(result.status).toBe('empty');
    expect(result.document).toBeUndefined();
    expect(result.issues[0]?.message).toMatch(/empty/i);
  });

  it('dispatches .xlsx files from disk through ingestBuffer', async () => {
    const dir = await makeTempDir();
    const file = path.join(dir, 'document.xlsx');
    await writeFile(file, makeXlsxBuffer([['Alpha', 'Beta']]));

    const result = await parseSourceFile(file);

    expect(result.status).toBe('ok');
    expect(result.document?.content).toContain('Alpha');
    expect(result.document?.content).toContain('Beta');
  });
});

describe('parseTableFromHtml', () => {
  const tableHtml = `<table>
  <tr><th>Name</th><th>Role</th></tr>
  <tr><td>Alice</td><td>Engineer</td></tr>
  <tr><td>Bob</td><td>Designer</td></tr>
</table>`;

  it('converts an HTML table to markdown-style grid text', () => {
    const grid = parseTableFromHtml(tableHtml);

    expect(grid).toBe('Name | Role\nAlice | Engineer\nBob | Designer');
  });

  it('handles multiple tables separated by blank lines', () => {
    const html = `${tableHtml}<table><tr><td>A</td><td>B</td></tr></table>`;
    const grid = parseTableFromHtml(html);

    expect(grid).toContain('Name | Role');
    expect(grid).toContain('A | B');
    expect(grid.split('\n\n').length).toBe(2);
  });

  it('returns an empty string when there are no tables', () => {
    expect(parseTableFromHtml('<p>no table here</p>')).toBe('');
  });

  it('ingests an HTML file with a table as grid text', async () => {
    const dir = await makeTempDir();
    const file = path.join(dir, 'page.html');
    await writeFile(
      file,
      `<html><body>${tableHtml}</body></html>`,
      'utf8'
    );

    const result = await parseSourceFile(file);

    expect(result.status).toBe('ok');
    expect(result.document?.content).toContain('Name | Role');
    expect(result.document?.content).toContain('Alice | Engineer');
    expect(result.document?.content).toContain('Bob | Designer');
  });
});
