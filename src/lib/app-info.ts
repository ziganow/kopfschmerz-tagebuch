/**
 * App version and build timestamp, injected at build time via `next.config.ts`
 * (`env` -> NEXT_PUBLIC_*). Falls back to "dev" when running without a build.
 */
export const APP_VERSION = process.env.NEXT_PUBLIC_APP_VERSION ?? "dev";

export const APP_BUILD_DATE = process.env.NEXT_PUBLIC_BUILD_DATE ?? "";
