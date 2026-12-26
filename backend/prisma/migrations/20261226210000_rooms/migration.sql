-- CreateTable
CREATE TABLE "Room" (
    "id" UUID NOT NULL,
    "number" TEXT NOT NULL,
    "floor" INTEGER NOT NULL,
    "capacity" INTEGER NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Room_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RoomAssignment" (
    "id" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "roomId" UUID NOT NULL,
    "from" TIMESTAMPTZ(3) NOT NULL,
    "to" TIMESTAMPTZ(3),

    CONSTRAINT "RoomAssignment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Room_number_key" ON "Room"("number");

-- AddForeignKey
ALTER TABLE "RoomAssignment" ADD CONSTRAINT "RoomAssignment_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoomAssignment" ADD CONSTRAINT "RoomAssignment_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "Room"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Written by hand, because the Prisma schema cannot describe them

-- A student has only one current assignment
CREATE UNIQUE INDEX "RoomAssignment_current_studentId_key" ON "RoomAssignment"("studentId") WHERE "to" IS NULL;

-- Finds the current occupants of a room
CREATE INDEX "RoomAssignment_current_roomId_idx" ON "RoomAssignment"("roomId") WHERE "to" IS NULL;

ALTER TABLE "Room" ADD CONSTRAINT "Room_capacity_check" CHECK ("capacity" >= 1);
