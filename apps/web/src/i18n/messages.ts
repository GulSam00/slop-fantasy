import type en from '../../messages/en.json';
import type { Locale } from './routing';

/** 영어 메시지 파일의 구조를 기준 타입으로 삼는다. 다른 로케일도 이 구조를 따라야 한다. */
export type Messages = typeof en;

/**
 * 로케일별 메시지 로더.
 *
 * 템플릿 문자열 동적 import(`import(\`../messages/${locale}.json\`)`)는 결과가 any가 되고,
 * 존재하지 않는 로케일도 런타임까지 모른다. 명시적인 맵을 쓰면 로케일 누락이 컴파일 오류가 된다.
 */
export const messageLoaders: Record<Locale, () => Promise<{ default: Messages }>> = {
  en: () => import('../../messages/en.json'),
  ko: () => import('../../messages/ko.json'),
};
