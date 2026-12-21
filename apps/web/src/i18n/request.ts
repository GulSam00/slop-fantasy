import { hasLocale } from 'next-intl';
import { getRequestConfig } from 'next-intl/server';
import { notFound } from 'next/navigation';
import * as rootParams from 'next/root-params';
import { messageLoaders } from './messages';
import { routing } from './routing';

/**
 * 요청별 i18n 설정.
 *
 * 로케일은 Next.js 16.3+의 `next/root-params`로 `[locale]` 세그먼트에서 읽는다.
 * (next-intl의 `requestLocale` / `setRequestLocale`는 deprecated)
 *
 * 단, Route Handler와 Server Action에서는 root-params가 동작하지 않는다.
 * 그곳에서는 `getTranslations({ locale, namespace })`처럼 로케일을 명시적으로 넘기고,
 * 그 값이 여기의 `locale` 인자로 들어와 root-params 대신 쓰인다.
 */
export default getRequestConfig(async ({ locale: explicitLocale }) => {
  let locale = explicitLocale;
  if (locale === undefined) {
    const segment = await rootParams.locale();
    // URL 세그먼트는 외부 입력이다. 지원하지 않는 값(/unknown.txt 등)은 404로 끝낸다.
    if (!hasLocale(routing.locales, segment)) notFound();
    locale = segment;
  }
  if (!hasLocale(routing.locales, locale)) notFound();

  const messages = (await messageLoaders[locale]()).default;
  return { locale, messages };
});
