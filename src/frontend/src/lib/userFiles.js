/**
 * Per-user files kept in this browser (IndexedDB): the profile CV and the profile photo.
 * The CV file itself is also stored privately on AWS S3 when it is uploaded; this local copy
 * lets the user see, download and reuse their latest CV without uploading it again.
 * Everything is keyed by the Cognito user id, so two people on one computer never see each other's files.
 */
const DB_NAME = 'career_copilot';
const STORE = 'files';

function openDb() {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) return reject(new Error('Browser storage is not available.'));
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx(mode, fn) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const store = t.objectStore(STORE);
    const req = fn(store);
    t.oncomplete = () => { db.close(); resolve(req?.result); };
    t.onerror = () => { db.close(); reject(t.error); };
  });
}

const key = (kind, userId) => `${kind}:${userId || 'guest'}`;

export async function getItem(kind, userId) {
  try {
    return (await tx('readonly', (s) => s.get(key(kind, userId)))) ?? null;
  } catch {
    return null;
  }
}

export async function setItem(kind, userId, value) {
  await tx('readwrite', (s) => s.put(value, key(kind, userId)));
  window.dispatchEvent(new CustomEvent('cc-user-files', { detail: { kind } }));
}

export async function removeItem(kind, userId) {
  try {
    await tx('readwrite', (s) => s.delete(key(kind, userId)));
  } finally {
    window.dispatchEvent(new CustomEvent('cc-user-files', { detail: { kind } }));
  }
}

/** Deletes everything stored for this user on this device (used by "Delete account"). */
export async function clearUserFiles(userId) {
  await Promise.allSettled([removeItem('cv', userId), removeItem('photo', userId)]);
}

/* ---------------- Profile CV ---------------- */

/**
 * @typedef {{ fileName: string, fileType: string, fileSize: number, blob: Blob, uploadedAt: string,
 *             cvId: string, cvText: string, extractionMethod: string | null }} SavedCv
 */
export const getSavedCv = (userId) => getItem('cv', userId);
export const saveCv = (userId, cv) => setItem('cv', userId, cv);
export const removeSavedCv = (userId) => removeItem('cv', userId);

/* ---------------- Profile photo ---------------- */

export const getPhoto = (userId) => getItem('photo', userId);
export const savePhoto = (userId, dataUrl) => setItem('photo', userId, dataUrl);
export const removePhoto = (userId) => removeItem('photo', userId);

/** Crops an image file to a centred square and returns a small JPEG data URL (256 × 256). */
export function resizePhoto(file, size = 256) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const side = Math.min(img.naturalWidth, img.naturalHeight);
      const sx = (img.naturalWidth - side) / 2;
      const sy = (img.naturalHeight - side) / 2;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, size, size);
      ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/jpeg', 0.88));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('This image could not be read. Please choose a JPG or PNG file.'));
    };
    img.src = url;
  });
}
