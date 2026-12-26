-- CreateEnum
CREATE TYPE "Category" AS ENUM ('plumbing', 'electrical', 'furniture', 'heating', 'other');

-- CreateTable
CREATE TABLE "JanitorSpecialization" (
    "janitorId" UUID NOT NULL,
    "category" "Category" NOT NULL,

    CONSTRAINT "JanitorSpecialization_pkey" PRIMARY KEY ("janitorId","category")
);

-- AddForeignKey
ALTER TABLE "JanitorSpecialization" ADD CONSTRAINT "JanitorSpecialization_janitorId_fkey" FOREIGN KEY ("janitorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
