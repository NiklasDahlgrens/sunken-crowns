// Minimal stand-ins so modules written for the browser can be imported under Node.

export class MemoryStorage {
  constructor(entries = {}) {
    this.map = new Map(Object.entries(entries));
  }
  getItem(key) {
    return this.map.has(key) ? this.map.get(key) : null;
  }
  setItem(key, value) {
    this.map.set(key, String(value));
  }
  removeItem(key) {
    this.map.delete(key);
  }
  clear() {
    this.map.clear();
  }
}

/** Installs a fresh localStorage and returns it. Call before importing or constructing CampaignState. */
export function installStorage(entries) {
  const storage = new MemoryStorage(entries);
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true, writable: true });
  return storage;
}
