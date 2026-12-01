# AGENTS.md

## Operational Commands

패키지 매니저는 `pnpm`만 사용한다. `package.json`의 `packageManager`를 따른다. npm, yarn, bun으로 설치하거나 lockfile을 추가하지 않는다.

- 설치: `pnpm install`
- 개발 서버: `pnpm dev` (`http://localhost:3000`)
- 린트: `pnpm lint`
- 타입 체크: `pnpm exec tsc --noEmit`
- 프로덕션 빌드: `pnpm build`
- 프로덕션 실행: `pnpm start`
- UI 프리미티브 추가: `pnpm dlx shadcn@latest add <component>` (저장소 루트에서 실행)

`pnpm typecheck`, `pnpm format`, `pnpm test` 스크립트는 없다. 테스트 러너를 추가하지 않은 상태에서 해당 명령을 실행하지 않는다.

이 저장소의 `pnpm-workspace.yaml`은 빌드 의존성 무시 설정만 있다. 모노레포가 아니다. shadcn에 `--monorepo`를 붙이지 않는다.

## Golden Rules

### Immutable

- LLM(Gemini)과 MCP 호출은 서버에서만 한다. 클라이언트 컴포넌트, 브라우저 `fetch`, 서버 액션이 아닌 클라이언트 코드에서 직접 호출하지 않는다.
- 비밀값은 `.env.local`에만 둔다. 서버 전용 키는 `GEMINI_API_KEY`, `GEMINI_MODEL`이다. 모델 키가 `LLM_MODEL`로만 있으면 그 값을 사용한다. 선택적으로 `GEMINI_MODEL_FALLBACKS`(콤마 구분)로 한도/장애 시 대체 모델 순서를 지정한다. 클라이언트용으로 `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`만 `NEXT_PUBLIC_`으로 둔다. 커밋하지 않고, 코드나 로그에 하드코딩하지 않는다. Supabase `service_role` 키는 쓰지 않는다.
- 앱 데이터 저장소는 Supabase Postgres(+ RLS)다. Prisma, Drizzle, 기타 ORM은 추가하지 않는다. 스키마 변경은 Supabase MCP/SQL로 하며, 임의 시드·마이그레이션 러너를 추가하지 않는다.
- `next.config.ts`의 `cacheComponents`, `partialPrefetching`, Turbopack CSS 로더(`@tailwindcss/turbopack`)를 제거하지 않는다. 동적 데이터가 필요하면 플래그를 끄지 말고 Next.js 16 Cache Components 방식으로 처리한다.
- shadcn 설정(`components.json`의 `style: base-nova`, Base UI, `lucide`, CSS 변수)을 다른 베이스나 Radix로 바꾸지 않는다.
- 소스 파일은 500줄을 넘기지 않는다. 넘기면 단일 책임으로 분리한다.

### Do

- 서버 로직은 App Router Route Handler에 둔다. 채팅 스트리밍을 구현할 경로는 `app/api/chat/stream`이며, 응답은 SSE로 보낸다.
- 스트리밍 요청은 `AbortController`로 취소할 수 있게 한다.
- 401, 403, 429, 5xx는 하나의 에러 형태와 사용자용 메시지로 변환한다. 재시도 동작을 함께 제공한다.
- 채팅은 이메일+비밀번호 로그인 후에만 사용한다. `chat_rooms` + `chat_messages`로 분리 저장한다(세션 최대 20개, `lib/chat/session-storage.ts`의 `MAX_SESSIONS`). 도구 결과 이미지는 Supabase Storage `chat-images` 버킷에 올리고 DB에는 URL만 둔다. MCP 서버 메타(비밀값 제외)·연결 복구 ID·도구 on/off와 `profiles`도 Supabase에 두며, 확인된 이메일 사용자 + RLS로 본인 행만 접근한다(익명 세션 거부). 넘치면 오래된 방부터 지운다. MCP env/headers 비밀값은 `sessionStorage`에만 두어 같은 탭 새로고침 재연결에 쓰고, Supabase·`localStorage`·커밋·로그에는 넣지 않는다. 공용 PC에서 민감정보를 저장하지 말라는 경고를 보여 준다.
- 상태는 컴포넌트 state와 작은 훅으로 충분할 때 전역 스토어를 추가하지 않는다.
- 다른 모델은 Gemini 호출부를 어댑터로 감싼 뒤에만 추가한다.

### Don't

- 인증은 이메일+비밀번호만 사용한다(이메일 확인은 개발 편의를 위해 끌 수 있다). Anonymous·OAuth·매직링크 UI를 추가하지 않는다. 추가 모델 공급자도 요청된 MVP 밖으로 확장하지 않는다.
- 제품 테마를 `prefers-color-scheme`로 구현하지 않는다. 다크 모드는 `app/globals.css`의 `.dark` 클래스다.
- `app/layout.tsx`의 Geist CSS 변수와 `app/globals.css`의 `--font-sans` / `--font-mono` 매핑 중 한쪽만 바꾸지 않는다.
- 존재하지 않는 스크립트를 가정하지 않는다. 채팅 화면은 `app/page.tsx`와 `components/chat`에 있고, 마이페이지는 `app/me`와 `components/me`에 있으며, 스트리밍 경로는 `app/api/chat/stream`이다.

## Project Context

브라우저에서 Gemini와 대화하고 MCP 서버를 연결하는 호스트 클라이언트다. MVP는 서버 프록시 스트리밍과 Supabase(이메일+비밀번호 인증 + RLS) 세션 저장을 포함한다.

Tech stack: Next.js 16 App Router, React 19, TypeScript, Tailwind CSS 4, shadcn/ui (`base-nova`, Base UI), Lucide, pnpm, Gemini API(서버 전용), Supabase(클라이언트 데이터 + 이메일/비밀번호 auth).

배포 대상은 Vercel이다. Route Handler SSE가 동작해야 한다.

UI 작업의 구현 규칙은 [components/AGENTS.md](./components/AGENTS.md)를 따른다.

## Standards & References

- TypeScript `strict`를 유지한다. 경로 별칭은 `@/*` → 프로젝트 루트다. `src/` 디렉터리는 사용하지 않는다.
- 설치와 스크립트 설명은 `README.md`를 반복하지 않는다. 에이전트 동작 규칙은 이 파일과 하위 `AGENTS.md`만 갱신한다.
- 커밋은 사용자가 명시적으로 요청할 때만 한다. 메시지는 `type: 이유` 한 줄이다. `type`은 `feat`, `fix`, `refactor`, `chore` 중 하나다.
- Maintenance: 이 규칙과 코드가 어긋나면 구현을 이어가기 전에 규칙 업데이트를 제안한다.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
