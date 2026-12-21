/**
 * Database bootstrap.
 *
 * Data lives in Cloudflare D1 (bound as `DB` in the Worker). The model layer in
 * `models/store.ts` talks to that binding directly. Local scripts and tests run
 * against the same API on an in-memory store instead, so no connection is made
 * here.
 */
import { setD1Database } from './models/index.js';

export async function connectDb(): Promise<void> {
  // The Worker entry binds D1 before the first request; nothing to connect.
}

export async function disconnectDb(): Promise<void> {
  // Drop the in-memory fallback when a local script finishes.
  setD1Database(null);
}

export const isDbConnected = (): boolean => true;
