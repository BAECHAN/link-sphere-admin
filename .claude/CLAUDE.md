# link-sphere-admin — Claude Code Guide

> **행동 원칙은 공통 지침에 있다.** 확인하고 말하기·범위·사용자가 정할 것·전달, 개발 절차(계획·완료의 정의·사람 승인),
> 테스트, 안전·권한, 기록은 `~/project/claude-base/CLAUDE.md`가 정본이고 `~/.claude/CLAUDE.md`가 import한다. 이 파일은
> 이 레포의 사실·명령·컨벤션만 담는다. 공통 지침은 원격이 없는 로컬 저장소라 이 기계 밖 세션에는 로드되지 않는다.

Link-Sphere의 관리자 사이트다. 서버와 DB는 `link-sphere_BE_NEW`, AWS 설정은 `link-sphere-infra`, 공용 UI 부품은
`link-sphere_FE_NEW`의 `packages/ui`에 있다. 나눈 이유와 전체 그림은 `docs/plans/2026-12-23-admin-site.md`에 있다.

## Critical Rules

- **Never** 화면에서 역할을 확인한 것을 권한 검사로 여기지 않는다 → 화면의 역할 확인은 안내일 뿐이다. 새 관리자 API는 서버에
  `@PreAuthorize`가 있는지 먼저 본다.
- **Never** 계정 ID, 배포 ID, 버킷 이름, 토큰을 파일에 적지 않는다(공개 레포다) → GitHub Secrets에 둔다.
- **Never** `@baechan/ui` 부품을 이 레포에서 베끼거나 덮어쓰지 않는다 → FE 레포에서 고쳐 npm에 올린 뒤 버전을 올린다.
- **Never** 손으로 적은 응답 타입을 쓰지 않는다 → `src/api/openapi.gen.ts`에서 가져온다. 서버가 바뀌면
  `pnpm codegen:fetch && pnpm codegen`을 돌려 두 파일을 함께 커밋한다.
- **Never** `useMemo`·`useCallback`·`memo`를 습관으로 넣지 않는다 → React Compiler가 켜져 있다. 필요하면 잰 값을 근거로 남긴다.

## 작업 후 검증

CI(`.github/workflows/ci.yml`)와 같은 순서다. 1. `pnpm check` 2. `pnpm test` 3. `pnpm build` 4. `pnpm codegen` 뒤 `git status`에 바뀐 생성 파일이 없는지 본다.

`pnpm build`와 `pnpm dev`는 `src/routes`를 읽어 `src/routeTree.gen.ts`를 다시 만든다. 라우트를 바꿨으면 함께 커밋한다.

## 아키텍처

- `src/routes`: 주소마다 파일 하나(TanStack Router 파일 기반). 데이터 확인과 이동만 하고, 화면은 `features`에서 가져온다.
- `src/features/<기능>`: 그 기능의 화면, 훅, 조회를 한 폴더에 둔다. 다른 기능의 안쪽 파일을 가져다 쓰지 않는다.
- `src/api`: 서버 스펙 사본, 생성 타입, 요청 코드.

## 명령

- 워크트리에 들어가면 `pnpm install`. `.env`는 필요 없다.
- `pnpm dev`: 31120번 포트. `/api`는 `http://localhost:8080`으로 넘긴다. `API_PROXY_TARGET`으로 바꿀 수 있지만, 운영
  주소로 바꾸면 로그인과 다시 분석하기가 **운영에 그대로 반영된다**.
- 커밋 메시지는 `.gitmessage` 형식을 따른다. PR은 squash로 병합한다.
