import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { createRng, restoreRng, weightedPick, type Rng } from './rng';

const take = (rng: Rng, count: number): number[] =>
  Array.from({ length: count }, () => rng.nextUint32());

describe('createRng', () => {
  it('같은 시드는 같은 수열을 만든다 (속성)', async () => {
    await fc.assert(
      fc.property(fc.integer(), (seed) => {
        expect(take(createRng(seed), 32)).toEqual(take(createRng(seed), 32));
      }),
    );
  });

  it('인접한 시드도 서로 다른 수열을 만든다', () => {
    expect(take(createRng(1), 8)).not.toEqual(take(createRng(2), 8));
  });

  it('알려진 시드의 출력이 바뀌지 않는다 (회귀 방지: 바뀌면 기존 세이브의 재현성이 깨진다)', () => {
    expect(take(createRng(42), 4)).toMatchInlineSnapshot(`
      [
        1028872839,
        2516511472,
        400437680,
        853279530,
      ]
    `);
  });

  it('안전 정수가 아닌 시드는 거부한다', () => {
    expect(() => createRng(Number.NaN)).toThrow(RangeError);
    expect(() => createRng(1.5)).toThrow(RangeError);
  });
});

describe('getState / restoreRng', () => {
  it('저장한 상태에서 재개하면 원래 수열을 그대로 이어간다 (속성)', async () => {
    await fc.assert(
      fc.property(fc.integer(), fc.nat({ max: 100 }), (seed, skip) => {
        const original = createRng(seed);
        take(original, skip);
        const restored = restoreRng(original.getState());
        expect(restored.ok).toBe(true);
        if (!restored.ok) return;
        expect(take(restored.rng, 16)).toEqual(take(original, 16));
      }),
    );
  });

  it('손상된 상태는 Result 실패로 돌려준다', () => {
    expect(restoreRng([1, 2, 3])).toEqual({ ok: false, reason: 'invalidState' });
    expect(restoreRng([0, 0, 0, 0])).toEqual({ ok: false, reason: 'invalidState' });
    expect(restoreRng([1, 2, 3, -1])).toEqual({ ok: false, reason: 'invalidState' });
    expect(restoreRng([1, 2, 3, 2 ** 32])).toEqual({ ok: false, reason: 'invalidState' });
  });
});

describe('nextFloat / nextInt', () => {
  it('nextFloat는 [0, 1) 범위다 (속성)', async () => {
    await fc.assert(
      fc.property(fc.integer(), (seed) => {
        const rng = createRng(seed);
        for (let i = 0; i < 100; i += 1) {
          const value = rng.nextFloat();
          expect(value).toBeGreaterThanOrEqual(0);
          expect(value).toBeLessThan(1);
        }
      }),
    );
  });

  it('nextInt는 [min, max) 범위의 정수다 (속성)', async () => {
    await fc.assert(
      fc.property(
        fc.integer(),
        fc.integer({ min: -1000, max: 1000 }),
        fc.integer({ min: 1, max: 1000 }),
        (seed, min, span) => {
          const value = createRng(seed).nextInt(min, min + span);
          expect(Number.isInteger(value)).toBe(true);
          expect(value).toBeGreaterThanOrEqual(min);
          expect(value).toBeLessThan(min + span);
        },
      ),
    );
  });

  it('nextInt는 빈 범위와 정수가 아닌 경계를 거부한다', () => {
    const rng = createRng(1);
    expect(() => rng.nextInt(5, 5)).toThrow(RangeError);
    expect(() => rng.nextInt(5, 1)).toThrow(RangeError);
    expect(() => rng.nextInt(0, 1.5)).toThrow(RangeError);
  });

  it('nextInt는 대략 균등하게 분포한다', () => {
    const rng = createRng(7);
    const counts = [0, 0, 0, 0, 0, 0];
    const draws = 60_000;
    for (let i = 0; i < draws; i += 1) {
      const face = rng.nextInt(0, 6);
      counts[face] = (counts[face] ?? 0) + 1;
    }
    for (const count of counts) {
      // 기댓값 10,000. 표준편차 약 91이므로 ±500은 매우 느슨한 허용치다
      expect(Math.abs(count - draws / 6)).toBeLessThan(500);
    }
  });
});

describe('weightedPick', () => {
  it('가중치가 모두 0이면 null을 고른다', () => {
    const result = weightedPick(createRng(1), [
      { item: 'a', weight: 0 },
      { item: 'b', weight: 0 },
    ]);
    expect(result).toEqual({ ok: true, picked: null });
  });

  it('빈 목록이면 null을 고른다', () => {
    expect(weightedPick(createRng(1), [])).toEqual({ ok: true, picked: null });
  });

  it('가중치 0인 항목은 절대 뽑히지 않는다 (속성)', async () => {
    await fc.assert(
      fc.property(fc.integer(), (seed) => {
        const result = weightedPick(createRng(seed), [
          { item: 'never', weight: 0 },
          { item: 'always', weight: 1 },
          { item: 'never', weight: 0 },
        ]);
        expect(result).toEqual({ ok: true, picked: 'always' });
      }),
    );
  });

  it('음수·NaN·Infinity 가중치는 팩 데이터 버그로 보고 에러를 돌려준다', () => {
    for (const bad of [-1, Number.NaN, Number.POSITIVE_INFINITY]) {
      const result = weightedPick(createRng(1), [
        { item: 'ok', weight: 1 },
        { item: 'bad', weight: bad },
      ]);
      expect(result).toEqual({ ok: false, error: { reason: 'invalidWeight', index: 1 } });
    }
  });

  it('가중치 비율대로 뽑힌다', () => {
    const rng = createRng(99);
    let heavy = 0;
    const draws = 20_000;
    for (let i = 0; i < draws; i += 1) {
      const result = weightedPick(rng, [
        { item: 'light', weight: 1 },
        { item: 'heavy', weight: 3 },
      ]);
      if (result.ok && result.picked === 'heavy') heavy += 1;
    }
    expect(heavy / draws).toBeGreaterThan(0.73);
    expect(heavy / draws).toBeLessThan(0.77);
  });
});
