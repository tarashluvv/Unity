// Offline mode with IndexedDB caching and sync queue

const DB_NAME = 'UnityOfflineDB';
const DB_VERSION = 1;
const CACHE_STORE = 'cache';
const QUEUE_STORE = 'syncQueue';

interface CacheEntry {
  key: string;
  data: any;
  timestamp: number;
  expiresIn?: number; // milliseconds
}

interface QueueEntry {
  id: string;
  url: string;
  method: string;
  body?: any;
  headers?: Record<string, string>;
  timestamp: number;
  retries: number;
}

class OfflineSync {
  private db: IDBDatabase | null = null;

  async init() {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      console.warn('IndexedDB not available');
      return;
    }

    return new Promise<void>((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        this.db = request.result;
        resolve();
      };

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;

        if (!db.objectStoreNames.contains(CACHE_STORE)) {
          db.createObjectStore(CACHE_STORE, { keyPath: 'key' });
        }

        if (!db.objectStoreNames.contains(QUEUE_STORE)) {
          db.createObjectStore(QUEUE_STORE, { keyPath: 'id' });
        }
      };
    });
  }

  async setCache(key: string, data: any, expiresIn?: number) {
    if (!this.db) await this.init();
    if (!this.db) return;

    const entry: CacheEntry = {
      key,
      data,
      timestamp: Date.now(),
      expiresIn,
    };

    const transaction = this.db.transaction([CACHE_STORE], 'readwrite');
    const store = transaction.objectStore(CACHE_STORE);
    store.put(entry);
  }

  async getCache(key: string): Promise<any | null> {
    if (!this.db) await this.init();
    if (!this.db) return null;

    return new Promise((resolve) => {
      const transaction = this.db!.transaction([CACHE_STORE], 'readonly');
      const store = transaction.objectStore(CACHE_STORE);
      const request = store.get(key);

      request.onsuccess = () => {
        const entry = request.result as CacheEntry | undefined;
        if (!entry) {
          resolve(null);
          return;
        }

        // Check if expired
        if (entry.expiresIn && Date.now() - entry.timestamp > entry.expiresIn) {
          this.deleteCache(key);
          resolve(null);
          return;
        }

        resolve(entry.data);
      };

      request.onerror = () => resolve(null);
    });
  }

  async deleteCache(key: string) {
    if (!this.db) await this.init();
    if (!this.db) return;

    const transaction = this.db.transaction([CACHE_STORE], 'readwrite');
    const store = transaction.objectStore(CACHE_STORE);
    store.delete(key);
  }

  async addToQueue(url: string, method: string, body?: any, headers?: Record<string, string>) {
    if (!this.db) await this.init();
    if (!this.db) return;

    const entry: QueueEntry = {
      id: `${Date.now()}-${Math.random()}`,
      url,
      method,
      body,
      headers,
      timestamp: Date.now(),
      retries: 0,
    };

    const transaction = this.db.transaction([QUEUE_STORE], 'readwrite');
    const store = transaction.objectStore(QUEUE_STORE);
    store.add(entry);
  }

  async getQueue(): Promise<QueueEntry[]> {
    if (!this.db) await this.init();
    if (!this.db) return [];

    return new Promise((resolve) => {
      const transaction = this.db!.transaction([QUEUE_STORE], 'readonly');
      const store = transaction.objectStore(QUEUE_STORE);
      const request = store.getAll();

      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => resolve([]);
    });
  }

  async removeFromQueue(id: string) {
    if (!this.db) await this.init();
    if (!this.db) return;

    const transaction = this.db.transaction([QUEUE_STORE], 'readwrite');
    const store = transaction.objectStore(QUEUE_STORE);
    store.delete(id);
  }

  async syncQueue() {
    const queue = await this.getQueue();

    for (const entry of queue) {
      try {
        const response = await fetch(entry.url, {
          method: entry.method,
          headers: entry.headers,
          body: entry.body ? JSON.stringify(entry.body) : undefined,
        });

        if (response.ok) {
          await this.removeFromQueue(entry.id);
        } else if (entry.retries >= 3) {
          // Max retries reached, remove from queue
          await this.removeFromQueue(entry.id);
        }
      } catch (error) {
        console.error('Sync error:', error);
      }
    }
  }

  isOnline(): boolean {
    return typeof navigator !== 'undefined' && navigator.onLine;
  }
}

export const offlineSync = new OfflineSync();

// Auto-sync when coming back online
if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    offlineSync.syncQueue();
  });
}
