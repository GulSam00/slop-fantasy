/**
 * 게임 달력 (ADR-0010): 1틱 = 1일, 1달 = 30일, 1년 = 12달 = 360일.
 * 윤년과 월별 일수 차이가 없어서 모든 계산이 정수 나눗셈으로 끝난다.
 *
 * 표시용 문자열은 만들지 않는다. 숫자만 돌려주고 렌더링은 로케일 템플릿이 한다 (ADR-0002).
 */

export const DAYS_PER_MONTH = 30;
export const MONTHS_PER_YEAR = 12;
export const DAYS_PER_YEAR = DAYS_PER_MONTH * MONTHS_PER_YEAR;

export interface CalendarDate {
  /** 1부터 시작 */
  readonly year: number;
  /** 1~12 */
  readonly month: number;
  /** 1~30 */
  readonly day: number;
}

function assertTick(name: string, value: number): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${name} must be a non-negative safe integer (got ${value})`);
  }
}

/** 틱 0은 1년 1월 1일이다. */
export function tickToDate(tick: number): CalendarDate {
  assertTick('tick', tick);
  const year = Math.floor(tick / DAYS_PER_YEAR) + 1;
  const dayOfYear = tick % DAYS_PER_YEAR;
  return {
    year,
    month: Math.floor(dayOfYear / DAYS_PER_MONTH) + 1,
    day: (dayOfYear % DAYS_PER_MONTH) + 1,
  };
}

/** 만 나이. 생일 당일에 한 살 늘어난다. */
export function ageInYears(birthTick: number, nowTick: number): number {
  assertTick('birthTick', birthTick);
  assertTick('nowTick', nowTick);
  if (nowTick < birthTick) {
    throw new RangeError(`nowTick (${nowTick}) is before birthTick (${birthTick})`);
  }
  return Math.floor((nowTick - birthTick) / DAYS_PER_YEAR);
}
