/**
 * 현실 시간 → 틱 변환 (ADR-0010).
 *
 * 엔진은 현재 시각을 직접 읽지 않는다 (ADR-0004). 서버 시각은 호출자가 주입한다 (ADR-0009).
 * 이 모듈은 "몇 틱을 돌려야 하는가"만 계산하고, 실제 시뮬레이션 실행은 하지 않는다.
 */

export interface TimeConfig {
  /** 1틱이 현실 몇 밀리초인가 */
  readonly tickMs: number;
  /** 오프라인 보상으로 인정하는 최대 경과 시간 */
  readonly maxOfflineMs: number;
}

/** ADR-0010의 초기값: 1틱 = 게임 1일 = 현실 30초, 오프라인 최대 12시간 */
export const DEFAULT_TIME_CONFIG: TimeConfig = {
  tickMs: 30_000,
  maxOfflineMs: 12 * 60 * 60 * 1000,
};

export interface WorldClock {
  readonly schemaVersion: 1;
  /** 세계가 시뮬레이션된 마지막 틱 */
  readonly currentTick: number;
  /** 마지막으로 시뮬레이션을 맞춘 서버 시각 (epoch ms) */
  readonly lastSyncedServerMs: number;
  /** 틱으로 바뀌지 못한 나머지. 0 ≤ carryMs < tickMs */
  readonly carryMs: number;
}

export type CatchUpError =
  | { reason: 'clockWentBackwards'; serverNowMs: number; lastSyncedServerMs: number }
  | { reason: 'invalidInput'; field: 'serverNowMs' | 'clock' | 'config' };

export type CatchUpResult =
  | {
      ok: true;
      ticksToRun: number;
      next: WorldClock;
      /** 상한 때문에 인정되지 않은 시간. 복귀 요약에 표시한다 (말없이 자르지 않는다) */
      cappedMs: number;
    }
  | { ok: false; error: CatchUpError };

export function createWorldClock(serverNowMs: number): WorldClock {
  return { schemaVersion: 1, currentTick: 0, lastSyncedServerMs: serverNowMs, carryMs: 0 };
}

const isNonNegativeInteger = (value: number): boolean => Number.isSafeInteger(value) && value >= 0;

function isValidConfig(config: TimeConfig): boolean {
  return (
    isNonNegativeInteger(config.tickMs) &&
    config.tickMs > 0 &&
    isNonNegativeInteger(config.maxOfflineMs)
  );
}

function isValidClock(clock: WorldClock, config: TimeConfig): boolean {
  return (
    isNonNegativeInteger(clock.currentTick) &&
    isNonNegativeInteger(clock.lastSyncedServerMs) &&
    isNonNegativeInteger(clock.carryMs) &&
    clock.carryMs < config.tickMs
  );
}

/**
 * 서버 시각을 받아 돌려야 할 틱 수와 다음 시계 상태를 계산한다. 순수 함수.
 *
 * 경계 조건:
 * - 나머지(carryMs)는 이월한다. 버리면 짧게 자주 접속하는 유저가 손해를 보고, 반올림하면 이득을 본다.
 * - 시계 역행은 0으로 덮지 않고 실패로 돌려준다. 저장 데이터 조작이나 서버 이상을 놓치지 않기 위해서다.
 * - 상한을 넘긴 시간은 `cappedMs`로 알려준다.
 */
export function computeCatchUp(
  clock: WorldClock,
  serverNowMs: number,
  config: TimeConfig = DEFAULT_TIME_CONFIG,
): CatchUpResult {
  if (!isValidConfig(config)) return { ok: false, error: { reason: 'invalidInput', field: 'config' } };
  if (!isNonNegativeInteger(serverNowMs)) {
    return { ok: false, error: { reason: 'invalidInput', field: 'serverNowMs' } };
  }
  if (!isValidClock(clock, config)) return { ok: false, error: { reason: 'invalidInput', field: 'clock' } };

  const elapsed = serverNowMs - clock.lastSyncedServerMs;
  if (elapsed < 0) {
    return {
      ok: false,
      error: { reason: 'clockWentBackwards', serverNowMs, lastSyncedServerMs: clock.lastSyncedServerMs },
    };
  }

  const credited = Math.min(elapsed, config.maxOfflineMs);
  const total = clock.carryMs + credited;
  const ticksToRun = Math.floor(total / config.tickMs);

  return {
    ok: true,
    ticksToRun,
    cappedMs: elapsed - credited,
    next: {
      schemaVersion: 1,
      currentTick: clock.currentTick + ticksToRun,
      lastSyncedServerMs: serverNowMs,
      carryMs: total % config.tickMs,
    },
  };
}
