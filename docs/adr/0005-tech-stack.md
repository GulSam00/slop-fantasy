# ADR-0005: 기술 스택

- 상태: **Proposed** (아직 확정 아님. 확정 시 Accepted로 바꾸고 날짜 갱신)
- 날짜: 2026-12-20

## 맥락

- 웹 게임, 글로벌 다국어 지원 (ADR-0002)
- 시뮬레이션은 클라이언트에서, 서버는 스냅샷 저장·조회만 (ADR-0003)
- 엔진 코어는 프레임워크와 독립된 순수 TS (ADR-0004)
- 사이드 프로젝트: 운영 부담이 낮아야 한다
- AI 에이전트가 다루기 쉬운, 널리 쓰이는 컨벤션이 유리하다

## 제안

| 영역 | 제안 | 이유 |
|---|---|---|
| 언어 | TypeScript (strict, `noUncheckedIndexedAccess`) | 에이전트가 만든 코드의 오류를 컴파일 단계에서 잡음 |
| 앱 | Next.js (App Router) | UI + 스냅샷 API(Route Handler)를 한 레포에서 처리 |
| 스타일 | Tailwind CSS | 에이전트가 일관되게 다루기 쉬움 |
| 서버 상태 | TanStack Query | 스냅샷 조회 캐싱, 재시도, 오래된 데이터 처리 |
| 게임 상태 | 엔진 코어(순수 TS) + 얇은 React 어댑터 | 엔진은 React를 모름 |
| 시뮬레이션 실행 | Web Worker | 오프라인 빨리 감기 중 메인 스레드 멈춤 방지 |
| i18n | next-intl (ICU MessageFormat) | 복수형·select 지원, 로케일별 포매터 추가 가능 |
| 로컬 저장 | IndexedDB | 이벤트 로그가 localStorage 용량(약 5MB)을 넘을 수 있음 |
| 서버 DB | 미정 (후보: Supabase Postgres, Cloudflare D1) | 스냅샷 저장, 무작위 조회 |
| 검증 | Zod | 서버 경계(스냅샷 업로드·조회)와 저장 데이터 로드 시 런타임 검증 |
| 테스트 | Vitest (엔진, 유닛), Playwright (E2E) | |
| 패키지 매니저 | pnpm | |

### 디렉토리 구조 (제안)

```
src/
  engine/        # 장르 중립 코어. React/DOM import 금지
  packs/<id>/    # 장르 팩: stats, rules, messages
  i18n/          # 로케일 설정, 커스텀 포매터 (한국어 조사 등)
  app/           # Next.js App Router
  features/      # UI 기능 단위 (log-viewer, character-create, ...)
  lib/           # 공용 유틸, API 클라이언트
```

## 열린 점

- Next.js vs Vite SPA: 게임 화면은 대부분 클라이언트 렌더링이다. SSR 이점은 랜딩·SEO 페이지 정도다. API를 별도 서버리스로 뺀다면 Vite가 더 가볍다.
- 서버 DB와 인증(익명 계정 → 소셜 로그인 승격) 방식.
