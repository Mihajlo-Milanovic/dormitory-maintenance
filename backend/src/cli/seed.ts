import { ROLES, type Role } from '@dormitory/shared';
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
    email: `${role.replace('_', '-')}@dorm.test`,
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

  const { count } = await prisma.user.createMany({
    data: [...activated, notActivated],
    skipDuplicates: true, // accounts that already exist stay as they are
  });

  const janitor = await prisma.user.findUnique({
    where: { email: 'janitor@dorm.test' },
    include: { specializations: true },
  });
  if (janitor?.specializations.length === 0) {
    await prisma.janitorSpecialization.createMany({
      data: (['plumbing', 'heating'] as const).map((category) => ({
        janitorId: janitor.id,
        category,
      })),
    });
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
  console.log(`${count} test accounts were added.`);
} finally {
  await prisma.$disconnect();
}
