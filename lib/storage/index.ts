import { localRepository } from './local';
import { supabaseRepository } from './supabase';
import type { ProductionRepository } from './types';

const hasSupabase = !!(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

export const repository: ProductionRepository = hasSupabase ? supabaseRepository : localRepository;
export type { ProductionRepository };
