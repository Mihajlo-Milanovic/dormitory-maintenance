export type CsvImportField = 'name' | 'email' | 'role' | 'roomNumber' | 'specializations';

export interface CsvImportRowError {
  row: number; // 1-based file line; the header is row 1
  field?: CsvImportField;
  message: string;
}

export interface CsvImportResult {
  imported: number;
  errors: CsvImportRowError[];
  emailFailures?: { email: string; message: string }[];
}
