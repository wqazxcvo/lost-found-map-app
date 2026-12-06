// config.js 에 Supabase 값이 있으면 서버 모드, 없으면 체험 모드를 써요.

import { SUPABASE_URL, SUPABASE_ANON_KEY } from '../config';
import { createLocalStore } from './local';
import { createSupabaseStore } from './supabase';

export const store = SUPABASE_URL && SUPABASE_ANON_KEY ? createSupabaseStore() : createLocalStore();
export { isDone, isVisible, today, DAY } from './common';
