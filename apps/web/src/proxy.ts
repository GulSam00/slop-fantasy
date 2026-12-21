import createMiddleware from 'next-intl/middleware';
import { routing } from './i18n/routing';

// Next.js 16부터 middleware.ts는 proxy.ts로 이름이 바뀌었다.
// 로케일이 없는 경로(/)를 브라우저 언어에 맞는 로케일 경로(/en, /ko)로 보낸다.
export default createMiddleware(routing);

export const config = {
  // API, Next.js 내부 경로, 확장자가 있는 정적 파일은 로케일 처리에서 제외한다
  matcher: '/((?!api|_next|_vercel|.*\\..*).*)',
};
