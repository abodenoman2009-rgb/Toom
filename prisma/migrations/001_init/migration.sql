-- Rafiq AI Free-Tier PostgreSQL Migration (Supabase Free Tier compatible)
CREATE TABLE IF NOT EXISTS "users" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "email" TEXT NOT NULL UNIQUE,
  "password_hash" TEXT NOT NULL,
  "email_verified" BOOLEAN NOT NULL DEFAULT FALSE,
  "failed_login_attempts" INTEGER NOT NULL DEFAULT 0,
  "locked_until" TIMESTAMPTZ,
  "revoked_before" TIMESTAMPTZ,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "user_profiles" (
  "user_id" TEXT NOT NULL PRIMARY KEY REFERENCES "users"("id") ON DELETE CASCADE,
  "display_name" TEXT NOT NULL DEFAULT '',
  "preferred_name" TEXT NOT NULL DEFAULT '',
  "bio" TEXT NOT NULL DEFAULT '',
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "user_settings" (
  "user_id" TEXT NOT NULL PRIMARY KEY REFERENCES "users"("id") ON DELETE CASCADE,
  "ui_language" TEXT NOT NULL DEFAULT 'ar',
  "preferred_language" TEXT NOT NULL DEFAULT 'ar',
  "theme" TEXT NOT NULL DEFAULT 'dark',
  "ai_model" TEXT NOT NULL DEFAULT 'gemini-4-hydrogen',
  "ollama_model" TEXT NOT NULL DEFAULT 'llama3.2',
  "voice_uri" TEXT NOT NULL DEFAULT '',
  "voice_name" TEXT NOT NULL DEFAULT '',
  "voice_speed" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
  "voice_pitch" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
  "voice_volume" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
  "memory_enabled" BOOLEAN NOT NULL DEFAULT TRUE,
  "auto_read_replies" BOOLEAN NOT NULL DEFAULT TRUE,
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "conversations" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "user_id" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "title" TEXT NOT NULL,
  "language" TEXT NOT NULL DEFAULT 'ar',
  "last_modality" TEXT NOT NULL DEFAULT 'text',
  "last_message_preview" TEXT NOT NULL DEFAULT '',
  "message_count" INTEGER NOT NULL DEFAULT 0,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "conversations_user_id_updated_at_idx" ON "conversations"("user_id", "updated_at" DESC);

CREATE TABLE IF NOT EXISTS "messages" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "conversation_id" TEXT NOT NULL REFERENCES "conversations"("id") ON DELETE CASCADE,
  "user_id" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "role" TEXT NOT NULL,
  "content" TEXT NOT NULL,
  "modality" TEXT NOT NULL DEFAULT 'text',
  "language" TEXT NOT NULL DEFAULT 'ar',
  "model" TEXT NOT NULL DEFAULT 'gemini-4-hydrogen',
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "messages_conversation_id_created_at_idx" ON "messages"("conversation_id", "created_at" ASC);

CREATE TABLE IF NOT EXISTS "memory_items" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "user_id" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "category" TEXT NOT NULL,
  "content" TEXT NOT NULL,
  "keywords_json" TEXT NOT NULL DEFAULT '[]',
  "importance" TEXT NOT NULL DEFAULT 'medium',
  "consent_confirmed" BOOLEAN NOT NULL DEFAULT TRUE,
  "source_conversation_id" TEXT REFERENCES "conversations"("id") ON DELETE SET NULL,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "memory_items_user_id_updated_at_idx" ON "memory_items"("user_id", "updated_at" DESC);

CREATE TABLE IF NOT EXISTS "devices" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "user_id" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "device_name" TEXT NOT NULL,
  "platform" TEXT NOT NULL,
  "user_agent" TEXT NOT NULL DEFAULT '',
  "last_ip" TEXT NOT NULL DEFAULT '',
  "last_seen_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "devices_user_id_last_seen_at_idx" ON "devices"("user_id", "last_seen_at" DESC);

CREATE TABLE IF NOT EXISTS "sessions" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "user_id" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "device_id" TEXT NOT NULL REFERENCES "devices"("id") ON DELETE CASCADE,
  "token_hash" TEXT NOT NULL,
  "revoked" BOOLEAN NOT NULL DEFAULT FALSE,
  "expires_at" TIMESTAMPTZ NOT NULL,
  "last_active_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "sessions_user_id_revoked_expires_at_idx" ON "sessions"("user_id", "revoked", "expires_at");

CREATE TABLE IF NOT EXISTS "email_verifications" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "user_id" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "email" TEXT NOT NULL,
  "otp_hash" TEXT NOT NULL,
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "used" BOOLEAN NOT NULL DEFAULT FALSE,
  "expires_at" TIMESTAMPTZ NOT NULL,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "email_verifications_email_used_expires_at_idx" ON "email_verifications"("email", "used", "expires_at");

CREATE TABLE IF NOT EXISTS "password_resets" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "user_id" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "email" TEXT NOT NULL,
  "otp_hash" TEXT NOT NULL,
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "used" BOOLEAN NOT NULL DEFAULT FALSE,
  "expires_at" TIMESTAMPTZ NOT NULL,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "password_resets_email_used_expires_at_idx" ON "password_resets"("email", "used", "expires_at");

CREATE TABLE IF NOT EXISTS "usage_records" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "user_id" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "feature" TEXT NOT NULL,
  "provider" TEXT NOT NULL,
  "model" TEXT NOT NULL,
  "input_tokens" INTEGER NOT NULL DEFAULT 0,
  "output_tokens" INTEGER NOT NULL DEFAULT 0,
  "voice_seconds" INTEGER NOT NULL DEFAULT 0,
  "status" TEXT NOT NULL DEFAULT 'ok',
  "error_code" TEXT,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "usage_records_user_id_created_at_idx" ON "usage_records"("user_id", "created_at" DESC);

CREATE TABLE IF NOT EXISTS "security_events" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "user_id" TEXT REFERENCES "users"("id") ON DELETE SET NULL,
  "event_type" TEXT NOT NULL,
  "ip_address" TEXT NOT NULL DEFAULT '',
  "detail" TEXT NOT NULL DEFAULT '',
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "security_events_user_id_created_at_idx" ON "security_events"("user_id", "created_at" DESC);
