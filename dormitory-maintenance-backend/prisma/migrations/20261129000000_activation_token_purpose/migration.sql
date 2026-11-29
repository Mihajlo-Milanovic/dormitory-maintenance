-- Add a purpose to activation tokens so invite links cannot be used as
-- password-reset links (and vice versa).
ALTER TABLE "ActivationToken" ADD COLUMN "type" TEXT NOT NULL DEFAULT 'INVITE';

-- Existing tokens have an unknown purpose; invalidate them and let admins
-- resend invitations / users request a fresh reset link.
UPDATE "ActivationToken" SET "usedAt" = NOW() WHERE "usedAt" IS NULL;
