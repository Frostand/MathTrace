import type { AppState } from "./types";
import { createSeedState } from "./seed";
import { validateImportedState } from "./engine";

const DB_NAME = "mathtrace-amc-cache";
const STORE = "snapshots";

function openCache(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  return new Promise((resolve) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve(null);
  });
}

async function readCache() {
  const database = await openCache();
  if (!database) return null;
  return new Promise<AppState | null>((resolve) => {
    const request = database.transaction(STORE, "readonly").objectStore(STORE).get("sample");
    request.onsuccess = () => resolve(validateImportedState(request.result) ? request.result : null);
    request.onerror = () => resolve(null);
  });
}

async function writeCache(state: AppState) {
  const database = await openCache();
  if (!database) return;
  await new Promise<void>((resolve) => {
    const request = database.transaction(STORE, "readwrite").objectStore(STORE).put(state, "sample");
    request.onsuccess = () => resolve();
    request.onerror = () => resolve();
  });
}

export async function loadAppState(): Promise<{ state: AppState; source: "local" | "seed" }> {
  const cached = await readCache();
  if (cached) return { state: cached, source: "local" };
  const state = createSeedState();
  await writeCache(state);
  return { state, source: "seed" };
}

export async function saveAppState(state: AppState) {
  const next = { ...state, updatedAt: new Date().toISOString() };
  await writeCache(next);
  return { online: true };
}

export function exportAppState(state: AppState) {
  return JSON.stringify(state, null, 2);
}

export function importAppState(text: string) {
  const value: unknown = JSON.parse(text);
  if (!validateImportedState(value)) throw new Error("This file is not a valid MathTrace AMC export.");
  return value;
}
