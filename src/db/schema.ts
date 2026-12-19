import {
  pgTable,
  text,
  integer,
  doublePrecision,
  boolean,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: text("id").primaryKey(),
  username: text("username").notNull().unique(),
  displayName: text("display_name").notNull(),
  passwordHash: text("password_hash").notNull(),
  role: text("role").$type<"admin" | "patient">().notNull().default("patient"),
  defaultLat: doublePrecision("default_lat"),
  defaultLon: doublePrecision("default_lon"),
  defaultLocationName: text("default_location_name"),
  birthDate: text("birth_date"),
  preferencesJson: text("preferences_json"),
  createdAt: text("created_at").notNull(),
});

export const doctorShares = pgTable(
  "doctor_shares",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    token: text("token").notNull().unique(),
    pinHash: text("pin_hash").notNull(),
    label: text("label").notNull(),
    rangeDays: integer("range_days"),
    permissionsJson: text("permissions_json"),
    expiresAt: text("expires_at").notNull(),
    revokedAt: text("revoked_at"),
    lastAccessedAt: text("last_accessed_at"),
    accessCount: integer("access_count").notNull().default(0),
    createdAt: text("created_at").notNull(),
  },
  (table) => [index("idx_doctor_shares_user").on(table.userId)]
);

export const weatherSnapshots = pgTable(
  "weather_snapshots",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    capturedAt: text("captured_at").notNull(),
    latitude: doublePrecision("latitude").notNull(),
    longitude: doublePrecision("longitude").notNull(),
    elevationM: doublePrecision("elevation_m"),
    locationLabel: text("location_label"),
    temperatureC: doublePrecision("temperature_c"),
    humidityPct: doublePrecision("humidity_pct"),
    pressureHpa: doublePrecision("pressure_hpa"),
    pressureDelta3h: doublePrecision("pressure_delta_3h"),
    pressureDelta24h: doublePrecision("pressure_delta_24h"),
    pressureSystem: text("pressure_system").$type<"high" | "normal" | "low">(),
    precipitationMm: doublePrecision("precipitation_mm"),
    windSpeedKmh: doublePrecision("wind_speed_kmh"),
    weatherCode: integer("weather_code"),
    condition: text("condition"),
    conditionLabel: text("condition_label"),
    source: text("source").notNull().default("open-meteo"),
  },
  (table) => [
    index("idx_weather_snapshots_user_time").on(table.userId, table.capturedAt),
  ]
);

export const weatherHourly = pgTable(
  "weather_hourly",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    latKey: text("lat_key").notNull(),
    lonKey: text("lon_key").notNull(),
    hourIso: text("hour_iso").notNull(),
    temperatureC: doublePrecision("temperature_c"),
    humidityPct: doublePrecision("humidity_pct"),
    pressureHpa: doublePrecision("pressure_hpa"),
    precipitationMm: doublePrecision("precipitation_mm"),
    weatherCode: integer("weather_code"),
    condition: text("condition"),
    conditionLabel: text("condition_label"),
  },
  (table) => [
    uniqueIndex("uq_weather_hourly_user_loc_hour").on(
      table.userId,
      table.latKey,
      table.lonKey,
      table.hourIso
    ),
    index("idx_weather_hourly_user_hour").on(table.userId, table.hourIso),
  ]
);

export const episodes = pgTable(
  "episodes",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    startedAt: text("started_at").notNull(),
    endedAt: text("ended_at"),
    headacheType: text("headache_type")
      .$type<"headache" | "migraine" | "migraine_aura" | "cluster">()
      .notNull()
      .default("headache"),
    peakIntensity: integer("peak_intensity").notNull().default(5),
    symptomsJson: text("symptoms_json"),
    impairment: text("impairment").$type<"none" | "mild" | "severe">(),
    notes: text("notes"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    index("idx_episodes_user_started").on(table.userId, table.startedAt),
  ]
);

export const painReadings = pgTable(
  "pain_readings",
  {
    id: text("id").primaryKey(),
    episodeId: text("episode_id")
      .notNull()
      .references(() => episodes.id, { onDelete: "cascade" }),
    recordedAt: text("recorded_at").notNull(),
    intensity: integer("intensity").notNull(),
    regionsJson: text("regions_json").notNull().default("[]"),
    regionLevelsJson: text("region_levels_json"),
    latitude: doublePrecision("latitude"),
    longitude: doublePrecision("longitude"),
    elevationM: doublePrecision("elevation_m"),
    locationLabel: text("location_label"),
    weatherSnapshotId: text("weather_snapshot_id").references(
      () => weatherSnapshots.id,
      { onDelete: "set null" }
    ),
  },
  (table) => [
    index("idx_pain_readings_episode_time").on(
      table.episodeId,
      table.recordedAt
    ),
  ]
);

export const tags = pgTable(
  "tags",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    category: text("category")
      .$type<"medication" | "prophylaxis" | "relief" | "nutrition" | "trigger">()
      .notNull(),
    name: text("name").notNull(),
    defaultDosage: text("default_dosage"),
    usageCount: integer("usage_count").notNull().default(0),
    lastUsedAt: text("last_used_at"),
    archived: boolean("archived").notNull().default(false),
    createdAt: text("created_at").notNull(),
  },
  (table) => [
    index("idx_tags_user_cat_usage").on(
      table.userId,
      table.category,
      table.usageCount
    ),
  ]
);

