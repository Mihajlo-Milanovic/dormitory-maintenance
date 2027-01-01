import { ROLES, type CreateReport, type Role } from '@dormitory/shared';
import type { Prisma } from '../generated/prisma/client.js';
import { PasswordService } from '../auth/password.service.js';
import { readCommandConfig } from '../config/config.js';
import { loadEnv } from '../config/load-env.js';
import { PrismaService } from '../prisma/prisma.service.js';

// The same for all test accounts. It is also in the README.
const PASSWORD = 'dormitory';

const NAMES: Readonly<Record<Role, readonly [firstName: string, lastName: string]>> = {
  student: ['Sara', 'Studentić'],
  janitor: ['Dragan', 'Domarić'],
  janitor_supervisor: ['Nada', 'Nadzorić'],
  porter: ['Petar', 'Portirić'],
  dorm_manager: ['Una', 'Upravnić'],
  admin: ['Aca', 'Adminić'],
};

/** What the janitor has done with a report. */
type Work = 'in_progress' | 'paused';

const REPORTS: readonly (CreateReport & { role: Role; hoursAgo: number; work?: Work })[] = [
  {
    role: 'student',
    hoursAgo: 2,
    category: 'plumbing',
    title: 'Leaking tap',
    description: 'The tap in the bathroom does not close completely.',
    location: 'Room 204, bathroom',
    severity: 'medium',
  },
  {
    role: 'student',
    hoursAgo: 50,
    category: 'furniture',
    title: 'Broken chair',
    description: 'One leg of the chair is broken.',
    location: 'Room 204',
    severity: 'low',
  },
  {
    role: 'porter',
    hoursAgo: 1,
    category: 'electrical',
    title: 'No light in the hall',
    description: 'Both lamps at the entrance are off.\nThe switch does nothing.',
    location: 'Ground floor, entrance',
    severity: 'high',
  },
  {
    role: 'dorm_manager',
    hoursAgo: 5,
    work: 'in_progress',
    category: 'heating',
    title: 'Cold radiators on the second floor',
    description: 'None of the radiators on the second floor are warm.',
    location: 'Second floor',
    severity: 'critical',
  },
  {
    role: 'janitor',
    hoursAgo: 26,
    category: 'electrical',
    title: 'Loose socket in the workshop',
    description: 'The socket next to the door comes out of the wall.',
    location: 'Workshop',
    severity: 'high',
  },
  {
    role: 'admin',
    hoursAgo: 72,
    category: 'other',
    title: 'Window does not close',
    description: 'The handle turns, but the window stays open.',
    location: 'Study room, third floor',
    severity: 'medium',
  },
  {
    role: 'porter',
    hoursAgo: 30,
    work: 'paused',
    category: 'plumbing',
    title: 'Clogged drain',
    description: 'The water in the sink goes down very slowly.',
    location: 'Ground floor, kitchen',
    severity: 'medium',
  },
];

/** The email of the test account with this role. It is also in the README. */
const emailOf = (role: Role) => `${role.replace('_', '-')}@dorm.test`;

const ago = (hours: number) => new Date(Date.now() - hours * 60 * 60_000);

interface WorkDone {
  job: Prisma.JobUncheckedCreateWithoutMaintenanceReportInput;
  events: Prisma.MaintenanceReportEventUncheckedCreateWithoutMaintenanceReportInput[];
}

/**
 * The janitor accepted the first report and had started the repair, when the supervisor assigned
 * them the other one, which is urgent.
 */
