import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateUserDto } from './dto/create-user.dto.js';
import { UpdateUserDto } from './dto/update-user.dto.js';
import { Prisma, Role, Category, Severity } from '@prisma/client';
import { isEmail } from 'class-validator';
import * as argon2 from 'argon2';
import * as crypto from 'crypto';
import { ActivationTokenPurpose } from '../auth/activation-token-purpose.js';
import { MailService } from '../mail/mail.service.js';
import { NotificationsGateway } from '../notifications/notifications.gateway.js';
import {
  CsvImportResult,
  CsvImportRowError,
} from './dto/import-users.dto.js';

const INVITE_EXPIRY_HOURS = 72;

/** User fields exposed by the API — never the password hash. */
const publicUserSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  active: true,
  roomNumber: true,
  activatedAt: true,
  createdAt: true,
  updatedAt: true,
  specializations: { select: { category: true } },
} satisfies Prisma.UserSelect;

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    private prisma: PrismaService,
    private mailService: MailService,
    private notifications: NotificationsGateway,
  ) {}

  async findAll(role?: Role) {
    return this.prisma.user.findMany({
      where: role ? { role } : undefined,
      select: publicUserSelect,
      orderBy: { createdAt: 'desc' },
    });
  }

  async findJanitors(query: { specialization?: Category; available?: string; currentJobSeverity?: Severity }) {
    const where: Prisma.UserWhereInput = { role: Role.janitor };

    if (query.specialization) {
      where.specializations = { some: { category: query.specialization } };
    }

    const activeJobSome: Prisma.JobWhereInput = { finishedAt: null };

    if (query.currentJobSeverity) {
      activeJobSome.report = { severity: query.currentJobSeverity };
    }

    if (query.available === 'true') {
      // Filter flag: when requested, return only janitors who can take a job now.
      where.active = true;
      where.jobs = { none: { finishedAt: null } };
    } else if (query.currentJobSeverity) {
      // Severity filter implies an active job; keep it additive.
      where.jobs = { some: activeJobSome };
    }
    // When available is not 'true' (omitted/false), do not restrict availability so
    // unavailable janitors can still be selected (e.g. reassignment to higher-severity job).

    const janitors = await this.prisma.user.findMany({
      where,
      select: {
        ...publicUserSelect,
        jobs: {
          where: { finishedAt: null },
          orderBy: { startedAt: 'desc' },
          take: 1,
          select: {
            id: true,
            reportId: true,
            startedAt: true,
            estimateMinutes: true,
            report: {
              select: {
                id: true,
                title: true,
                severity: true,
                status: true,
                category: true,
                location: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return janitors.map(({ jobs, ...user }) => ({
      ...user,
      isAvailable: user.active && jobs.length === 0,
      currentJob: jobs[0] ?? null,
    }));
  }

  async findOne(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: publicUserSelect,
    });
    if (!user) {
      throw new NotFoundException(`User with ID ${id} not found`);
    }
    return user;
  }

  async create(actorId: string, dto: CreateUserDto) {
    const { user, activationToken } = await this.prisma.$transaction(async (tx) => {
      const created = await this.createInTx(tx, actorId, dto);
      const token = await this.createActivationToken(
        tx,
        created.id,
        ActivationTokenPurpose.INVITE,
        INVITE_EXPIRY_HOURS,
      );
      return { user: created, activationToken: token };
    });

    const emailSent = await this.sendActivationEmail(user, activationToken);
    return { ...(await this.findOne(user.id)), emailSent };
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

    // A placeholder until the invitee sets their own password during activation.
    const tempPassword = crypto.randomBytes(16).toString('hex');
    const passwordHash = await argon2.hash(tempPassword);

    const newUser = await tx.user.create({
      data: {
        name: dto.name,
        email: dto.email,
        passwordHash,
        role: dto.role,
        roomNumber: dto.roomNumber,
        active: false, // inactive until the invite is accepted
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

  private async createActivationToken(
    tx: Prisma.TransactionClient,
    userId: string,
    purpose: ActivationTokenPurpose,
    expiresInHours: number,
  ): Promise<string> {
    // A new invitation invalidates any unused invitation for the same user.
    if (purpose === ActivationTokenPurpose.INVITE) {
      await tx.activationToken.updateMany({
        where: { userId, type: purpose, usedAt: null },
        data: { usedAt: new Date() },
      });
    }

    const tokenString = crypto.randomBytes(32).toString('hex');
    const tokenHash = await argon2.hash(tokenString);
    const expiresAt = new Date(Date.now() + expiresInHours * 60 * 60 * 1000);

    await tx.activationToken.create({
      data: {
        userId,
        tokenHash,
        type: purpose,
        expiresAt,
      },
    });

    return tokenString;
  }

  private async sendActivationEmail(
    user: { email: string; name: string },
    token: string,
  ): Promise<boolean> {
    try {
      await this.mailService.sendActivationEmail(
        { email: user.email, name: user.name },
        token,
      );
      return true;
    } catch (error) {
      // The user is already committed; report the delivery failure instead of
      // rolling back or hiding it behind a misleading success message.
      this.logger.error(
        `Activation email failed for ${user.email}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      return false;
    }
  }

  async update(actorId: string, id: string, dto: UpdateUserDto) {
    const oldUser = await this.findOne(id);

    if (dto.active === true && !oldUser.activatedAt) {
      throw new BadRequestException(
        'This account has no password yet. Resend the activation email instead.',
      );
    }

    const updatedUser = await this.prisma.$transaction(async (tx) => {
      // Deactivation ends all existing sessions immediately; JWT/refresh
      // checks already reject inactive users, but revoking removes live rows.
      if (dto.active === false) {
        await tx.refreshToken.updateMany({
          where: { userId: id, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }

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

    if (dto.active === false) {
      await this.notifications.disconnectUser(id);
    }

    return this.findOne(updatedUser.id);
  }

  /** Re-sends the one-time activation email (only for never-activated users). */
  async invite(actorId: string, id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        name: true,
        active: true,
        activatedAt: true,
      },
    });
    if (!user) {
      throw new NotFoundException(`User with ID ${id} not found`);
    }
    if (user.activatedAt) {
      throw new BadRequestException('This account is already activated');
    }

    const token = await this.prisma.$transaction((tx) =>
      this.createActivationToken(
        tx,
        user.id,
        ActivationTokenPurpose.INVITE,
        INVITE_EXPIRY_HOURS,
      ),
    );
    const emailSent = await this.sendActivationEmail(user, token);

    await this.prisma.auditLog.create({
      data: {
        actorId,
        action: 'INVITE_USER',
        targetUserId: user.id,
        newValue: JSON.stringify({ emailSent }),
      },
    });

    return {
      message: emailSent
        ? 'Activation email sent'
        : 'Activation email could not be sent; check SMTP configuration',
      emailSent,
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
    const invitations: { email: string; name: string; token: string }[] = [];
    try {
      await this.prisma.$transaction(async (tx) => {
        for (const { row, dto } of rows) {
          try {
            const user = await this.createInTx(tx, actorId, dto);
            const token = await this.createActivationToken(
              tx,
              user.id,
              ActivationTokenPurpose.INVITE,
              INVITE_EXPIRY_HOURS,
            );
            invitations.push({ email: user.email, name: user.name, token });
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

    // Users are committed at this point; email delivery happens afterwards so
    // a mail failure never discards imported records.
    const emailFailures: { email: string; message: string }[] = [];
    for (const invitation of invitations) {
      const sent = await this.sendActivationEmail(invitation, invitation.token);
      if (!sent) {
        emailFailures.push({
          email: invitation.email,
          message: 'Activation email could not be sent',
        });
      }
    }

    return { imported: rows.length, errors: [], emailFailures };
  }
}
