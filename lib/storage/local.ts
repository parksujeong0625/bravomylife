// 브라우저 IndexedDB 저장소 (Blob을 그대로 저장)
import type { Production } from '@/lib/types';
import type { ProductionRepository } from './types';

const DB = 'casty-stage';
const STORE = 'productions';

function open(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
    req.onsuccess = () => res(req.result);
    req.onerror = () => rej(req.error);
  });
}

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise<T>((res, rej) => {
    const r = fn(db.transaction(STORE, mode).objectStore(STORE));
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}

// IndexedDB가 막힌 환경(일부 미리보기/시크릿 모드)을 위한 메모리 폴백
const memory = new Map<string, Production>();

export const localRepository: ProductionRepository = {
  id: 'local',
  async save(p) {
    memory.set(p.id, p);
    try {
      await tx('readwrite', (s) => s.put(p));
    } catch {}
    return p;
  },
  async list() {
    let rows: Production[] = [];
    try {
      rows = await tx('readonly', (s) => s.getAll() as IDBRequest<Production[]>);
    } catch {}
    const map = new Map(rows.map((r) => [r.id, r]));
    memory.forEach((v, k) => map.set(k, v));
    return [...map.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },
  async get(id) {
    if (memory.has(id)) return memory.get(id)!;
    try {
      return ((await tx('readonly', (s) => s.get(id))) as Production) ?? null;
    } catch {
      return null;
    }
  },
  async remove(id) {
    memory.delete(id);
    try {
      await tx('readwrite', (s) => s.delete(id));
    } catch {}
  },
  shareUrl() {
    return null;
  },
};
