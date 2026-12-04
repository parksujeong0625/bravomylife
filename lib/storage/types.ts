import type { Production } from '@/lib/types';

/** 작품 저장소 계약 — IndexedDB(기본) / Supabase 구현을 교체 가능 */
export interface ProductionRepository {
  id: 'local' | 'supabase';
  save(p: Production): Promise<Production>;
  list(): Promise<Production[]>;
  get(id: string): Promise<Production | null>;
  remove(id: string): Promise<void>;
  /** 공유용 URL. 원격 저장소가 없으면 null */
  shareUrl(p: Production): string | null;
}
