import {
  IMPORT_COLUMNS,
  IMPORT_MAX_BYTES,
  IMPORT_MAX_ROWS,
  type ImportColumn,
  type ImportErrorCode,
} from '@dormitory/shared';
import { CsvError, parse } from 'csv-parse/sync';
import { AppError } from '../../common/app-error.js';

export interface ParsedRow {
  /** As in a spreadsheet, so the header is row 1. */
  row: number;
  /** The cells as they were written. A missing cell is empty text. */
  cells: Record<ImportColumn, string>;
}

/** Reads a CSV file with students. The first problem with the file ends it. */
export function parseImport(file: Buffer): ParsedRow[] {
  if (file.length > IMPORT_MAX_BYTES) {
    throw fileError('FILE_TOO_LARGE');
  }
  // Blank lines are left out only after numbering. Excel writes a blank line as `;;;`.
  const [header, ...rows] = readCsv(readText(file))
    .map((cells, index) => ({ row: index + 1, cells: cells.map((cell) => cell.trim()) }))
    .filter(({ cells }) => cells.some((cell) => cell !== ''));
  if (!header) {
    throw fileError('FILE_EMPTY');
  }
  const positions = findColumns(header.cells);
  if (rows.length === 0) {
    throw fileError('FILE_EMPTY');
  }
  if (rows.length > IMPORT_MAX_ROWS) {
    throw fileError('TOO_MANY_ROWS');
  }

  return rows.map(({ row, cells }) => ({
    row,
    cells: Object.fromEntries(
      IMPORT_COLUMNS.map((column) => [column, cells[positions[column]] ?? '']),
    ) as ParsedRow['cells'],
  }));
}

function readText(file: Buffer): string {
  let text: string;
  try {
    // Also removes a byte order mark.
    text = new TextDecoder('utf-8', { fatal: true }).decode(file);
  } catch {
    throw fileError('NOT_UTF8');
  }
  // PostgreSQL cannot save this character. Usually it means another encoding.
  if (text.includes('\0')) {
    throw fileError('NOT_UTF8');
  }
  return text;
}

function readCsv(text: string): string[][] {
  // Excel uses a semicolon with Serbian settings. The header has more separators than names with
  // a separator in them.
  const header = text.trimStart().split(/[\r\n]/, 1)[0] ?? '';
  const delimiter = header.split(';').length > header.split(',').length ? ';' : ',';
  try {
    return parse(text, {
      delimiter,
      record_delimiter: ['\r\n', '\n', '\r'],
      relax_column_count: true,
    });
  } catch (error) {
    throw error instanceof CsvError ? fileError('FILE_MALFORMED') : error;
  }
}

function findColumns(header: string[]): Record<ImportColumn, number> {
  const names = header.map((name) => name.toLowerCase());
  const position = (column: ImportColumn) => names.indexOf(column.toLowerCase());

  const missing = IMPORT_COLUMNS.filter((column) => position(column) === -1);
  if (missing.length > 0) {
    throw new AppError(
      'IMPORT_INVALID',
      missing.map((column) => ({ row: null, column, code: 'COLUMN_MISSING' })),
    );
  }
  if (IMPORT_COLUMNS.some((column) => names.lastIndexOf(column.toLowerCase()) > position(column))) {
    throw fileError('FILE_MALFORMED');
  }
  return Object.fromEntries(IMPORT_COLUMNS.map((column) => [column, position(column)])) as Record<
    ImportColumn,
    number
  >;
}

function fileError(code: ImportErrorCode): AppError {
  return new AppError('IMPORT_INVALID', [{ row: null, column: null, code }]);
}
