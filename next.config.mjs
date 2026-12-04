/** @type {import('next').NextConfig} */
const isStatic = process.env.STATIC_EXPORT === '1';

const nextConfig = {
  reactStrictMode: true,
  // STATIC_EXPORT=1 → API 라우트 없이 순수 정적 프로토타입으로 내보냅니다 (scripts/build-static.mjs).
  ...(isStatic
    ? { output: 'export', assetPrefix: '.', images: { unoptimized: true }, generateBuildId: async () => 'casty-stage' }
    : {}),
};

export default nextConfig;
