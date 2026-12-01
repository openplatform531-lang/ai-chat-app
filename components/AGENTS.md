# Components

## Module Context

제품 UI와 shadcn 프리미티브가 모이는 곳이다. 프리미티브는 CLI가 `components/ui`에 두고, 채팅 화면용 컴포넌트는 그 바깥 `components/`에 둔다. 스타일 토큰의 원본은 `app/globals.css`와 `components.json`이다.

## Tech Stack & Constraints

- shadcn/ui `base-nova`. 프리미티브 기반은 `@base-ui/react`다. Radix 패키지나 Radix 예제 코드를 넣지 않는다.
- 아이콘은 `lucide-react`만 사용한다.
- Tailwind CSS 4다. `tailwind.config.js`를 만들지 않는다. `components.json`의 `tailwind.config`는 빈 문자열이다.
- 클래스 조합은 `@/lib/utils`의 `cn`만 사용한다. `cn`은 `cn` 패키지를 그대로 다시 내보낸다. `clsx`나 `tailwind-merge`를 직접 의존성으로 추가하지 않는다.
- 색과 반경은 `app/globals.css`의 CSS 변수를 쓴다. `bg-background`, `text-foreground`, `border-border` 같은 시맨틱 유틸을 우선한다.

## Implementation Patterns

- 프리미티브 추가 명령은 루트에서 `pnpm dlx shadcn@latest add <component>`다.
- UI import 경로는 `@/components/ui/<name>`다.
- 채팅 타임라인, 입력창, MCP 결과 카드처럼 제품 전용 컴포넌트는 `components/ui` 밖에 만든다. `components/ui` 안의 생성 파일을 제품 로직으로 고치지 않는다.
- 로그인 전에는 `components/auth` 게이트만 보이고, 로그인 후에만 채팅·MCP·마이페이지 UI를 연다.
- 마이페이지(`components/me`)는 프로필·비밀번호·로그아웃을 담당한다.
- 화면 골격은 위쪽 모델/서버 진입, 가운데 유저·AI 버블과 MCP 결과 카드, 아래 입력창이다. 입력창의 `/`는 프롬프트 힌트일 뿐이며 명령 팔레트가 아니다.
- 로딩, 빈 상태, 에러(재시도 포함)를 각 화면에 둔다. 버튼과 입력은 키보드로 조작할 수 있어야 한다.

## Testing Strategy

컴포넌트 테스트 스크립트는 없다. 변경 후 `pnpm lint`와 `pnpm exec tsc --noEmit`를 실행하고, `pnpm dev`의 `http://localhost:3000`에서 해당 화면을 확인한다.

## Local Golden Rules

- `components.json`의 `style`, `iconLibrary`, `rtl`, aliases를 바꾸지 않는다.
- 공식 문서의 Radix 스니펫을 붙여 넣지 않는다. 이 프로젝트 프리미티브는 Base UI다.
- 스타터 `app/page.tsx`의 `zinc`/`black` 색을 제품 컴포넌트로 복사하지 않는다.
- 다크 모드는 상위 요소의 `.dark` 클래스로만 켠다.
- 시맨틱 토큰으로 부족한 색이 있으면 `app/globals.css`의 기존 `@theme` 블록을 교체하지 말고 토큰을 추가한다.
