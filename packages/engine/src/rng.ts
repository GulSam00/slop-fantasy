/**
 * 시드 기반 난수 생성기 (ADR-0004: 같은 시드 + 같은 입력 → 같은 결과).
 *
 * 알고리즘: sfc32 (Small Fast Counter, 32비트 4워드 상태).
 * - 32비트 정수 연산(`| 0`, `>>>`, `Math.imul`)만 써서 모든 JS 엔진에서 결과가 같다.
 *   `Math.exp`, `Math.sin` 등은 명세가 근사를 허용해 엔진마다 결과가 다를 수 있으므로 엔진에서 쓰지 않는다.
 * - 평균 주기가 매우 길어(약 2^127) 수주간의 시뮬레이션에서도 주기가 돌아오지 않는다.
 *   mulberry32는 주기가 2^32라서 하루 수백만 회 추첨하는 이 게임에서는 수년 안에 반복된다.
 *
 * 설계 판단: 순수 함수(`next(state) → [value, state]`) 대신 내부 상태를 가진 객체로 둔다.
 * 규칙 코드에서 매번 상태를 주고받으면 실수가 늘기 때문이다. 대신 결정성을 위해
 * `getState()`로 상태를 꺼내 세계 상태와 함께 저장하고, `restoreRng()`로 이어서 재개한다.
 * 저장 시 RNG 상태를 빠뜨리면 "불러온 뒤 결과가 달라지는" 버그가 생기므로 저장 스키마에 반드시 포함한다.
 */

/** 직렬화 가능한 RNG 상태. 세계 상태와 함께 저장한다. */
export type RngState = readonly [number, number, number, number];

export interface Rng {
  /** [0, 2^32) 범위의 부호 없는 32비트 정수 */
  nextUint32(): number;
  /** [0, 1) 범위의 실수 */
  nextFloat(): number;
  /** [min, maxExclusive) 범위의 정수. 인자가 정수가 아니거나 범위가 비면 RangeError */
  nextInt(min: number, maxExclusive: number): number;
  /** 현재 상태의 복사본 */
  getState(): RngState;
}

const UINT32 = 0x1_0000_0000;

/** splitmix32: 시드 하나를 sfc32의 4워드 초기 상태로 퍼뜨린다. 비슷한 시드끼리도 상태가 크게 달라진다. */
function splitmix32(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x9e3779b9) | 0;
    let z = s;
    z = Math.imul(z ^ (z >>> 16), 0x85ebca6b);
    z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35);
    return (z ^ (z >>> 16)) >>> 0;
  };
}

function isValidState(state: readonly number[]): state is RngState {
  return (
    state.length === 4 &&
    state.every((word) => Number.isInteger(word) && word >= 0 && word < UINT32) &&
    // 상태가 전부 0이면 sfc32의 카운터가 있어 퇴화하지는 않지만, 저장 데이터 손상의 신호로 본다
    state.some((word) => word !== 0)
  );
}

class Sfc32 implements Rng {
  private a: number;
  private b: number;
  private c: number;
  private d: number;

  constructor(state: RngState) {
    [this.a, this.b, this.c, this.d] = state;
  }

  nextUint32(): number {
    const t = (((this.a + this.b) | 0) + this.d) | 0;
    this.d = (this.d + 1) | 0;
    this.a = this.b ^ (this.b >>> 9);
    this.b = (this.c + (this.c << 3)) | 0;
    this.c = (this.c << 21) | (this.c >>> 11);
    this.c = (this.c + t) | 0;
    return t >>> 0;
  }

  nextFloat(): number {
    return this.nextUint32() / UINT32;
  }

  nextInt(min: number, maxExclusive: number): number {
    if (!Number.isSafeInteger(min) || !Number.isSafeInteger(maxExclusive)) {
      throw new RangeError(`nextInt: bounds must be safe integers (got ${min}, ${maxExclusive})`);
    }
    const span = maxExclusive - min;
    if (span <= 0 || span > UINT32) {
      throw new RangeError(`nextInt: invalid range [${min}, ${maxExclusive})`);
    }
    // 모듈로 편향 제거: span의 배수 범위 밖의 값은 버리고 다시 뽑는다 (기각 샘플링).
    // `nextUint32() % span`만 쓰면 작은 값이 미세하게 더 자주 나온다.
    const limit = UINT32 - (UINT32 % span);
    let value = this.nextUint32();
    while (value >= limit) {
      value = this.nextUint32();
    }
    return min + (value % span);
  }

  getState(): RngState {
    return [this.a >>> 0, this.b >>> 0, this.c >>> 0, this.d >>> 0];
  }
}

/** 시드에서 새 RNG를 만든다. 시드는 32비트 정수로 취급한다. */
export function createRng(seed: number): Rng {
  if (!Number.isSafeInteger(seed)) {
    throw new RangeError(`createRng: seed must be a safe integer (got ${seed})`);
  }
  const mix = splitmix32(seed);
  const state: RngState = [mix(), mix(), mix(), mix()];
  const rng = new Sfc32(state);
  // 초기 상태의 상관관계를 없애기 위한 워밍업
  for (let i = 0; i < 12; i += 1) rng.nextUint32();
  return rng;
}

export type RestoreRngResult = { ok: true; rng: Rng } | { ok: false; reason: 'invalidState' };

/**
 * 저장된 상태에서 RNG를 재개한다. 저장 데이터는 외부 입력이므로 예외 대신 Result로 실패를 알린다.
 */
export function restoreRng(state: readonly number[]): RestoreRngResult {
  if (!isValidState(state)) return { ok: false, reason: 'invalidState' };
  return { ok: true, rng: new Sfc32(state) };
}

export interface Weighted<T> {
  readonly item: T;
  readonly weight: number;
}

export interface WeightedPickError {
  reason: 'invalidWeight';
  index: number;
}

/**
 * 가중치 추첨 (ADR-0007: 선택지 affinity, 규칙 weight).
 *
 * - 가중치가 모두 0이면 `null`: "고를 것이 없음"은 정상적인 상황이다 (예: 조건에 맞는 선택지 없음).
 * - 가중치가 음수·NaN·Infinity면 에러: 팩 데이터의 버그이므로 조용히 넘기지 않는다.
 * - 입력 순서가 결과에 영향을 주므로, 호출자는 항상 안정적인 순서(ID 순)로 넘겨야 한다 (ADR-0004).
 */
export function weightedPick<T>(
  rng: Rng,
  entries: readonly Weighted<T>[],
): { ok: true; picked: T | null } | { ok: false; error: WeightedPickError } {
  let total = 0;
  for (const [index, entry] of entries.entries()) {
    if (!Number.isFinite(entry.weight) || entry.weight < 0) {
      return { ok: false, error: { reason: 'invalidWeight', index } };
    }
    total += entry.weight;
  }
  if (total === 0) return { ok: true, picked: null };

  let roll = rng.nextFloat() * total;
  for (const entry of entries) {
    if (entry.weight === 0) continue;
    roll -= entry.weight;
    if (roll < 0) return { ok: true, picked: entry.item };
  }
  // 부동소수점 누적 오차로 roll이 정확히 0에 남는 경우: 마지막 양수 가중치 항목을 고른다
  for (let i = entries.length - 1; i >= 0; i -= 1) {
    const entry = entries[i];
    if (entry !== undefined && entry.weight > 0) return { ok: true, picked: entry.item };
  }
  return { ok: true, picked: null };
}
