import * as fs from 'fs';
import * as path from 'path';
import { parse } from 'csv-parse/sync';
import * as XLSX from 'xlsx';

export interface ApiTestCase {
  name: string;
  method: string;
  url: string;
  headers: Record<string, string>;
  body: unknown;
  expectedHttpStatus: number;
  responseStatusPath?: string;
  expectedBusinessStatus?: string | number;
  expectedResponse?: unknown;
  enabled: boolean;
  tags: string[];
  sourceRowNumber: number;
}

interface RawApiTestRecord {
  name?: unknown;
  method?: unknown;
  url?: unknown;
  headers?: unknown;
  body?: unknown;
  expectedStatus?: unknown;
  expectedHttpStatus?: unknown;
  expectedBusinessStatus?: unknown;
  responseStatusPath?: unknown;
  expectedResponse?: unknown;
  enabled?: unknown;
  tags?: unknown;
}

const DEFAULT_RESPONSE_STATUS_PATH = 'status';
const SUPPORTED_EXTENSIONS = new Set(['.csv', '.xlsx', '.xls']);

export function loadApiTestCases(dataFilePath: string): ApiTestCase[] {
  return loadAllApiTestCases(dataFilePath).filter((testCase) => testCase.enabled);
}

export function loadAllApiTestCases(dataFilePath: string): ApiTestCase[] {
  const resolvedPath = path.resolve(dataFilePath);
  const extension = path.extname(resolvedPath).toLowerCase();

  if (!SUPPORTED_EXTENSIONS.has(extension)) {
    throw new Error(`Unsupported test data file: ${resolvedPath}`);
  }

  const rawRecords = extension === '.csv'
    ? loadCsvRecords(resolvedPath)
    : loadExcelRecords(resolvedPath);

  return rawRecords
    .map((record, index) => normalizeRecord(record, index + 2));
}

function loadCsvRecords(csvPath: string): RawApiTestRecord[] {
  const csvContent = fs.readFileSync(csvPath, 'utf-8');
  return parse(csvContent, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
  }) as RawApiTestRecord[];
}

function loadExcelRecords(excelPath: string): RawApiTestRecord[] {
  const workbook = XLSX.readFile(excelPath);
  const allRows: RawApiTestRecord[] = [];

  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json<RawApiTestRecord>(sheet, {
      defval: '',
    });

    for (const row of rows) {
      allRows.push({
        ...row,
        tags: [row.tags, sheetName].filter(Boolean).join(','),
      });
    }
  }

  return allRows;
}

function normalizeRecord(record: RawApiTestRecord, sourceRowNumber: number): ApiTestCase {
  const name = requiredField(record.name, 'name', sourceRowNumber);
  const method = requiredField(record.method, 'method', sourceRowNumber).toUpperCase();
  const url = requiredField(record.url, 'url', sourceRowNumber);
  const legacyExpectedStatus = parseOptionalScalar(record.expectedStatus);
  const explicitHttpStatus = parseOptionalNumber(record.expectedHttpStatus);
  const explicitBusinessStatus = parseOptionalScalar(record.expectedBusinessStatus);
  const expectedHttpStatus = explicitHttpStatus ?? inferHttpStatusFromLegacyValue(legacyExpectedStatus);
  const expectedBusinessStatus = explicitBusinessStatus ?? inferBusinessStatusFromLegacyValue(legacyExpectedStatus);

  return {
    name,
    method,
    url,
    headers: parseJsonValue<Record<string, string>>(record.headers, {}, 'headers', sourceRowNumber),
    body: parseJsonValue(record.body, null, 'body', sourceRowNumber),
    expectedHttpStatus,
    responseStatusPath: expectedBusinessStatus === undefined
      ? undefined
      : record.responseStatusPath?.trim() || DEFAULT_RESPONSE_STATUS_PATH,
    expectedBusinessStatus,
    expectedResponse: parseJsonValue(record.expectedResponse, null, 'expectedResponse', sourceRowNumber),
    enabled: parseEnabledFlag(record.enabled),
    tags: parseTags(record.tags),
    sourceRowNumber,
  };
}

function requiredField(value: unknown, fieldName: string, sourceRowNumber: number): string {
  const normalized = normalizeText(value);
  if (!normalized) {
    throw new Error(`Missing required field "${fieldName}" at row ${sourceRowNumber}.`);
  }

  return normalized;
}

function parseJsonValue<T = unknown>(
  value: unknown,
  fallback: T,
  fieldName: string,
  sourceRowNumber: number,
): T {
  const normalized = normalizeText(value);
  if (!normalized) {
    return fallback;
  }

  try {
    return JSON.parse(normalized) as T;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Invalid JSON in "${fieldName}" at row ${sourceRowNumber}: ${message}`);
  }
}

function parseOptionalNumber(value: unknown): number | undefined {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : undefined;
  }

  const normalized = normalizeText(value);
  if (!normalized) {
    return undefined;
  }

  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function parseOptionalScalar(value: unknown): string | number | undefined {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : undefined;
  }

  const normalized = normalizeText(value);
  if (!normalized) {
    return undefined;
  }

  const parsedNumber = Number(normalized);
  return Number.isFinite(parsedNumber) ? parsedNumber : normalized;
}

function inferHttpStatusFromLegacyValue(value: string | number | undefined): number {
  if (typeof value === 'number' && value >= 100 && value <= 599) {
    return value;
  }

  return 200;
}

function inferBusinessStatusFromLegacyValue(value: string | number | undefined): string | number | undefined {
  if (value === undefined) {
    return undefined;
  }

  if (typeof value === 'number' && value >= 100 && value <= 599) {
    return undefined;
  }

  return value;
}

function parseEnabledFlag(value: unknown): boolean {
  if (typeof value === 'boolean') {
    return value;
  }

  const normalized = normalizeText(value);
  if (!normalized) {
    return true;
  }

  return !['false', 'no', 'n', '0', 'disabled'].includes(normalized.toLowerCase());
}

function parseTags(value: unknown): string[] {
  const normalized = normalizeText(value);
  if (!normalized) {
    return [];
  }

  return normalized
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);
}

function normalizeText(value: unknown): string {
  if (value === null || value === undefined) {
    return '';
  }

  return String(value).trim();
}
