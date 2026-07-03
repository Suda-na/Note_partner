const DB_NAME = "notepartner_offline";
const DB_VERSION = 1;
const STORE_NAME = "pending_edits";

export interface PendingEdit {
  id?: number;
  noteId: number;
  title: string;
  content: string;
  savedAt: number;
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, {
          keyPath: "id",
          autoIncrement: true,
        });
        store.createIndex("noteId", "noteId", { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function savePendingEdit(edit: Omit<PendingEdit, "id" | "savedAt">): Promise<number> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    const record = { ...edit, savedAt: Date.now() };
    const request = store.add(record);
    request.onsuccess = () => resolve(request.result as number);
    request.onerror = () => reject(request.error);
  });
}

export async function getAllPendingEdits(): Promise<PendingEdit[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const store = tx.objectStore(STORE_NAME);
    const request = store.getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function deletePendingEdit(id: number): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    const request = store.delete(id);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

export async function clearAllPendingEdits(): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    const request = store.clear();
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

export function isOnline(): boolean {
  return navigator.onLine;
}

export type SyncStatus = "idle" | "syncing" | "error" | "complete";

let syncStatus: SyncStatus = "idle";
const listeners: Set<(status: SyncStatus) => void> = new Set();

export function onSyncStatusChange(listener: (status: SyncStatus) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function setSyncStatus(status: SyncStatus) {
  syncStatus = status;
  listeners.forEach((fn) => fn(status));
}

export function getSyncStatus(): SyncStatus {
  return syncStatus;
}

export async function syncPendingEdits(
  updateNote: (noteId: number, data: { title: string; content: string }) => Promise<any>
): Promise<{ synced: number; failed: number }> {
  const edits = await getAllPendingEdits();
  if (edits.length === 0) return { synced: 0, failed: 0 };

  setSyncStatus("syncing");
  let synced = 0;
  let failed = 0;

  for (const edit of edits) {
    try {
      await updateNote(edit.noteId, { title: edit.title, content: edit.content });
      await deletePendingEdit(edit.id!);
      synced++;
    } catch (err) {
      console.error("同步离线编辑失败:", edit, err);
      failed++;
    }
  }

  setSyncStatus(failed > 0 ? "error" : "complete");
  setTimeout(() => setSyncStatus("idle"), 3000);
  return { synced, failed };
}

export function setupOnlineSync(
  updateNote: (noteId: number, data: { title: string; content: string }) => Promise<any>
): () => void {
  const handler = () => {
    if (navigator.onLine) {
      syncPendingEdits(updateNote);
    }
  };
  window.addEventListener("online", handler);
  return () => window.removeEventListener("online", handler);
}
