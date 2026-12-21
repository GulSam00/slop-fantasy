# CLAUDE.md

AI 에이전트가 이 레포에서 작업할 때 따르는 규칙. 사람 기여자도 동일하게 따른다.

## 프로젝트 현황

- **단계: 모노레포 초기화 완료.** 엔진에는 시드 RNG, 시간 변환, 달력만 있다. 판타지 팩은 비어 있다.
- 무엇을 만드는지: [docs/GDD.md](docs/GDD.md)
- 왜 이렇게 만드는지: [docs/adr/](docs/adr/)
- 작업 전에 GDD의 "열린 질문"을 확인한다. 열린 질문에 해당하는 결정을 에이전트가 임의로 내리지 않는다. 사용자에게 묻거나 `Proposed` ADR로 제안한다.

## 핵심 원칙 (ADR 요약)

1. **이벤트 로그는 구조화된 데이터**다 (ADR-0002). 사용자에게 보이는 문장을 상태나 로그에 저장하지 않는다. `{ type, actors, params }`를 저장하고 표시할 때 렌더링한다.
2. **유저 간 상호작용은 비동기 고스트**다 (ADR-0003). 서버는 스냅샷 저장·조회만 한다. 서버 측 시뮬레이션을 추가하지 않는다.
3. **엔진 코어는 장르 중립 순수 TS**다 (ADR-0004).
   - `packages/engine/`에서 React, DOM, 네트워크 API를 import하지 않는다.
   - `Math.random()`, `Date.now()`, `new Date()`를 엔진에서 직접 쓰지 않는다. RNG와 시간은 주입받는다.
   - 엔티티 순회는 ID 순서로 한다 (결정성 보장).
4. **장르 팩은 하나씩**. 두 번째 팩이 생기기 전에는 미리 일반화하지 않는다.
5. **유저 입력은 방침뿐**이다 (ADR-0007). 실시간 선택지나 응답 대기를 추가하지 않는다. 방침 변경은 소급 적용하지 않는다.
6. **틱 해상도는 하나**다 (ADR-0010). 오프라인이나 빨리 감기 전용의 굵은 틱을 만들지 않는다.

## 저장소 구조 (ADR-0005)

```
apps/web/              # Next.js (App Router): UI, API Route Handlers
packages/engine/       # 장르 중립 코어. React·DOM·네트워크 의존성 추가 금지
packages/pack-fantasy/ # 판타지 팩
packages/shared/       # 스냅샷·API 계약의 Zod 스키마와 타입
```

- 의존 방향: `apps/web` → `pack-fantasy` → `engine`, `apps/web` → `shared`. 역방향 의존 금지.
- 게임 화면은 클라이언트 컴포넌트다. 시뮬레이션은 Web Worker(Comlink)에서 돌고, UI는 Zustand로 Worker가 보낸 화면 상태만 보관한다.
- **스냅샷 쓰기는 반드시 Route Handler를 거친다.** 브라우저에서 Supabase로 직접 쓰지 않는다. 서버에서 `shared`의 Zod 스키마와 팩 규칙으로 검증한 뒤 저장한다.
- 무작위 스냅샷 조회에 `ORDER BY random()`을 쓰지 않는다. 무작위 풀 테이블을 쓴다.

## 코드 규칙

- TypeScript strict. `any` 금지. 외부 입력은 `unknown`으로 받고 Zod로 좁힌다.
- 에러는 삼키지 않는다. "나중에 처리" 주석 금지. 경계(API, 저장소 로드, Worker 메시지)에서는 타입이 있는 Result/에러 객체로 실패를 표현한다.
- 사용자에게 보이는 모든 문자열은 i18n 메시지 키를 쓴다. 하드코딩된 UI 문자열 금지.
- 새 이벤트 타입을 추가하면 **지원하는 모든 로케일**(현재 ko, en)에 메시지를 함께 추가한다.
- 저장 데이터(IndexedDB, 서버 스냅샷)에는 `schemaVersion`을 넣는다. 스키마를 바꾸면 마이그레이션을 함께 작성한다.

## 테스트 규칙

- 엔진과 장르 팩 규칙에는 테스트가 필수다. 시드를 고정한 결정성 테스트를 포함한다.
- 엔진의 일반 성질(결정성, 불변식)은 fast-check 속성 기반 테스트로 검증한다.
- 유산 트리 등 팩 데이터는 검증 함수(에러 목록 반환)를 테스트에서 실행한다.
- 버그를 고칠 때는 재현 테스트(가능하면 재현 시드)를 먼저 쓴다.
- 테스트를 끄거나 skip해서 통과시키지 않는다.

## 문서 규칙

- 되돌리기 어려운 결정은 ADR로 남긴다 (ADR-0001). Accepted ADR은 수정하지 않고 새 ADR로 대체한다.
- GDD의 열린 질문이 결정되면 ADR을 쓰고 GDD를 갱신한다.

## 에셋 규칙

- AI 생성 에셋은 독립된 정지 이미지 위주로 한다 (카드, 초상화, 아이콘). 프레임 애니메이션은 피한다.
- 실존 IP(게임, 스포츠 리그·구단·선수, 브랜드)를 연상시키는 이름이나 이미지를 만들지 않는다.

## 명령어

루트에서 실행한다. 작업을 마치기 전에 `pnpm check`가 통과해야 한다.

| 명령 | 내용 |
|---|---|
| `pnpm install` | 의존성 설치 |
| `pnpm dev` | 웹 앱 개발 서버 (`apps/web`) |
| `pnpm check` | typecheck + lint + test 전부 |
| `pnpm typecheck` | 모든 패키지 타입 검사 (`apps/web`은 `next typegen` 먼저 실행) |
| `pnpm lint` | ESLint (타입 정보 규칙, 엔진 결정성 규칙, 의존 방향 규칙) |
| `pnpm test` | Vitest (단위, 속성 기반, 로케일 메시지 누락 검사) |
| `pnpm vitest run <경로>` | 특정 테스트 파일만 실행 |
| `pnpm build` | 웹 앱 프로덕션 빌드 |

## 의존성 주의사항

- **TypeScript는 6.0.x로 고정한다.** `typescript@latest`(7.x)는 typescript-eslint와 eslint-config-next의 지원 범위(`<6.1.0`) 밖이라 타입 정보 린트가 동작하지 않는다. 두 패키지가 7을 지원하기 전에는 올리지 않는다.
- 여러 패키지가 함께 쓰는 의존성(zod, react 등)은 `pnpm-workspace.yaml`의 `catalog`에서 버전을 관리하고, package.json에는 `"catalog:"`로 적는다.
- 린트·테스트 도구는 루트 devDependencies에 둔다. 루트 설정 파일이 import하는 패키지는 루트에 있어야 한다.
- 실제로 쓰는 코드가 생길 때 의존성을 추가한다. ADR-0005에 있지만 아직 설치하지 않은 것: Zustand, Comlink, TanStack Query, idb, Supabase, Playwright.
- fast-check 5의 `fc.assert`는 항상 Promise를 반환한다. **반드시 `await`한다.** 빠뜨리면 실패가 엉뚱한 곳에 보고된다 (린트의 `no-floating-promises`가 잡는다).
- next-intl의 `setRequestLocale` / `requestLocale`는 deprecated다. 로케일은 `i18n/request.ts`에서 `next/root-params`로 읽는다. `app/layout.tsx`를 만들지 않는다 (만들면 `[locale]` 레이아웃이 루트가 아니게 되어 root-params가 동작하지 않는다).
