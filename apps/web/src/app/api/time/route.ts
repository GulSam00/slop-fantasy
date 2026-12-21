import type { ServerTimeResponse } from '@slop/shared';

/**
 * GET /api/time: 서버 시각 (ADR-0009, ADR-0010).
 *
 * 클라이언트는 오프라인 경과 시간과 빨리 감기 충전을 기기 시계가 아니라 이 값으로 계산한다.
 * 이 응답이 CDN이나 브라우저에 캐싱되면 "과거 시각"을 받게 되어 오프라인 보상 계산이 틀어진다.
 * 그래서 동적 렌더링을 강제하고 no-store를 명시한다.
 */
export const dynamic = 'force-dynamic';

export function GET(): Response {
  const body = { serverNowMs: Date.now() } satisfies ServerTimeResponse;
  return Response.json(body, {
    headers: { 'Cache-Control': 'no-store, max-age=0' },
  });
}
