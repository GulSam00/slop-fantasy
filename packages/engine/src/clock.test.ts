import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { computeCatchUp, createWorldClock, type TimeConfig, type WorldClock } from './clock';

const config: TimeConfig = { tickMs: 30_000, maxOfflineMs: 12 * 60 * 60 * 1000 };
const START = 1_700_000_000_000;

function mustCatchUp(clock: WorldClock, now: number) {
  const result = computeCatchUp(clock, now, config);
  if (!result.ok) throw new Error(`unexpected failure: ${JSON.stringify(result.error)}`);
  return result;
}

describe('computeCatchUp', () => {
  it('경과 시간을 틱으로 바꾸고 나머지를 이월한다', () => {
    const result = mustCatchUp(createWorldClock(START), START + 95_000);
    expect(result.ticksToRun).toBe(3);
    expect(result.next.carryMs).toBe(5_000);
    expect(result.next.currentTick).toBe(3);
    expect(result.cappedMs).toBe(0);
  });

  it('30초 미만으로 자주 접속해도 시간을 잃지 않는다 (나머지 이월)', () => {
    let clock = createWorldClock(START);
    let ticks = 0;
    for (let i = 1; i <= 10; i += 1) {
      const result = mustCatchUp(clock, START + i * 20_000);
      ticks += result.ticksToRun;
      clock = result.next;
    }
    // 200초 = 6틱 + 20초
    expect(ticks).toBe(6);
    expect(clock.carryMs).toBe(20_000);
  });

  it('오프라인 상한을 넘긴 시간은 버리고 cappedMs로 알려준다', () => {
    const fourteenHours = 14 * 60 * 60 * 1000;
    const result = mustCatchUp(createWorldClock(START), START + fourteenHours);
    expect(result.ticksToRun).toBe(1_440);
    expect(result.cappedMs).toBe(2 * 60 * 60 * 1000);
  });

  it('상한 안에서는 경과 시간을 어떻게 나눠 동기화해도 총 틱 수가 같다 (속성)', async () => {
    // "자주 접속하는 유저"와 "한 번에 접속하는 유저"가 같은 시간을 받는다는 공정성 성질
    await fc.assert(
      fc.property(fc.array(fc.integer({ min: 0, max: config.maxOfflineMs }), { maxLength: 30 }), (gaps) => {
        let clock = createWorldClock(START);
        let now = START;
        let ticks = 0;
        for (const gap of gaps) {
          now += gap;
          const result = mustCatchUp(clock, now);
          ticks += result.ticksToRun;
          clock = result.next;
        }
        expect(ticks).toBe(Math.floor((now - START) / config.tickMs));
        expect(clock.currentTick).toBe(ticks);
      }),
    );
  });

  it('carryMs는 항상 [0, tickMs) 범위를 유지한다 (속성)', async () => {
    await fc.assert(
      fc.property(fc.array(fc.nat({ max: 10 * config.maxOfflineMs }), { maxLength: 30 }), (gaps) => {
        let clock = createWorldClock(START);
        let now = START;
        for (const gap of gaps) {
          now += gap;
          clock = mustCatchUp(clock, now).next;
          expect(clock.carryMs).toBeGreaterThanOrEqual(0);
          expect(clock.carryMs).toBeLessThan(config.tickMs);
        }
      }),
    );
  });

  it('서버 시각이 과거로 가면 조용히 넘기지 않고 실패를 돌려준다', () => {
    const result = computeCatchUp(createWorldClock(START), START - 1, config);
    expect(result).toEqual({
      ok: false,
      error: { reason: 'clockWentBackwards', serverNowMs: START - 1, lastSyncedServerMs: START },
    });
  });

  it('잘못된 입력은 필드를 지목해 실패를 돌려준다', () => {
    const clock = createWorldClock(START);
    expect(computeCatchUp(clock, Number.NaN, config)).toEqual({
      ok: false,
      error: { reason: 'invalidInput', field: 'serverNowMs' },
    });
    expect(computeCatchUp({ ...clock, carryMs: config.tickMs }, START, config)).toEqual({
      ok: false,
      error: { reason: 'invalidInput', field: 'clock' },
    });
    expect(computeCatchUp(clock, START, { tickMs: 0, maxOfflineMs: 1 })).toEqual({
      ok: false,
      error: { reason: 'invalidInput', field: 'config' },
    });
  });
});
