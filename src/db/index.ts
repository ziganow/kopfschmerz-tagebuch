import crypto from "node:crypto";
import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import * as schema from "./schema";
import { DEFAULT_TAGS } from "@/lib/constants";

type DrizzleDb = ReturnType<typeof drizzle<typeof schema>>;

const globalForDb = globalThis as unknown as {
  __kopfPool?: Pool;
  __kopfDb?: DrizzleDb;
  __kopfInitPromise?: Promise<void>;
};

function getConnectionString(): string {
  return (
    process.env.DATABASE_URL ||
    "postgres://kopfschmerz:kopfschmerz@127.0.0.1:5432/kopfschmerz"
  );
}

function getPool(): Pool {
  if (!globalForDb.__kopfPool) {
    globalForDb.__kopfPool = new Pool({
      connectionString: getConnectionString(),
      max: 10,
      idleTimeoutMillis: 30_000,
    });
  }
  return globalForDb.__kopfPool;
}

async function initializeTables(pool: Pool): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'patient',
      default_lat DOUBLE PRECISION,
      default_lon DOUBLE PRECISION,
      default_location_name TEXT,
      birth_date TEXT,
      preferences_json TEXT,
      created_at TEXT NOT NULL
    );
    ALTER TABLE users ADD COLUMN IF NOT EXISTS birth_date TEXT;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS preferences_json TEXT;

    CREATE TABLE IF NOT EXISTS doctor_shares (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token TEXT NOT NULL UNIQUE,
      pin_hash TEXT NOT NULL,
      label TEXT NOT NULL,
      range_days INTEGER,
      permissions_json TEXT,
      expires_at TEXT NOT NULL,
      revoked_at TEXT,
      last_accessed_at TEXT,
      access_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
    ALTER TABLE doctor_shares ADD COLUMN IF NOT EXISTS permissions_json TEXT;
    CREATE INDEX IF NOT EXISTS idx_doctor_shares_user ON doctor_shares(user_id);

    CREATE TABLE IF NOT EXISTS weather_snapshots (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      captured_at TEXT NOT NULL,
      latitude DOUBLE PRECISION NOT NULL,
      longitude DOUBLE PRECISION NOT NULL,
      elevation_m DOUBLE PRECISION,
      location_label TEXT,
      temperature_c DOUBLE PRECISION,
      humidity_pct DOUBLE PRECISION,
      pressure_hpa DOUBLE PRECISION,
      pressure_delta_3h DOUBLE PRECISION,
      pressure_delta_24h DOUBLE PRECISION,
      pressure_system TEXT,
      precipitation_mm DOUBLE PRECISION,
      wind_speed_kmh DOUBLE PRECISION,
      weather_code INTEGER,
      condition TEXT,
      condition_label TEXT,
      source TEXT NOT NULL DEFAULT 'open-meteo'
    );
    ALTER TABLE weather_snapshots ADD COLUMN IF NOT EXISTS user_id TEXT REFERENCES users(id) ON DELETE CASCADE;
    CREATE INDEX IF NOT EXISTS idx_weather_snapshots_user_time ON weather_snapshots(user_id, captured_at);

    CREATE TABLE IF NOT EXISTS weather_hourly (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      lat_key TEXT NOT NULL,
      lon_key TEXT NOT NULL,
      hour_iso TEXT NOT NULL,
      temperature_c DOUBLE PRECISION,
      humidity_pct DOUBLE PRECISION,
      pressure_hpa DOUBLE PRECISION,
      precipitation_mm DOUBLE PRECISION,
      weather_code INTEGER,
      condition TEXT,
      condition_label TEXT
    );
    ALTER TABLE weather_hourly ADD COLUMN IF NOT EXISTS user_id TEXT REFERENCES users(id) ON DELETE CASCADE;
    DROP INDEX IF EXISTS uq_weather_hourly_loc_hour;
    DROP INDEX IF EXISTS idx_weather_hourly_hour;
    CREATE UNIQUE INDEX IF NOT EXISTS uq_weather_hourly_user_loc_hour ON weather_hourly(user_id, lat_key, lon_key, hour_iso);
    CREATE INDEX IF NOT EXISTS idx_weather_hourly_user_hour ON weather_hourly(user_id, hour_iso);

    CREATE TABLE IF NOT EXISTS episodes (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      started_at TEXT NOT NULL,
      ended_at TEXT,
      headache_type TEXT NOT NULL DEFAULT 'headache',
      peak_intensity INTEGER NOT NULL DEFAULT 5,
      symptoms_json TEXT,
      impairment TEXT,
      notes TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    ALTER TABLE episodes ADD COLUMN IF NOT EXISTS headache_type TEXT NOT NULL DEFAULT 'headache';
    ALTER TABLE episodes ADD COLUMN IF NOT EXISTS symptoms_json TEXT;
    ALTER TABLE episodes ADD COLUMN IF NOT EXISTS impairment TEXT;
    CREATE INDEX IF NOT EXISTS idx_episodes_user_started ON episodes(user_id, started_at);

    CREATE TABLE IF NOT EXISTS pain_readings (
      id TEXT PRIMARY KEY,
      episode_id TEXT NOT NULL REFERENCES episodes(id) ON DELETE CASCADE,
      recorded_at TEXT NOT NULL,
      intensity INTEGER NOT NULL,
      regions_json TEXT NOT NULL DEFAULT '[]',
      region_levels_json TEXT,
      latitude DOUBLE PRECISION,
      longitude DOUBLE PRECISION,
      elevation_m DOUBLE PRECISION,
      location_label TEXT,
      weather_snapshot_id TEXT REFERENCES weather_snapshots(id) ON DELETE SET NULL
    );
    ALTER TABLE weather_snapshots ADD COLUMN IF NOT EXISTS elevation_m DOUBLE PRECISION;
    ALTER TABLE pain_readings ADD COLUMN IF NOT EXISTS region_levels_json TEXT;
    ALTER TABLE pain_readings ADD COLUMN IF NOT EXISTS elevation_m DOUBLE PRECISION;
    CREATE INDEX IF NOT EXISTS idx_pain_readings_episode_time ON pain_readings(episode_id, recorded_at);

    CREATE TABLE IF NOT EXISTS tags (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      category TEXT NOT NULL,
      name TEXT NOT NULL,
      default_dosage TEXT,
      usage_count INTEGER NOT NULL DEFAULT 0,
      last_used_at TEXT,
      archived BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_tags_user_cat_usage ON tags(user_id, category, usage_count);

    CREATE TABLE IF NOT EXISTS context_events (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      episode_id TEXT REFERENCES episodes(id) ON DELETE SET NULL,
      tag_id TEXT REFERENCES tags(id) ON DELETE SET NULL,
      category TEXT NOT NULL,
      label TEXT NOT NULL,
      dosage TEXT,
      occurred_at TEXT NOT NULL,
      notes TEXT,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_context_events_user_time ON context_events(user_id, occurred_at);
    CREATE INDEX IF NOT EXISTS idx_context_events_episode ON context_events(episode_id);

    CREATE TABLE IF NOT EXISTS activity_logs (
      id TEXT PRIMARY KEY,
      created_at TEXT NOT NULL,
      owner_user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
      actor_type TEXT NOT NULL,
      actor_label TEXT NOT NULL,
      action TEXT NOT NULL,
      severity TEXT NOT NULL DEFAULT 'info',
      summary TEXT NOT NULL,
      details_json TEXT,
      ip_address TEXT,
      user_agent TEXT,
      share_id TEXT REFERENCES doctor_shares(id) ON DELETE SET NULL
    );
    CREATE INDEX IF NOT EXISTS idx_activity_logs_owner_time ON activity_logs(owner_user_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_activity_logs_actor_time ON activity_logs(actor_type, created_at);
    CREATE INDEX IF NOT EXISTS idx_activity_logs_share ON activity_logs(share_id);

    CREATE TABLE IF NOT EXISTS ai_configs (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      provider TEXT NOT NULL DEFAULT 'ollama',
      model TEXT NOT NULL DEFAULT 'qwen2.5:14b',
      base_url TEXT,
      api_key_encrypted TEXT,
      anonymize_cloud_data BOOLEAN NOT NULL DEFAULT TRUE,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_ai_configs_user ON ai_configs(user_id);

    CREATE TABLE IF NOT EXISTS ai_reports (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      provider TEXT NOT NULL,
      model TEXT NOT NULL,
      from_iso TEXT NOT NULL,
      to_iso TEXT NOT NULL,
      episode_count INTEGER NOT NULL DEFAULT 0,
      custom_question TEXT,
      report_json TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_ai_reports_user_created ON ai_reports(user_id, created_at);

    CREATE TABLE IF NOT EXISTS prophylaxis_plans (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'cgrp_injection',
      dosage TEXT,
      interval_days INTEGER,
      interval_label TEXT,
      started_at TEXT NOT NULL,
      ended_at TEXT,
      notes TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_prophylaxis_plans_user ON prophylaxis_plans(user_id);

    CREATE TABLE IF NOT EXISTS prophylaxis_doses (
      id TEXT PRIMARY KEY,
      plan_id TEXT NOT NULL REFERENCES prophylaxis_plans(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      taken_at TEXT NOT NULL,
      dosage TEXT,
      injection_site TEXT,
      notes TEXT,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_prophylaxis_doses_user_time ON prophylaxis_doses(user_id, taken_at);
    CREATE INDEX IF NOT EXISTS idx_prophylaxis_doses_plan ON prophylaxis_doses(plan_id);

    -- Einmalige, idempotente Migration bestehender Wetterdaten auf strikte Benutzer-Trennung (user_id)
    UPDATE weather_snapshots ws
    SET user_id = e.user_id
    FROM pain_readings pr
    JOIN episodes e ON e.id = pr.episode_id
    WHERE pr.weather_snapshot_id = ws.id
      AND ws.user_id IS NULL;

    DELETE FROM weather_snapshots WHERE user_id IS NULL;

    UPDATE weather_hourly wh
    SET user_id = u.id
    FROM users u
    WHERE wh.user_id IS NULL
      AND wh.lat_key = '49.43'
      AND wh.lon_key = '11.09'
      AND u.username = 'demo';

    UPDATE weather_hourly
    SET user_id = (SELECT id FROM users ORDER BY CASE WHEN role = 'admin' THEN 0 ELSE 1 END, created_at ASC LIMIT 1)
    WHERE user_id IS NULL
      AND EXISTS (SELECT 1 FROM users);

    DELETE FROM weather_hourly WHERE user_id IS NULL;

    -- Idempotente Nachrüstung neuer Standard-Hilfen (Medizinisches Cannabis & CBD-Öl) für bestehende Konten
    INSERT INTO tags (id, user_id, category, name, default_dosage, usage_count, archived, created_at)
    SELECT
      'cannabis-default-' || u.id,
      u.id,
      'relief',
      'Medizinisches Cannabis (THC/CBD)',
      '5 mg / 2 Züge',
      0,
      FALSE,
      u.created_at
    FROM users u
    WHERE NOT EXISTS (
      SELECT 1 FROM tags t
      WHERE t.user_id = u.id
        AND LOWER(t.name) LIKE '%cannabis%'
    );

    INSERT INTO tags (id, user_id, category, name, default_dosage, usage_count, archived, created_at)
    SELECT
      'cbd-default-' || u.id,
      u.id,
      'relief',
      'CBD-Öl',
      '20 mg',
      0,
      FALSE,
      u.created_at
    FROM users u
    WHERE NOT EXISTS (
      SELECT 1 FROM tags t
      WHERE t.user_id = u.id
        AND LOWER(t.name) = 'cbd-öl'
    );
  `);
}

export async function getDb(): Promise<DrizzleDb> {
  const pool = getPool();
  if (!globalForDb.__kopfInitPromise) {
    globalForDb.__kopfInitPromise = initializeTables(pool).catch((err) => {
      globalForDb.__kopfInitPromise = undefined;
      throw err;
    });
  }
  await globalForDb.__kopfInitPromise;

  if (!globalForDb.__kopfDb) {
    globalForDb.__kopfDb = drizzle(pool, { schema });
  }
  return globalForDb.__kopfDb;
}

export async function seedDefaultTagsForUser(userId: string) {
  const db = await getDb();
  const now = new Date().toISOString();
  const rows = DEFAULT_TAGS.map((t) => ({
    id: crypto.randomUUID(),
    userId,
    category: t.category,
    name: t.name,
    defaultDosage: t.defaultDosage ?? null,
    usageCount: 0,
    lastUsedAt: null,
    archived: false,
    createdAt: now,
  }));
  await db.insert(schema.tags).values(rows);
}
