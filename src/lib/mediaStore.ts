// Local IndexedDB storage for binary media uploads (audio, images, video)
// keeps large files out of localStorage and Firestore document size limits.

const DB_NAME = 'mahanyasam_media_db';
const DB_VERSION = 1;
const STORE_NAME = 'files';

interface StoredMediaRecord {
  id: string;
  name: string;
  mimeType: string;
  blob: Blob;
  updatedAt: number;
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openMediaDb(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('IndexedDB is unavailable in this environment.'));
  }
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open media database.'));
  });
  return dbPromise;
}

const objectUrlCache = new Map<string, string>();

export async function saveMediaFile(id: string, file: File): Promise<string> {
  const db = await openMediaDb();
  const record: StoredMediaRecord = {
    id,
    name: file.name,
    mimeType: file.type || 'application/octet-stream',
    blob: file,
    updatedAt: Date.now(),
  };

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to store media file.'));
  });

  const existingUrl = objectUrlCache.get(id);
  if (existingUrl) {
    URL.revokeObjectURL(existingUrl);
  }
  const nextUrl = URL.createObjectURL(file);
  objectUrlCache.set(id, nextUrl);
  return nextUrl;
}

export async function getMediaObjectUrl(id: string): Promise<string | null> {
  const cached = objectUrlCache.get(id);
  if (cached) return cached;

  try {
    const db = await openMediaDb();
    const record = await new Promise<StoredMediaRecord | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () => resolve(req.result as StoredMediaRecord | undefined);
      req.onerror = () => reject(req.error ?? new Error('Failed to read media file.'));
    });
    if (!record) return null;
    const url = URL.createObjectURL(record.blob);
    objectUrlCache.set(id, url);
    return url;
  } catch {
    return null;
  }
}

export async function deleteMediaFile(id: string): Promise<void> {
  const cached = objectUrlCache.get(id);
  if (cached) {
    URL.revokeObjectURL(cached);
    objectUrlCache.delete(id);
  }
  try {
    const db = await openMediaDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to delete media file.'));
    });
  } catch {
    // Best-effort local cleanup
  }
}
