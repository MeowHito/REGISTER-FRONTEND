// Unsaved form drafts kept in IndexedDB. Unlike localStorage, IndexedDB stores File objects as they
// are (so picked images survive a reload) and is not capped at ~5 MB. Every call resolves, never
// rejects: a draft is a convenience, so a browser without storage just goes without one.
const DB_NAME = "actionDrafts";
const STORE = "drafts";

let dbPromise = null;
const openDb = () => {
    if (!dbPromise) {
        dbPromise = new Promise((resolve) => {
            try {
                const req = indexedDB.open(DB_NAME, 1);
                req.onupgradeneeded = () => req.result.createObjectStore(STORE);
                req.onsuccess = () => resolve(req.result);
                req.onerror = () => resolve(null);
            } catch {
                resolve(null);
            }
        });
    }
    return dbPromise;
};

const run = async (mode, fn) => {
    const db = await openDb();
    if (!db) return undefined;
    return new Promise((resolve) => {
        try {
            const tx = db.transaction(STORE, mode);
            const req = fn(tx.objectStore(STORE));
            tx.oncomplete = () => resolve(req?.result);
            tx.onerror = () => resolve(undefined);
            tx.onabort = () => resolve(undefined);
        } catch {
            resolve(undefined);
        }
    });
};

export const getDraft = (key) => run("readonly", (s) => s.get(key));
export const setDraft = (key, value) => run("readwrite", (s) => s.put(value, key));
export const deleteDraft = (key) => run("readwrite", (s) => s.delete(key));
