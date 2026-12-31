# link-sphere-admin — Claude Code Guide

> **행동 원칙은 공통 지침에 있다.** 확인하고 말하기·범위·사용자가 정할 것·전달, 개발 절차(계획·완료의 정의·사람 승인),
> 테스트, 안전·권한, 기록은 `~/project/claude-base/CLAUDE.md`가 정본이고 `~/.claude/CLAUDE.md`가 import한다. 이 파일은
> 이 레포의 사실·명령·컨벤션만 담는다. 공통 지침은 원격이 없는 로컬 저장소라 이 기계 밖 세션에는 로드되지 않는다.

Link-Sphere의 관리자 사이트다. 서버와 DB는 `link-sphere_BE_NEW`, AWS 설정은 `link-sphere-infra`, 공용 UI 부품은
`link-sphere_FE_NEW`의 `packages/ui`에 있다. 나눈 이유와 전체 그림은 `docs/plans/2026-12-23-admin-site.md`에 있다.

## Critical Rules

- **Never** 화면에서 역할을 확인해 막지 않는다 → 관리자인지는 서버가 로그인할 때와 요청마다 확인한다. 새 관리자 API는 서버에
  `@PreAuthorize`가 있는지 먼저 본다.
- **Never** 관리자가 아닌 계정의 로그인 실패를 따로 알리지 않는다 → 다르게 알리면 그 비밀번호가 맞다는 것이 드러난다. 서버도 같은
  응답을 준다.
- **Never** 비밀번호만 맞은 상태를 로그인으로 다루지 않는다 → 로그인은 패스키를 확인하거나 등록한 응답에서만 시작한다
  (`src/features/auth/login.ts`의 `finishLogin`). 패스키를 부르는 코드는 `src/features/auth/passkey.ts`에만 둔다.
- **Never** 허용 주소를 더하는 SQL이나 실제 주소를 화면과 파일에 적지 않는다(공개 레포다) → 막힌 화면은 지금 주소만 보여 주고, 더하는
  방법은 서버 레포의 `docs/DEPLOY.md` 17장에 있다.
- **Never** 회원용 로그인 API(`/auth/login`, `/auth/refresh`, `/auth/logout`)를 부르지 않는다 → `/auth/admin/*`을 쓴다. 회원용
  로그인으로는 관리자 API가 403이다.
- **Never** 계정 ID, 배포 ID, 버킷 이름, 토큰을 파일에 적지 않는다(공개 레포다) → GitHub Secrets에 둔다.
- **Never** `@baechan/ui` 부품을 이 레포에서 베끼거나 덮어쓰지 않는다 → FE 레포에서 고쳐 npm에 올린 뒤 버전을 올린다.
- **Never** 손으로 적은 응답 타입을 쓰지 않는다 → `src/api/openapi.gen.ts`에서 가져온다. 서버가 바뀌면
  `pnpm codegen:fetch && pnpm codegen`을 돌려 두 파일을 함께 커밋한다.
- **Never** `fetch`나 토큰을 화면 코드에서 직접 다루지 않는다 → 요청은 `src/api/client.ts`의 `api`로만 보낸다. 토큰 헤더, 본문 해시,
  한 번만 도는 토큰 갱신이 `src/api/session.ts`에 모여 있다. 갱신을 겹쳐 부르면 서버가 세션을 끊는다.
- **Never** 외부 주소의 스크립트·이미지·글꼴·요청이나 인라인 스크립트를 정책을 확인하지 않고 쓰지 않는다 → 빌드한 화면에는 우리 주소만
  허용하는 정책(CSP)이 들어간다(`vite.config.ts`의 `CSP`). 개발 서버에는 없어서 `pnpm dev`에서는 되고 운영에서만 막힌다. 꼭 필요하면 그
  주소만 정책에 더한다. e2e는 `test`를 `e2e/test.ts`에서 가져온다. 정책에 막힌 것이 있으면 실패한다.
- **Never** e2e나 스크린샷을 운영 서버에 붙여 돌리지 않는다 → `e2e/server.ts`처럼 `/api`를 흉내 낸다.
- **Never** `useMemo`·`useCallback`·`memo`를 습관으로 넣지 않는다 → React Compiler가 켜져 있다. 필요하면 잰 값을 근거로 남긴다.
- **Never** React Compiler가 처리하지 못하는 함수를 그대로 두지 않는다 → 운영 빌드는 그 함수를 알리지 않고 건너뛴다. `pnpm check`에 든
  `pnpm check:compiler`가 막는다. 걸리면 문법을 바꾸고, 꼭 필요하면 함수 첫 줄에 `'use no memo'`를 적고 이유를 주석으로 남긴다.

## 알림(토스트)

