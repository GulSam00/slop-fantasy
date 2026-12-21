import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // 워크스페이스 패키지는 빌드 산출물 없이 TS 소스를 그대로 export한다 (ADR-0005).
  // Next.js가 이 패키지들을 직접 트랜스파일하도록 지정한다.
  transpilePackages: ['@slop/engine', '@slop/shared', '@slop/pack-fantasy'],
};

export default withNextIntl(nextConfig);