function workOn(work: Work, janitorId: string, supervisorId: string): WorkDone {
  const assigned = { actorId: supervisorId, at: ago(4) };
  const started = { fromStatus: 'accepted', toStatus: 'in_progress' } as const;
  if (work === 'paused') {
    return {
      job: { janitorId, createdAt: ago(28), startedAt: ago(27) },
      events: [
        {
          eventType: 'job_accepted',
          actorId: janitorId,
          janitorId,
          fromStatus: 'waiting',
          toStatus: 'accepted',
          at: ago(28),
        },
        { eventType: 'job_started', actorId: janitorId, ...started, at: ago(27) },
        {
          eventType: 'job_paused',
          ...assigned,
          fromStatus: 'in_progress',
          toStatus: 'paused',
          pauseReason: 'urgent_job',
        },
      ],
    };
  }
  const estimate = { estimateValue: 3, estimateUnit: 'hours' } as const;
  return {
    job: { janitorId, ...estimate, createdAt: ago(4), startedAt: ago(3) },
    events: [
      {
        eventType: 'job_assigned',
        ...assigned,
        janitorId,
        fromStatus: 'waiting',
        toStatus: 'accepted',
      },
      { eventType: 'job_started', actorId: janitorId, ...started, at: ago(3) },
      { eventType: 'time_estimate_updated', actorId: janitorId, ...estimate, at: ago(2.9) },
    ],
  };
}

loadEnv();

const config = readCommandConfig(process.env);
if (config.NODE_ENV === 'production') {
  console.error('Test data cannot be loaded in production.');
  process.exit(1);
}

const prisma = new PrismaService(config);
try {
  const passwordHash = await new PasswordService().hash(PASSWORD);
  const activated = ROLES.map((role) => ({
    firstName: NAMES[role][0],
    lastName: NAMES[role][1],
    email: emailOf(role),
    role,
    passwordHash,
    activatedAt: new Date(),
  }));
  const notActivated = {
    firstName: 'Novak',
    lastName: 'Nović',
    email: 'new-student@dorm.test',
    role: 'student' as const,
  };

  const secondJanitor = {
    firstName: 'Mira',
    lastName: 'Majstorović',
    email: 'janitor-2@dorm.test',
    role: 'janitor' as const,
    passwordHash,
    activatedAt: new Date(),
  };

  const { count } = await prisma.user.createMany({
    data: [...activated, secondJanitor, notActivated],
    skipDuplicates: true, // accounts that already exist stay as they are
  });

  for (const [email, categories] of [
    [emailOf('janitor'), ['plumbing', 'heating']],
    [secondJanitor.email, ['plumbing', 'electrical']],
  ] as const) {
    const janitor = await prisma.user.findUnique({
      where: { email },
      include: { specializations: true },
    });
    if (janitor?.specializations.length === 0) {
      await prisma.janitorSpecialization.createMany({
        data: categories.map((category) => ({ janitorId: janitor.id, category })),
      });
    }
  }

  if ((await prisma.room.count()) === 0) {
    const rooms = [1, 2, 3].flatMap((floor) =>
      [1, 2, 3, 3].map((capacity, index) => ({ number: `${floor}0${index + 1}`, floor, capacity })),
    );
    await prisma.room.createMany({ data: rooms });

    const { id: roomId } = await prisma.room.findUniqueOrThrow({ where: { number: '204' } });
    const students = await prisma.user.findMany({
      where: {
        email: { in: ['student@dorm.test', 'new-student@dorm.test'] },
        deactivatedAt: null,
      },
    });
    await prisma.roomAssignment.createMany({
      data: students.map(({ id }) => ({ studentId: id, roomId, from: new Date() })),
    });
    console.log(`${rooms.length} rooms were added.`);
  }

  if ((await prisma.maintenanceReport.count()) === 0) {
    const idOf = async (role: Role) =>
      (await prisma.user.findUniqueOrThrow({ where: { email: emailOf(role) } })).id;
    const janitorId = await idOf('janitor');
    const supervisorId = await idOf('janitor_supervisor');

    for (const { role, hoursAgo, work, ...report } of REPORTS) {
      const reporterId = await idOf(role);
      const createdAt = ago(hoursAgo);
      const done = work && workOn(work, janitorId, supervisorId);
      await prisma.maintenanceReport.create({
        data: {
          ...report,
          reporterId,
          createdAt,
          ...(done && { status: work, jobs: { create: done.job } }),
          events: {
            create: [
              { actorId: reporterId, eventType: 'report_created', at: createdAt },
              ...(done?.events ?? []),
            ],
          },
        },
      });
    }
    console.log(`${REPORTS.length} maintenance reports were added.`);
  }
  console.log(`${count} test accounts were added.`);
} finally {
  await prisma.$disconnect();
}
