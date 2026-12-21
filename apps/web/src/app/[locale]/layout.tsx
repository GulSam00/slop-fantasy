import type { Metadata } from 'next';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { routing } from '@/i18n/routing';
import '../globals.css';

/**
 * 루트 레이아웃. app/layout.tsx를 따로 두지 않는다:
 * 두면 그쪽이 루트가 되어 next/root-params로 [locale]을 읽을 수 없다.
 */

/** 로케일별 페이지를 빌드 시점에 정적으로 생성한다 (글로벌 랜딩 SEO, ADR-0005). */
export function generateStaticParams(): { locale: string }[] {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Meta');
  return { title: t('title'), description: t('description') };
}

export default async function LocaleLayout({ children }: { children: ReactNode }) {
  // 로케일 검증(지원하지 않으면 404)은 i18n/request.ts에서 한다
  const locale = await getLocale();

  return (
    <html lang={locale}>
      <body className="min-h-dvh bg-stone-950 text-stone-100 antialiased">
        <NextIntlClientProvider>{children}</NextIntlClientProvider>
      </body>
    </html>
  );
}
