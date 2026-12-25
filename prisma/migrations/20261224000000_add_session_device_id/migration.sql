-- Add deviceId to Session model for persistent device fingerprinting
-- WARNING: This migration modifies the sessions table on an existing database.
-- Run with: prisma migrate deploy  (or apply manually with psql)
-- Do NOT run prisma migrate reset — that would drop all data.

ALTER TABLE "sessions" ADD COLUMN "deviceId" TEXT;

-- Create index for device lookups
CREATE INDEX IF NOT EXISTS "sessions_deviceId_idx" ON "sessions"("deviceId");
