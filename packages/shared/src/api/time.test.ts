import { describe, expect, it } from 'vitest';
import { parseServerTimeResponse } from './time';

describe('parseServerTimeResponse', () => {
  it('올바른 응답을 통과시킨다', () => {
    expect(parseServerTimeResponse({ serverNowMs: 1_700_000_000_000 })).toEqual({
      ok: true,
      value: { serverNowMs: 1_700_000_000_000 },
    });
  });

  it.each([
    ['null', null],
    ['필드 누락', {}],
    ['문자열', { serverNowMs: '1700000000000' }],
    ['음수', { serverNowMs: -1 }],
    ['소수', { serverNowMs: 1.5 }],
  ])('잘못된 응답(%s)은 실패와 이유를 돌려준다', (_label, input) => {
    const result = parseServerTimeResponse(input);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.issues.length).toBeGreaterThan(0);
  });
});