작업이 끝난 뒤 알림을 띄울지는 이 순서로 정한다(2026-12-24 사용자 결정, 비교한 업계 문서와 이유는
`docs/plans/2026-12-24-post-management-fit-height.md`의 결과 블록).

1. 실패했으면 `toast.error`로 알린다.
2. 결과가 그 자리에서 다 보이면 띄우지 않는다. 대신 화면 읽기 프로그램이 읽을 `role="status"` 글을 둔다.
3. 화면만 봐서는 모르는 것(건너뛴 건수처럼)이 있으면 `toast.info`로 알린다.

**Never** `toast.success`와 `toast.loading`을 쓰지 않는다 → 화면 아래에 떠서 쪽 번호와 고른 글의 막대를 가린다. `error`와 `info`는
위에 뜬다. 어떤 알림도 바로 다음에 누를 버튼을 가리지 않아야 한다.

## 작업 후 검증

CI(`.github/workflows/ci.yml`)와 같은 순서다. 1. `pnpm check` 2. `pnpm test` 3. `pnpm build` 4. `pnpm test:e2e` 5. `pnpm codegen` 뒤 `git status`에 바뀐 생성 파일이 없는지 본다.

`pnpm build`와 `pnpm dev`는 `src/routes`를 읽어 `src/routeTree.gen.ts`를 다시 만든다. 라우트를 바꿨으면 함께 커밋한다.

## 아키텍처

- `src/routes`: 주소마다 파일 하나(TanStack Router 파일 기반). 데이터 확인과 이동만 하고, 화면은 `features`와 `layout`에서 가져온다.
- `src/features/<기능>`: 그 기능의 화면, 훅, 조회를 한 폴더에 둔다. 다른 기능의 안쪽 파일을 가져다 쓰지 않는다. 어기면
  린트(`no-restricted-imports`)가 막는다.
- `src/layout`: 화면 틀(메뉴, 오류 화면). 여러 기능의 조립은 여기나 `src/routes`에서 한다.
  메뉴는 `src/layout/menu.tsx` 한 곳에 더하면 데스크톱의 위쪽 메뉴와 폰의 서랍에 함께 나온다.
- `src/shared`: 두 기능이나 화면 틀이 함께 쓰는 것(날짜 표기, 탭 줄, 검색칸, 정렬 머리글과 메뉴, 바깥 링크, 뒤로 가기로 닫는 창).
  한 곳에서만 쓰면 그 기능의 폴더에 두고, 다른 곳에서도 필요해질 때 옮긴다.
- `src/api`: 서버 스펙 사본, 생성 타입, 요청 코드.

관리자 화면은 `src/routes/_admin/` 아래에 둔다. `_admin.tsx`의 `beforeLoad`가 로그인했는지 보고,
`useIdleLogout`이 30분 동안 쓰지 않으면 로그아웃한다. 로그인의 규칙과 이유는 `docs/plans/2026-12-23-admin-login.md`에,
패스키와 접속 주소 제한은 `docs/plans/2026-12-28-admin-passkey-login.md`에 있다.

알고 남겨 둔 것: 쿠키는 탭끼리 하나다. 다른 탭에서 다른 계정으로 로그인한 뒤 옛 탭에서 로그아웃을 누르면 새 계정이 로그아웃된다.

## 배포

`main`에 병합하면 `deploy.yml`이 돈다. 그 실행이 success인지 본 뒤에 "배포됨"이라고 한다. 버킷, 배포, 역할은 `link-sphere-infra`의
관리자 사이트 스택이 만들고, 이름은 GitHub Secrets(`AWS_ROLE_ARN`, `S3_BUCKET_NAME`, `CLOUDFRONT_DISTRIBUTION_ID`)에 있다. 화면
파일은 버지니아(`us-east-1`), 서버는 도쿄에 있다.

봇(Dependabot)이 한 달에 한 번 액션과 npm 패키지의 새 버전을 PR로 묶어 올린다(`.github/dependabot.yml`). 병합하면 대개 배포가 돌므로
CI를 확인하고 사용자에게 물은 뒤 병합한다. 메이저는 올리지 않는다. 취약점 알림은 저장소의 Security 화면에서 본다. 메일로는 받지 않기로
했다(2026-12-31 사용자 결정).

## 명령

- 워크트리에 들어가면 `pnpm install`. `.env`는 필요 없다.
- `pnpm dev`: 31120번 포트. `/api`는 `http://localhost:8080`으로 넘긴다. `API_PROXY_TARGET`으로 바꿀 수 있지만 운영
  주소로는 쓸 수 없다. 운영 서버는 `https://admin.linksphere.click`의 화면에서 온 요청만 받아 로그인부터 403이다.
- 커밋 메시지는 `.gitmessage` 형식을 따른다. PR은 squash로 병합한다.
