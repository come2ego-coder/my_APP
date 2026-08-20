// projects / winningPatterns の2ストアを持つIndexedDBラッパー。
// snap-kakeibo の lib/idb.ts と同じ「単一ユーザー・端末ローカル」方針を踏襲。
import type { Project, WinningPattern } from "./types";

const DB_NAME = "threads-note-app-projects";
const PROJECTS_STORE = "projects";
const PATTERNS_STORE = "winningPatterns";
const DB_VERSION = 1;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDBが利用できない環境です"));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(PROJECTS_STORE)) {
        db.createObjectStore(PROJECTS_STORE, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(PATTERNS_STORE)) {
        db.createObjectStore(PATTERNS_STORE, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function getAll<T>(storeName: string): Promise<T[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readonly");
    const req = tx.objectStore(storeName).getAll();
    req.onsuccess = () => resolve((req.result as T[]) ?? []);
    req.onerror = () => reject(req.error);
  });
}

async function get<T>(storeName: string, id: string): Promise<T | null> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readonly");
    const req = tx.objectStore(storeName).get(id);
    req.onsuccess = () => resolve((req.result as T | undefined) ?? null);
    req.onerror = () => reject(req.error);
  });
}

async function put<T>(storeName: string, value: T): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    tx.objectStore(storeName).put(value);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function remove(storeName: string, id: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    tx.objectStore(storeName).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function listProjects(): Promise<Project[]> {
  const projects = await getAll<Project>(PROJECTS_STORE);
  return projects.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function getProject(id: string): Promise<Project | null> {
  return get<Project>(PROJECTS_STORE, id);
}

export async function saveProject(project: Project): Promise<void> {
  const updated: Project = { ...project, updatedAt: new Date().toISOString() };
  await put(PROJECTS_STORE, updated);
}

export async function deleteProject(id: string): Promise<void> {
  await remove(PROJECTS_STORE, id);
}

export async function listWinningPatterns(): Promise<WinningPattern[]> {
  const patterns = await getAll<WinningPattern>(PATTERNS_STORE);
  return patterns.sort((a, b) => b.savedAt.localeCompare(a.savedAt));
}

export async function saveWinningPattern(pattern: WinningPattern): Promise<void> {
  await put(PATTERNS_STORE, pattern);
}

export async function deleteWinningPattern(id: string): Promise<void> {
  await remove(PATTERNS_STORE, id);
}
