import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateUserDto } from './dto/create-user.dto.js';
import { UpdateUserDto } from './dto/update-user.dto.js';
import { Prisma, Role, Category } from '@prisma/client';
import { isEmail } from 'class-validator';
import * as argon2 from 'argon2';
import * as crypto from 'crypto';
import {
  CsvImportResult,
  CsvImportRowError,
} from './dto/import-users.dto.js';

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  async findAll(role?: Role) {
    return this.prisma.user.findMany({
      where: role ? { role } : undefined,
      include: { specializations: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      include: { specializations: true },
    });
    if (!user) {
      throw new NotFoundException(`User with ID ${id} not found`);
    }
    return user;
  }

  async create(actorId: string, dto: CreateUserDto) {
    const user = await this.prisma.$transaction((tx) =>
      this.createInTx(tx, actorId, dto),
    );

    return this.findOne(user.id);
  }

  private async createInTx(
    tx: Prisma.TransactionClient,
    actorId: string,
    dto: CreateUserDto,
  ) {
    const existing = await tx.user.findUnique({
      where: { email: dto.email },
    });
    if (existing) {
      throw new BadRequestException('User with this email already exists');
    }

    const tempPassword = crypto.randomBytes(16).toString('hex');
    const passwordHash = await argon2.hash(tempPassword);

    const newUser = await tx.user.create({
      data: {
        name: dto.name,
        email: dto.email,
        passwordHash,
        role: dto.role,
        roomNumber: dto.roomNumber,
        active: false, // inactive until activated
      },
    });

    if (dto.role === Role.janitor && dto.specializations?.length) {
      await tx.janitorSpecialization.createMany({
        data: dto.specializations.map((category) => ({
          janitorId: newUser.id,
          category,
        })),
      });
    }

    await tx.auditLog.create({
      data: {
        actorId,
        action: 'CREATE_USER',
        targetUserId: newUser.id,
        newValue: JSON.stringify({ email: newUser.email, role: newUser.role }),
      },
    });

    return newUser;
  }

  async update(actorId: string, id: string, dto: UpdateUserDto) {
    const oldUser = await this.findOne(id);

    const updatedUser = await this.prisma.$transaction(async (tx) => {
      const u = await tx.user.update({
        where: { id },
        data: {
          role: dto.role,
          active: dto.active,
          roomNumber: dto.roomNumber,
        },
      });

      if (dto.specializations && u.role === Role.janitor) {
        await tx.janitorSpecialization.deleteMany({
          where: { janitorId: id },
        });
        if (dto.specializations.length > 0) {
          await tx.janitorSpecialization.createMany({
            data: dto.specializations.map((category) => ({
              janitorId: id,
              category,
            })),
          });
        }
      }

      await tx.auditLog.create({
        data: {
          actorId,
          action: 'UPDATE_USER',
          targetUserId: id,
          oldValue: JSON.stringify({
            role: oldUser.role,
            active: oldUser.active,
            roomNumber: oldUser.roomNumber,
          }),
          newValue: JSON.stringify(dto),
        },
      });

      return u;
    });

    return this.findOne(updatedUser.id);
  }

  async invite(actorId: string, id: string) {
    const user = await this.findOne(id);
    const tokenString = crypto.randomBytes(32).toString('hex');
    const tokenHash = await argon2.hash(tokenString);
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 3); // 3 days expiry

    await this.prisma.activationToken.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt,
      },
    });

    await this.prisma.auditLog.create({
      data: {
        actorId,
        action: 'INVITE_USER',
        targetUserId: user.id,
      },
    });

    return {
      message: 'Invitation generated successfully',
      debugActivationToken: tokenString,
      user: { id: user.id, email: user.email },
    };
  }

  async importCsv(actorId: string, csvData: string): Promise<CsvImportResult> {
    if (typeof csvData !== 'string' || !csvData.trim()) {
      throw new BadRequestException('CSV data is required');
    }

    const parseCsvLine = (line: string): string[] => {
      const cells: string[] = [];
      let cell = '';
      let quoted = false;

      for (let i = 0; i < line.length; i++) {
        const char = line[i];
        if (quoted) {
          if (char === '"') {
            if (line[i + 1] === '"') {
              cell += '"';
              i++;
            } else {
              quoted = false;
            }
          } else {
            cell += char;
          }
        } else if (char === '"') {
          quoted = true;
        } else if (char === ',') {
          cells.push(cell.trim());
          cell = '';
        } else {
          cell += char;
        }
      }
      cells.push(cell.trim());
      return cells;
    };

    const lines = csvData.replace(/^\uFEFF/, '').split(/\r?\n/);
    if (lines.length < 2) {
      throw new BadRequestException(
        'CSV data must contain a header and at least one row',
      );
    }

    const header = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
    const nameIdx = header.indexOf('name');
    const emailIdx = header.indexOf('email');
    const roleIdx = header.indexOf('role');
    const roomIdx = header.indexOf('roomnumber');
    const specsIdx =
      header.indexOf('specializations') !== -1
        ? header.indexOf('specializations')
        : header.indexOf('specialization');

    if (nameIdx === -1 || emailIdx === -1 || roleIdx === -1) {
      throw new BadRequestException('CSV header must include name, email, and role');
    }

    const errors: CsvImportRowError[] = [];
    const rows: { row: number; dto: CreateUserDto }[] = [];
    const emailsInFile = new Set<string>();

    for (let i = 1; i < lines.length; i++) {
      // Keep the original file line number so errors point at the right row.
      if (lines[i].trim() === '') continue;

      const row = i + 1;
      const cols = parseCsvLine(lines[i]);
      const name = cols[nameIdx] || undefined;
      const email = cols[emailIdx] || undefined;
      const roleStr = cols[roleIdx]?.toLowerCase() || undefined;
      const roomNumber = roomIdx !== -1 ? cols[roomIdx] || undefined : undefined;
      const specsStr = specsIdx !== -1 ? cols[specsIdx] || undefined : undefined;
      const specializations = specsStr
        ? specsStr
            .split(';')
            .map((s) => s.trim())
            .filter((s) => s.length > 0)
        : [];

      let rowValid = true;
      if (!name) {
        errors.push({ row, field: 'name', message: 'Name is required' });
        rowValid = false;
      }
      if (!email || !isEmail(email)) {
        errors.push({ row, field: 'email', message: 'Invalid email' });
        rowValid = false;
      }
      if (!roleStr || !Object.values(Role).includes(roleStr as Role)) {
        errors.push({ row, field: 'role', message: 'Invalid role' });
        rowValid = false;
      }
      const invalidSpecialization = specializations.find(
        (s) => !Object.values(Category).includes(s as Category),
      );
      if (invalidSpecialization) {
        errors.push({
          row,
          field: 'specializations',
          message: `Invalid specialization: ${invalidSpecialization}`,
        });
        rowValid = false;
      }
      if (email && emailsInFile.has(email)) {
        errors.push({ row, field: 'email', message: 'Duplicate email in CSV' });
        rowValid = false;
      } else if (email) {
        emailsInFile.add(email);
      }

      if (!rowValid || !name || !email || !roleStr) continue;

      rows.push({
        row,
        dto: {
          name,
          email,
          role: roleStr as Role,
          roomNumber,
          specializations: specializations as Category[],
        },
      });
    }

    if (rows.length === 0 && errors.length === 0) {
      throw new BadRequestException(
        'CSV data must contain a header and at least one row',
      );
    }

    const emails = rows.map(({ dto }) => dto.email);
    if (emails.length > 0) {
      const existingUsers = await this.prisma.user.findMany({
        where: { email: { in: emails } },
        select: { email: true },
      });
      const existingEmails = new Set(existingUsers.map((u) => u.email));
      for (const { row, dto } of rows) {
        if (existingEmails.has(dto.email)) {
          errors.push({
            row,
            field: 'email',
            message: 'User with this email already exists',
          });
        }
      }
    }

    // Validate the whole file before any write: a failure imports nothing.
    if (errors.length > 0) {
      return { imported: 0, errors };
    }

    const writeErrors: CsvImportRowError[] = [];
    try {
      await this.prisma.$transaction(async (tx) => {
        for (const { row, dto } of rows) {
          try {
            await this.createInTx(tx, actorId, dto);
          } catch (err) {
            writeErrors.push({
              row,
              message: err instanceof Error ? err.message : String(err),
            });
          }
        }
        // Throwing rolls back every write made above.
        if (writeErrors.length > 0) throw new Error('CSV_IMPORT_ROLLBACK');
      });
    } catch {
      // Expected rollback; the per-row errors are returned below.
    }

    if (writeErrors.length > 0) {
      return { imported: 0, errors: writeErrors };
    }
    return { imported: rows.length, errors: [] };
  }
}
