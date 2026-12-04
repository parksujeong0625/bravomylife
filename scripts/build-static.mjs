// API 라우트를 잠시 치우고 정적 프로토타입(out/)을 만듭니다. (mock 모드 전용)
import { execSync } from 'node:child_process';
import { existsSync, renameSync } from 'node:fs';

const api = 'app/api';
const parked = '.api-parked';
if (existsSync(api)) renameSync(api, parked);
try {
  execSync('next build', { stdio: 'inherit', env: { ...process.env, STATIC_EXPORT: '1' } });
} finally {
  if (existsSync(parked)) renameSync(parked, api);
}
