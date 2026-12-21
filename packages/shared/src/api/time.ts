import { z } from 'zod';

/**
 * GET /api/time 응답 계약 (ADR-0009, ADR-0010).
 *
 * 클라이언트는 오프라인 경과 시간과 빨리 감기 충전을 기기 시계가 아니라 이 값으로 계산한다.
 * 서버(Route Handler)와 클라이언트가 같은 스키마를 써서, 한쪽만 바뀌는 계약 불일치를 막는다.
 */
export const ServerTimeResponseSchema = z.object({
  serverNowMs: z.number().int().nonnegative(),
});

export type ServerTimeResponse = z.infer<typeof ServerTimeResponseSchema>;

export type ParseServerTimeResult =
  | { ok: true; value: ServerTimeResponse }
  | { ok: false; reason: 'invalidResponse'; issues: readonly string[] };

/** 네트워크 응답은 외부 입력이므로 `unknown`으로 받아 검증한다. */
export function parseServerTimeResponse(input: unknown): ParseServerTimeResult {
  const parsed = ServerTimeResponseSchema.safeParse(input);
  if (parsed.success) return { ok: true, value: parsed.data };
  return {
    ok: false,
    reason: 'invalidResponse',
    issues: parsed.error.issues.map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`),
  };
}
