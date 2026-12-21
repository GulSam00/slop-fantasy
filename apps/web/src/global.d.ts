import type { Messages } from './i18n/messages';
import type { routing } from './i18n/routing';

// next-intl에 메시지 구조와 로케일을 알려준다.
// 이렇게 하면 t('Home.titel') 같은 오타나 없는 키가 컴파일 오류가 된다.
declare module 'next-intl' {
  interface AppConfig {
    Locale: (typeof routing.locales)[number];
    Messages: Messages;
  }
}
