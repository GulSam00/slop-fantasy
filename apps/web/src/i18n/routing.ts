import { defineRouting } from 'next-intl/routing';

/** 지원 로케일 (ADR-0002). 로케일을 추가하면 messages/<locale>.json도 함께 추가한다. */
export const routing = defineRouting({
  locales: ['en', 'ko'],
  // 글로벌 서비스이므로 기본값은 영어. 브라우저 언어 감지로 ko 유저는 /ko로 안내된다.
  defaultLocale: 'en',
});

export type Locale = (typeof routing.locales)[number];