export const contextEvents = pgTable(
  "context_events",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    episodeId: text("episode_id").references(() => episodes.id, {
      onDelete: "set null",
    }),
    tagId: text("tag_id").references(() => tags.id, { onDelete: "set null" }),
    category: text("category")
      .$type<"medication" | "prophylaxis" | "relief" | "nutrition" | "trigger">()
      .notNull(),
    label: text("label").notNull(),
    dosage: text("dosage"),
    occurredAt: text("occurred_at").notNull(),
    notes: text("notes"),
    createdAt: text("created_at").notNull(),
  },
  (table) => [
    index("idx_context_events_user_time").on(table.userId, table.occurredAt),
    index("idx_context_events_episode").on(table.episodeId),
  ]
);

export const activityLogs = pgTable(
  "activity_logs",
  {
    id: text("id").primaryKey(),
    createdAt: text("created_at").notNull(),
    ownerUserId: text("owner_user_id").references(() => users.id, {
      onDelete: "cascade",
    }),
    actorType: text("actor_type")
      .$type<"patient" | "admin" | "doctor" | "anonymous">()
      .notNull(),
    actorLabel: text("actor_label").notNull(),
    action: text("action").notNull(),
    severity: text("severity")
      .$type<"info" | "warning" | "security">()
      .notNull()
      .default("info"),
    summary: text("summary").notNull(),
    detailsJson: text("details_json"),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    shareId: text("share_id").references(() => doctorShares.id, {
      onDelete: "set null",
    }),
  },
  (table) => [
    index("idx_activity_logs_owner_time").on(table.ownerUserId, table.createdAt),
    index("idx_activity_logs_actor_time").on(table.actorType, table.createdAt),
    index("idx_activity_logs_share").on(table.shareId),
  ]
);

export const aiConfigs = pgTable(
  "ai_configs",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .unique()
      .references(() => users.id, { onDelete: "cascade" }),
    provider: text("provider")
      .$type<"ollama" | "gemini" | "anthropic" | "openai">()
      .notNull()
      .default("ollama"),
    model: text("model").notNull().default("qwen2.5:14b"),
    baseUrl: text("base_url"),
    apiKeyEncrypted: text("api_key_encrypted"),
    anonymizeCloudData: boolean("anonymize_cloud_data").notNull().default(true),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [index("idx_ai_configs_user").on(table.userId)]
);

export const aiReports = pgTable(
  "ai_reports",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: text("created_at").notNull(),
    provider: text("provider")
      .$type<"ollama" | "gemini" | "anthropic" | "openai">()
      .notNull(),
    model: text("model").notNull(),
    fromIso: text("from_iso").notNull(),
    toIso: text("to_iso").notNull(),
    episodeCount: integer("episode_count").notNull().default(0),
    customQuestion: text("custom_question"),
    reportJson: text("report_json").notNull(),
  },
  (table) => [
    index("idx_ai_reports_user_created").on(table.userId, table.createdAt),
  ]
);

export const prophylaxisPlans = pgTable(
  "prophylaxis_plans",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    category: text("category")
      .$type<
        "cgrp_injection" | "oral_daily" | "botox" | "infusion" | "supplement" | "other"
      >()
      .notNull()
      .default("cgrp_injection"),
    dosage: text("dosage"),
    intervalDays: integer("interval_days"),
    intervalLabel: text("interval_label"),
    startedAt: text("started_at").notNull(),
    endedAt: text("ended_at"),
    notes: text("notes"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [index("idx_prophylaxis_plans_user").on(table.userId)]
);

export const prophylaxisDoses = pgTable(
  "prophylaxis_doses",
  {
    id: text("id").primaryKey(),
    planId: text("plan_id")
      .notNull()
      .references(() => prophylaxisPlans.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    takenAt: text("taken_at").notNull(),
    dosage: text("dosage"),
    injectionSite: text("injection_site"),
    notes: text("notes"),
    createdAt: text("created_at").notNull(),
  },
  (table) => [
    index("idx_prophylaxis_doses_user_time").on(table.userId, table.takenAt),
    index("idx_prophylaxis_doses_plan").on(table.planId),
  ]
);

export type User = typeof users.$inferSelect;
export type DoctorShare = typeof doctorShares.$inferSelect;
export type Episode = typeof episodes.$inferSelect;
export type PainReading = typeof painReadings.$inferSelect;
export type Tag = typeof tags.$inferSelect;
export type ContextEvent = typeof contextEvents.$inferSelect;
export type WeatherSnapshot = typeof weatherSnapshots.$inferSelect;
export type WeatherHourly = typeof weatherHourly.$inferSelect;
export type ActivityLog = typeof activityLogs.$inferSelect;
export type AiConfig = typeof aiConfigs.$inferSelect;
export type AiReport = typeof aiReports.$inferSelect;
export type ProphylaxisPlan = typeof prophylaxisPlans.$inferSelect;
export type ProphylaxisDose = typeof prophylaxisDoses.$inferSelect;
