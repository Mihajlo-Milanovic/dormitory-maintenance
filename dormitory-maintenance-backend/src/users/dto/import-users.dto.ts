import { IsNotEmpty, IsString } from 'class-validator';

export type CsvImportField =
  | 'name'
  | 'email'
  | 'role'
  | 'roomNumber'
  | 'specializations';

export interface CsvImportRowError {
  row: number; // 1-based file line; the header is row 1
  field?: CsvImportField;
  message: string;
}

export interface CsvImportResult {
  imported: number;
  errors: CsvImportRowError[];
  /** Rows that were imported successfully but whose activation email failed. */
  emailFailures?: { email: string; message: string }[];
}

export class ImportUsersDto {
  @IsString()
  @IsNotEmpty()
  csvData: string; // CSV header: name,email,role,roomNumber,specializations (multiple specializations separated by ';')
}
