// "내 작품"은 이 기기(IndexedDB)에 저장. 다른 사람과 공유되는 작품은 갤러리(lib/shows.ts, Supabase)에 올라감.
import { localRepository } from './local';
import type { ProductionRepository } from './types';

export const repository: ProductionRepository = localRepository;
export type { ProductionRepository };
