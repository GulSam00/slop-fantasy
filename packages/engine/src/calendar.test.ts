import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { ageInYears, DAYS_PER_YEAR, tickToDate } from './calendar';

describe('tickToDate', () => {
  it('틱 0은 1년 1월 1일이다', () => {
    expect(tickToDate(0)).toEqual({ year: 1, month: 1, day: 1 });
  });

  it('월말과 연말 경계를 넘긴다', () => {
    expect(tickToDate(29)).toEqual({ year: 1, month: 1, day: 30 });
    expect(tickToDate(30)).toEqual({ year: 1, month: 2, day: 1 });
    expect(tickToDate(359)).toEqual({ year: 1, month: 12, day: 30 });
    expect(tickToDate(360)).toEqual({ year: 2, month: 1, day: 1 });
  });

  it('날짜에서 틱으로 되돌리면 원래 틱이다 (속성)', async () => {
    await fc.assert(
      fc.property(fc.nat({ max: 1_000_000 }), (tick) => {
        const { year, month, day } = tickToDate(tick);
        expect((year - 1) * DAYS_PER_YEAR + (month - 1) * 30 + (day - 1)).toBe(tick);
      }),
    );
  });

  it('음수나 정수가 아닌 틱은 거부한다', () => {
    expect(() => tickToDate(-1)).toThrow(RangeError);
    expect(() => tickToDate(1.5)).toThrow(RangeError);
  });
});

describe('ageInYears', () => {
  it('생일 당일에 한 살 늘어난다', () => {
    expect(ageInYears(100, 100 + DAYS_PER_YEAR - 1)).toBe(0);
    expect(ageInYears(100, 100 + DAYS_PER_YEAR)).toBe(1);
  });

  it('태어나기 전 시점은 거부한다', () => {
    expect(() => ageInYears(10, 9)).toThrow(RangeError);
  });
});
