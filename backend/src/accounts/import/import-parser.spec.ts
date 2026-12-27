import { IMPORT_MAX_BYTES, IMPORT_MAX_ROWS } from '@dormitory/shared';
import { readFile } from 'node:fs/promises';
import { describe, expect, test } from 'vitest';
import type { AppError } from '../../common/app-error.js';
import { parseImport } from './import-parser.js';

const HEADER = 'firstName,lastName,email,roomNumber';
const read = (text: string) => parseImport(Buffer.from(text));

function refuse(file: Buffer | string): unknown {
  try {
    parseImport(Buffer.from(file));
  } catch (error) {
    return (error as AppError).body;
  }
  return 'accepted';
}
const invalid = (code: string, columns: (string | null)[] = [null]) => ({
  code: 'IMPORT_INVALID',
  details: columns.map((column) => ({ row: null, column, code })),
});

const ana = { firstName: 'Ana', lastName: 'Ilić', email: 'ana@dorm.rs', roomNumber: '204' };

test.each([
  ['commas', `${HEADER}\nAna,Ilić,ana@dorm.rs,204`],
  [
    'semicolons and lines of Windows',
    `firstName;lastName;email;roomNumber\r\nAna;Ilić;ana@dorm.rs;204\r\n`,
  ],
  ['lines of old Macs', `${HEADER}\rAna,Ilić,ana@dorm.rs,204\r`],
  ['a byte order mark', `\uFEFF${HEADER}\nAna,Ilić,ana@dorm.rs,204`],
  [
    'another order, letter case and column',
    `EMAIL,phone,roomnumber, LastName ,firstName\nana@dorm.rs,1,204,Ilić,Ana`,
  ],
  ['quotation marks', `"firstName","lastName",email,roomNumber\n"Ana","Ilić","ana@dorm.rs","204"`],
  ['extra cells', `${HEADER}\nAna,Ilić,ana@dorm.rs,204,,x`],
  ['a semicolon in an ignored column', `${HEADER},"a;b"\nAna,Ilić,ana@dorm.rs,204,x`],
])('reads a file with %s', (_, text) => {
  expect(read(text)).toEqual([{ row: 2, cells: ana }]);
});

test('blank lines are skipped, but rows keep the numbers of a spreadsheet', () => {
  const rows = read(
    `${HEADER}\n\nAna,Ilić,ana@dorm.rs,204\n , ,,\n"Iva\nMaria",Ivić\n\n\nEva,Ević,eva@dorm.rs,1\n\n`,
  );

  expect(rows.map(({ row }) => row)).toEqual([3, 5, 8]);
  expect(rows[1]?.cells).toEqual({
    firstName: 'Iva\nMaria',
    lastName: 'Ivić',
    email: '',
    roomNumber: '',
  });
});

describe('refuses the whole file', () => {
  test.each([
    ['nothing', '', invalid('FILE_EMPTY')],
    ['only blank lines', '\n;;;\n', invalid('FILE_EMPTY')],
    ['only a header', `${HEADER}\n\n`, invalid('FILE_EMPTY')],
    [
      'a missing column',
      `firstName,lastName,email\nAna`,
      invalid('COLUMN_MISSING', ['roomNumber']),
    ],
    ['no header', 'Ana,Ilić,ana@dorm.rs,204', invalid('COLUMN_MISSING', Object.keys(ana))],
    ['a repeated column', `${HEADER},Email\nAna`, invalid('FILE_MALFORMED')],
    ['an open quotation mark', `${HEADER}\n"Ana,Ilić`, invalid('FILE_MALFORMED')],
    ['a quotation mark inside a cell', `${HEADER}\nAna "Anči",Ilić`, invalid('FILE_MALFORMED')],
    // How Excel saves "Ilić" when "CSV UTF-8" is not chosen
    [
      'another encoding',
      Buffer.from([...Buffer.from(`${HEADER}\nIli`), 0xe6]),
      invalid('NOT_UTF8'),
    ],
    ['UTF-16', Buffer.from(HEADER, 'utf16le'), invalid('NOT_UTF8')],
  ])('%s', (_, file, answer) => {
    expect(refuse(file)).toEqual(answer);
  });

  test('more rows than allowed', () => {
    const rows = (count: number) => `${HEADER}\n${'\nAna'.repeat(count)}`;

    expect(read(rows(IMPORT_MAX_ROWS))).toHaveLength(IMPORT_MAX_ROWS);
    expect(refuse(rows(IMPORT_MAX_ROWS + 1))).toEqual(invalid('TOO_MANY_ROWS'));
  });

  test('more bytes than allowed', () => {
    const file = `${HEADER}\nAna`;

    expect(read(file.padEnd(IMPORT_MAX_BYTES))).toHaveLength(1);
    expect(refuse(file.padEnd(IMPORT_MAX_BYTES + 1))).toEqual(invalid('FILE_TOO_LARGE'));
  });
});

test('the example file from the import page can be read, also by Excel', async () => {
  const file = await readFile(
    new URL('../../../../frontend/public/import-example.csv', import.meta.url),
  );

  // Without this mark, Excel does not recognize UTF-8.
  expect(file.subarray(0, 3)).toEqual(Buffer.from([0xef, 0xbb, 0xbf]));
  expect(parseImport(file).map(({ cells }) => cells.lastName)).toEqual(['Anić', 'Žarković']);
});
