import {
  IMPORT_COLUMNS,
  importRowSchema,
  toFieldErrorCode,
  type ImportError,
  type ImportResult,
  type ImportRow,
} from '@dormitory/shared';
import { Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { activationMail } from '../../auth/activation-mail.js';
import { EmailTokenService, type CreatedLink } from '../../auth/email-token.service.js';
import { AppError } from '../../common/app-error.js';
import { isUniqueViolation } from '../../common/unique-violation.js';
import type { Prisma, User } from '../../generated/prisma/client.js';
import { MailService } from '../../mail/mail.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { RoomAssignmentsService } from '../../rooms/room-assignments.service.js';
import { lockRooms, type RoomWithOccupied } from '../../rooms/room-lock.js';
import { parseImport, type ParsedRow } from './import-parser.js';

const MAX_RUNS = 3;
const TIMEOUT_MS = 30_000;

interface CheckedRow {
  row: number;
  /** Only the values without an error, in the form in which they are saved. */
  values: Partial<ImportRow>;
  errors: ImportError[];
}

interface NewStudent {
  user: User;
  link: CreatedLink;
}

/** Creates students from a CSV file: either all of them, or none if anything is wrong. */
@Injectable()
export class ImportService {
  private readonly logger = new Logger(ImportService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly tokens: EmailTokenService,
    private readonly assignments: RoomAssignmentsService,
    private readonly mail: MailService,
  ) {}

  async import(caller: User, file: Buffer): Promise<ImportResult> {
    const students = await this.checkAndSave(parseImport(file).map(checkRow));
    this.logger.log(`${students.length} students were imported by ${caller.id}.`);
    // Hundreds of emails would take too long for one request. The account list shows what is left.
    for (const { user, link } of students) {
      this.mail.sendInBackground(activationMail(user, link));
    }
    return { created: students.length };
  }

  private async checkAndSave(rows: CheckedRow[]): Promise<NewStudent[]> {
    for (let run = 1; run <= MAX_RUNS; run++) {
      try {
        return await this.prisma.$transaction((tx) => this.run(tx, rows), { timeout: TIMEOUT_MS });
      } catch (error) {
        // Someone took an email after it was checked. The next run finds it and names the row.
        if (!isUniqueViolation(error)) {
          throw error;
        }
      }
    }
    throw new AppError('INTERNAL_ERROR');
  }

  private async run(tx: Prisma.TransactionClient, rows: CheckedRow[]): Promise<NewStudent[]> {
    const rooms = await lockByNumber(tx, distinct(rows, 'roomNumber'));
    // Read after waiting for the rooms, so that it includes what another import has just saved.
    const used = await tx.user.findMany({
      where: { email: { in: distinct(rows, 'email') } },
      select: { email: true },
    });

    const errors = [
      ...rows.flatMap((row) => row.errors),
      ...emailErrors(rows, new Set(used.map(({ email }) => email))),
      ...roomErrors(rows, rooms),
    ];
    if (errors.length > 0) {
      throw new AppError('IMPORT_INVALID', errors.sort(byPosition));
    }
    // Without errors, every row has all values.
    return this.save(
      tx,
      rows.map(({ values }) => values as ImportRow),
      rooms,
    );
  }

  private async save(
    tx: Prisma.TransactionClient,
    rows: ImportRow[],
    rooms: Map<string, RoomWithOccupied>,
  ): Promise<NewStudent[]> {
    // Always in the same order, so two imports cannot wait for each other forever.
    const sorted = rows
      .toSorted((a, b) => (a.email < b.email ? -1 : 1))
      .map((row) => ({ id: randomUUID(), ...row }));

    const users = await tx.user.createManyAndReturn({
      data: sorted.map(({ id, firstName, lastName, email }) => ({
        id,
        firstName,
        lastName,
        email,
        role: 'student' as const,
      })),
    });
    await this.assignments.assignMany(
      tx,
      sorted.map(({ id, roomNumber }) => ({
        studentId: id,
        roomId: (rooms.get(roomNumber) as RoomWithOccupied).id,
      })),
    );
    const links = await this.tokens.createForNew(
      tx,
      users.map(({ id }) => id),
    );
    return users.map((user, index) => ({ user, link: links[index] as CreatedLink }));
  }
}

/** Each cell is checked separately, because a room counts also in a row with a wrong email. */
function checkRow({ row, cells }: ParsedRow): CheckedRow {
  const checked: CheckedRow = { row, values: {}, errors: [] };
  for (const column of IMPORT_COLUMNS) {
    const result = importRowSchema.shape[column].safeParse(cells[column]);
    if (result.success) {
      checked.values[column] = result.data;
    } else {
      const code = toFieldErrorCode(result.error.issues[0]?.message ?? '');
      checked.errors.push({ row, column, code });
    }
  }
  return checked;
}

/** Locks the rooms and returns them by number. Rooms that do not exist are left out. */
async function lockByNumber(
  tx: Prisma.TransactionClient,
  numbers: string[],
): Promise<Map<string, RoomWithOccupied>> {
  const found = await tx.room.findMany({
    where: { number: { in: numbers } },
    select: { id: true },
  });
  const rooms = await lockRooms(
    tx,
    found.map(({ id }) => id),
  );
  return new Map(rooms.map((room) => [room.number, room]));
}

function emailErrors(rows: CheckedRow[], used: ReadonlySet<string>): ImportError[] {
  const counts = countBy(rows, 'email');
  return rows.flatMap(({ row, values: { email } }): ImportError[] => {
    if (email === undefined) {
      return [];
    }
    return [
      ...((counts.get(email) ?? 0) > 1
        ? [{ row, column: 'email', code: 'EMAIL_REPEATED' } as const]
        : []),
      ...(used.has(email) ? [{ row, column: 'email', code: 'EMAIL_IN_USE' } as const] : []),
    ];
  });
}

/** If a room has too few beds, it is up to the dorm manager who gets them, so all rows are listed. */
function roomErrors(rows: CheckedRow[], rooms: Map<string, RoomWithOccupied>): ImportError[] {
  const counts = countBy(rows, 'roomNumber');
  return rows.flatMap(({ row, values: { roomNumber } }): ImportError[] => {
    if (roomNumber === undefined) {
      return [];
    }
    const room = rooms.get(roomNumber);
    const column = 'roomNumber';
    if (!room) {
      return [{ row, column, code: 'ROOM_NOT_FOUND' }];
    }
    if (!room.active) {
      return [{ row, column, code: 'ROOM_INACTIVE' }];
    }
    const enough = room._count.assignments + (counts.get(roomNumber) ?? 0) <= room.capacity;
    return enough ? [] : [{ row, column, code: 'ROOM_FULL' }];
  });
}

function countBy(rows: CheckedRow[], column: 'email' | 'roomNumber'): Map<string, number> {
  const counts = new Map<string, number>();
  for (const { values } of rows) {
    const value = values[column];
    if (value !== undefined) {
      counts.set(value, (counts.get(value) ?? 0) + 1);
    }
  }
  return counts;
}

function distinct(rows: CheckedRow[], column: 'email' | 'roomNumber'): string[] {
  return [...countBy(rows, column).keys()];
}

/** By row and then in the order of the columns. */
function byPosition(a: ImportError, b: ImportError): number {
  const column = (error: ImportError) => IMPORT_COLUMNS.findIndex((name) => name === error.column);
  return (a.row ?? 0) - (b.row ?? 0) || column(a) - column(b);
}
