import { tickToDate } from '@slop/engine';
import { getTranslations } from 'next-intl/server';

export default async function HomePage() {
  const t = await getTranslations('Home');

  // 엔진은 숫자만 돌려주고, 문장은 로케일 템플릿이 만든다 (ADR-0002).
  // 워크스페이스 패키지 연결 확인용 예시: 세계의 첫날.
  const firstDay = tickToDate(0);

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-4 px-6 py-24">
      <h1 className="text-4xl font-bold tracking-tight">{t('title')}</h1>
      <p className="text-lg text-stone-300">{t('tagline')}</p>
      <p className="text-sm text-stone-500">
        {t('worldDate', { year: firstDay.year, month: firstDay.month, day: firstDay.day })}
      </p>
    </main>
  );
}
