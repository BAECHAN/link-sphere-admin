# 관리자 사이트를 별도 레포와 도메인으로 만들기

<!-- plan-result:start — 이 블록만 병합 뒤에도 고칠 수 있다(`plan-pr-procedure` skill). 아래는 승인된 계획 원문 -->

## 구현 결과

> #1·#2·#3, infra #67·#68·#70, BE #340 · 2026-12-23 대조 · 이탈 1 · 미구현 0 — Phase 1~3과 5를 대조했다. 판정 근거(파일:줄)는 각 PR 본문 "계획 대비 구현"

**Phase 1 (#1)**

- 계획에 없던 변경(필수): 로그인 전까지 보여 줄 임시 첫 화면
- 계획에 없던 변경(필수): `@baechan/ui`가 요구하는 `react-hook-form`과 `next-themes`, React Compiler·린트·단위 테스트를 돌리는 도구
- 계획에 없던 변경(필수): 개발 서버가 `/api`를 로컬 서버로 넘기는 설정
- 계획에 없던 변경(보강): 커밋 메시지 형식 파일, 오류 화면 테스트
- 계획에 없던 변경(승인됨): 서식 검사(Prettier), 빈 줄과 중괄호 규칙, TanStack 린트 규칙, 설치 스크립트 막기
- 계획에 없던 변경(승인됨): 검색 제외 메타 태그, 스크롤 위치 복원, 한글 어절 단위 줄바꿈

**Phase 2 (infra #67·#68·#70, BE #340)**

- 이탈(절차): 허용 주소를 사이트 스택보다 먼저 배포함. 호출 권한은 계획대로 방화벽과 무료 플랜을 확인한 뒤에 열어 영향이 없음
- 계획에 없던 변경(필수): 배포 역할이 `us-east-1`에도 배포할 수 있는 권한
- 계획에 없던 변경(필수): 배포 전 확인이 아직 없는 스택을 건너뜀, 매일 검사와 PR의 "운영과의 차이"에 새 스택 추가
- 계획에 없던 변경(필수): 무료 플랜을 맨 마지막에 만들고, 종료 보호는 첫 배포가 끝난 뒤에 켬
- 계획에 없던 변경(필수): 차이 검사가 지원하지 않는 종류를 예외로 둠. 무료 플랜까지 넣어 #68 배포가 마지막 확인에서 실패했고 #70에서 뺌
- 계획에 없던 변경(보강): 가드 테스트, 문서 동기화

**Phase 3 (#2)**

- 계획에 없던 변경(승인됨): 홈 화면의 안내 문구와 메뉴 구성(홈, 닉네임, 로그아웃)
- 대체됨: [관리자 메뉴 아이콘과 layout 위치](2026-12-23-admin-menu-and-layout.md)(#4) — 메뉴 틀의 위치가 `src/features/layout/`에서 `src/layout/`으로 바뀜
- 대체됨: [폰 메뉴를 서랍으로](2026-12-24-admin-phone-menu.md)(#5) — 폰의 위쪽 메뉴가 ☰ 버튼과 왼쪽 서랍으로 바뀜
- 대체됨: [관리자만 로그인되는 관리자 사이트 로그인](2026-12-23-admin-login.md)(#2) — `ADMIN`이 아니면 403 화면을 보여 주는 대신 로그인 자체가 실패한다. 로그인 유지 시간은 7일이 아니라 30분(쓰지 않을 때)과 8시간이다
- 계획에 없던 변경(승인됨): 로그인 화면의 문구·배치, 로그인 실패 안내 가운데 틀린 횟수, 다시 할 수 있는 시각, 연결 실패. 실패와 잠금 문구는 새 계획에서 승인됨
- 계획에 없던 변경(승인됨): 로그인이 끊기거나 로그아웃에 실패할 때의 토스트, 로딩 표시와 다시 시도 화면, 로그인한 채 로그인 주소로 가면 홈으로 보내기
- 계획에 없던 변경(승인됨): e2e를 돌리는 개발용 의존성 `@playwright/test`
- 계획에 없던 변경(필수): 로그인 뒤 돌아갈 주소를 이 사이트 안으로 제한, 입력한 한글을 서버에 저장된 모양으로 맞춤, 연결이 끊기면 기다리지 않고 실패로 알림, e2e 타입 검사 설정
- 계획에 없던 변경(보강): 첫 화면 테스트를 로그인 이동에 맞게 바꿈, 문서 동기화

- 병합 뒤 측정(맥의 브라우저, 서울 엣지): 배포 직후 첫 방문 4.9초(그 가운데 화면 파일을 받는 데 약 1.9초), 그 뒤 5번은 0.5~1.1초

**Phase 4 (사용자)**

- 관리자 계정을 만들고 역할을 줌. 관리자는 로그인되고 일반 계정은 실패하는 것을 접속 기록으로 확인

**Phase 5 (#3)**

- 고른 시안: 표에서 골라 한 번에 맡기기. 상태를 고르면 뜻을 보여 주고, 확인 창은 띄우지 않음
- 계획에 없던 변경(승인됨): 홈 화면과 메뉴를 없애고, 로그인하면 바로 AI 요약 화면이 나옴
- 계획에 없던 변경(승인됨, 병합 승인 때 함께 확인): 데스크톱에서 고른 글의 막대가 표 위에 끼어들지 않고 머리줄을 덮음. 시안대로면 첫 글을 고를 때 표가 밀려 다른 줄을 누를 수 있음
- 계획에 없던 변경(승인됨, 병합 승인 때 함께 확인): 시안에 없던 문구와 표시(빈 화면, 오류, 건너뜀과 실패 알림, 상태를 바꾸는 동안 앞 목록을 흐리게 두기, 지난해 날짜의 연도)
- 계획에 없던 변경(필수): 아이콘을 쓰려고 `lucide-react`를 직접 선언. `@baechan/ui`가 이미 쓰는 것과 같은 버전
- 계획에 없던 변경(필수): 고른 줄의 옅은 글자를 진하게. 폰에서는 막대가 "더 보기"를 가리지 않게 목록 아래를 비우고, 알림을 막대 위에 띄움
- 계획에 없던 변경(필수): 막대가 사라질 때 키보드 초점을 표로 옮기고, 고른 수를 화면 읽기 프로그램에 알림
- 계획에 없던 변경(보강): 접근성 검사 함수 분리, 첫 화면 테스트를 AI 요약 화면에 맞게 바꿈, 문서 동기화

**Phase 6 (사용자, FE #880)**

- 운영에서 글 세 건을 한 건씩 다시 분석해 두 건은 요약이 만들어지고 한 건은 본문이 모자란 것을 확인. 여러 건을 한꺼번에 맡기는 것은 아직 운영에서 확인하지 못함
- 전체 구조 문서는 FE #880에 있음
- 대체됨: [글 관리 화면](2026-12-23-post-management.md)(#7) — AI 요약 화면이 글 관리로 넓어짐. 상태가 8개로 나뉘고, "더 보기" 대신 쪽 번호와 검색이 생김
- 대체됨: [위쪽 메뉴](2026-12-24-post-table-columns-and-top-menu.md)(#15) — 데스크톱의 옆 메뉴가 위쪽 메뉴로 바뀜
- 대체됨: [10개·50개씩 보기](2026-12-24-post-page-size.md)(#17) — 한 번에 다시 맡기는 최대 수가 10건에서 50건으로 바뀜

<!-- plan-result:end -->

> `admin.linksphere.click`에 관리자 전용 사이트를 새 레포(React 19 + Vite + TanStack Router)로 만든다. 로그인만 되는 빈 뼈대를 먼저 운영에 올리고, 그 위에 첫 기능인 AI 요약 관리 화면을 얹는다. 서버와 DB는 지금 것을 그대로 쓴다.

## Context

2026-12-23에 승인된 1단계 계획(BE `docs/plans/2026-12-23-admin-ai-analysis.md`)은 관리자 화면을 지금 앱 안의 `/admin`에 두기로 했다. 백엔드(BE #337)는 배포까지 끝났다. 화면을 만들기 전에 사용자가 "나눠 보고 싶다", "공부를 위해서"라고 방향을 바꿨다. **이 계획은 옛 계획의 Phase 2(역할 주기)와 Phase 3(화면)을 대신한다.**

이미 있는 것:

- **API**: `GET /admin/post/ai-status`(상태 필터, cursor, 상태별 건수), `POST /admin/post/ai-analysis`(1~10건 → 맡긴 글, 건너뛴 글). 권한은 서버가 요청마다 검사한다.
- **UI 부품**: npm의 `@baechan/ui` 2.0.0. React 18 이상을 지원하고 예제 앱이 React 19로 쓴다.
- **AWS 코드**: 비공개 레포 `link-sphere-infra`(CDK). 병합하면 서울 시험 단계를 거쳐 도쿄 운영에 적용된다.

확인한 제약:

| 제약 | 내용 |
|---|---|
| 허용 주소 | 새 주소가 BE `app.cors.allowed-origins`에 없으면 로그인 POST가 403이 된다. 2026-09-29 도메인 연결 때 같은 장애가 있었다 |
| Lambda 호출 권한 | CloudFront 배포 하나의 ARN에만 열려 있다(infra `lib/baseline-stack.ts`) |
| 요청 규칙 | 토큰은 `X-Access-Token`에 넣는다. GET이 아닌 요청은 본문 SHA-256을 `x-amz-content-sha256`에 싣는다. DELETE에는 본문을 넣지 않는다 |
| 세션 | access 1시간, refresh 7일. refresh를 부를 때마다 토큰이 바뀌고, 10초 뒤 옛 토큰을 다시 쓰면 세션 전체가 끊긴다 |
| 쿠키 | `__Host-refreshToken`은 주소마다 따로 저장된다. 일반 사이트와 관리자 사이트의 로그인이 섞이지 않는다 |
| 무료 플랜 | [계정당 3개, 배포마다 1개, 방화벽 필수](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/flat-rate-pricing-plan.html). [CloudFormation으로 붙일 수 있다](https://docs.aws.amazon.com/AWSCloudFormation/latest/TemplateReference/aws-resource-pricingplanmanager-subscription.html). 2026-10-14 기준 계정의 배포는 1개다(FE `docs/DEPLOY.md`) |

```mermaid
flowchart LR
  U["회원"] --> D1["linksphere.click<br/>CloudFront + 방화벽"]
  A["관리자"] --> D2["admin.linksphere.click<br/>CloudFront + 방화벽 (신규)"]
  D1 --> S1["S3: 지금 앱"]
  D2 --> S2["S3: 관리자 앱 (신규)"]
  D1 -->|"/api/*"| L["Lambda: 지금 서버"]
  D2 -->|"/api/*"| L
  L --> DB[("DB")]
  N["npm @baechan/ui"] -.-> S1
  N -.-> S2
  O["openapi.json"] -.->|"타입 생성"| S2
```

## 대화와 달라진 점

- 비공개 글 표시: 전용 계정으로 바꾸면 평소 계정으로 쓴 비공개 글도 남의 글이 되어 제목과 링크가 가려진다. 답(질문 12-23 "달라진 점"): 그대로 가린다.

## 판단이 필요했던 항목

### 사용자가 정한 것 (2026-12-23 대화)

| 항목 | 결정 | 근거·기각한 대안 |
|---|---|---|
| 레포 | 따로 만든다. `link-sphere-admin`, 공개 | 레포 하나는 관리가 쉽지만 이미 해 봤다. 비공개는 무료 요금제에서 main 보호를 못 쓴다 |
| 스택 | React 19 + Vite + TanStack Router | Next.js는 survey-aggregator에서 관리자 화면까지 만들어 봤다. TanStack Start는 서버 기능이 필요 없어 뺐다 |
| 관리자 계정 | 전용 계정 | 평소 계정은 일반 사이트 로그인이 뚫리면 관리자 기능도 뚫린다 |
| 화면 크기 | 데스크톱과 폰 모두 | 데스크톱을 기준으로 만들고 폰에서도 모든 기능이 된다 |
| 재시도 단위 | 골라서 최대 10건 | 옛 계획의 결정을 유지한다 |

### Claude가 정한 것

| 항목 | 결정 | 근거·기각한 대안 |
|---|---|---|
| 주소 | `admin.linksphere.click`, API는 같은 주소의 `/api/*` | `linksphere.click/api`를 직접 부르면 쿠키가 일반 사이트와 섞여 전용 계정을 나눈 뜻이 없어진다 |
| 만드는 순서 | 로그인만 되는 뼈대를 먼저 배포하고 기능을 얹는다 | 새로운 것이 많아 배포와 로그인 문제를 기능과 섞지 않는다 |
| 방화벽 | 지금 사이트와 같은 규칙 4개를 새 Web ACL로 둔다 | [Web ACL은 배포끼리 나눠 쓸 수 없다](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/flat-rate-pricing-plan.html). 방화벽이 없으면 요청 수 제한을 피하는 새 입구가 된다 |
| API 여는 시점 | 방화벽이 붙은 뒤에 Lambda 호출 권한을 준다 | 권한이 없는 동안 `/api`는 403이라 방화벽 없이 열리는 순간이 없다 |
| AWS 위치 | `us-east-1`에 관리자 사이트 스택 하나 | CloudFront 인증서와 방화벽은 이 리전에만 만들 수 있다. 버킷과 배포 역할도 함께 두면 리전을 넘는 참조가 없다. 한국에서 캐시에 없는 파일은 조금 느리다 |
| 화면 경로 처리 | 확장자가 없는 경로는 모두 `/index.html`을 준다 | 기존 `spa-fallback.js`는 라우트 목록을 손으로 맞춘다. 관리자 사이트는 검색에 나오지 않아 진짜 404가 필요 없다 |
| 폴더 구조 | `src/routes`(파일 기반 라우트)와 `src/features/<기능>` | 지금 앱의 FSD는 레이어가 6개라 화면 몇 개짜리 앱에는 무겁다. survey-aggregator의 `features`를 본떴다 |
| API 호출 | `openapi-typescript`로 만든 타입 + `openapi-fetch` | 지금 앱의 `client.ts`(593줄)와 `spec-client.ts`는 패키지가 아니고 그 앱의 토스트·스토어와 묶여 있다. `openapi-fetch`는 같은 타입을 읽어 경로와 본문을 검사한다 |
| 서버 상태 | TanStack Query. 로그인 폼만 `useActionState` | 두 방식을 비교하며 배운다. 목록에 Actions까지 쓰면 캐시 관리가 둘이 된다 |
| React Compiler | 처음부터 켠다 | 지금 앱은 가상 스크롤 때문에 보류했다. 새 앱에는 가상 스크롤이 없다 |
| 토큰 보관 | access 토큰은 메모리에만 | 지금 앱과 같다. 새로고침하면 쿠키로 다시 받는다 |
| 역할을 주는 방법 | DB에서 SQL로만 | 옛 계획의 결정을 유지한다 |
| 검사 범위 | 타입, 린트(hooks·접근성), 단위, 빌드, e2e | 지금 레포의 맞춤 규칙을 모두 옮기지 않는다. 필요해지면 더한다 |

### 위험 관리

| 위험 | 대응 |
|---|---|
| 무료 플랜을 CloudFormation으로 붙여 본 적이 없다 | 실패하면 콘솔에서 붙이고 이탈로 기록한다. 그동안 방화벽 요금이 시간만큼 붙는다(Web ACL 월 $5, 규칙당 월 $1 기준) |
| 무료 플랜이 3개를 넘음 | 만드는 단계에서 오류가 난다. 멈추고 묻는다 |
| 스택을 만들다 실패하면 리소스가 남아 다음 배포가 막힘 | 새 리소스는 만들다 실패하면 지워지게 한다(infra 이미지 업로드 리소스와 같은 방식) |
| 401이 겹칠 때 refresh를 여러 번 불러 세션이 끊김 | refresh는 한 번만 돌리고 나머지는 기다린다. 재시도는 한 번이다. 401일 때만 로그아웃으로 본다 |
| TanStack Router와 React Compiler를 처음 씀 | 버전을 정확히 고정하고, 이상하면 Compiler만 끌 수 있게 설정을 한 곳에 둔다 |
| `@baechan/ui`를 고쳐야 함 | FE 레포에서 고쳐 npm에 올린 뒤 버전을 올린다. 관리자 레포에서 덮어쓰지 않는다 |
| 공개 레포에 비밀이나 내부 값이 들어감 | 계정 ID, 배포 ID, 버킷 이름은 GitHub Secrets에 둔다. PR마다 바뀐 파일을 검색해 확인한다 |

## 세부 계획

```mermaid
flowchart LR
  P1["1 레포 뼈대"] --> P3["3 로그인과 배포"]
  P2a["2-1 us-east-1 준비<br/>(사용자)"] --> P2b["2-2 사이트 스택"]
  P2b --> P2c["2-3 허용 주소<br/>호출 권한"]
  P2c --> P3
  P3 --> P4["4 관리자 계정<br/>(사용자)"]
  P4 --> P5["5 AI 요약 화면"]
  P5 --> P6["6 운영 확인"]
```

### Phase 1 — 레포 뼈대 (`link-sphere-admin`, PR 1)

`gh repo create --public --add-readme`로 만들어 첫 커밋을 GitHub이 하게 하고, 그 뒤는 모두 PR로 올린다.

| 위치 | 변경 내용 |
|---|---|
| `package.json`, `vite.config.ts`, `tsconfig*.json` | Node 24, pnpm, React 19.3, Vite 8, TanStack Router(파일 기반)와 Query, React Compiler, Tailwind 4, `@baechan/ui`. TypeScript는 지금 앱과 같은 5.9 |
| `src/main.tsx`, `src/routes/__root.tsx` | `@baechan/ui` README의 Provider 구성, 오류 화면, 없는 경로 화면 |
| `src/api/openapi.json`, `openapi.gen.ts` | 운영 스펙 사본과 생성 타입. 가져오는 스크립트는 FE `scripts/fetch-openapi.js`를 본뜬다 |
| `.github/workflows/ci.yml` | 타입, 린트, 테스트, 빌드, 생성 타입 최신성 |
| `.claude/`, `README.md`, `docs/plans/` | claude-base `starter/README.md` 순서대로 지침, 거부 규칙, 정책 파일을 넣는다. 이 계획의 사본을 커밋한다 |
| GitHub 설정 | main 보호(PR과 CI 필수), squash만 허용, 병합된 브랜치 자동 삭제 |

### Phase 2 — AWS와 서버 (infra PR 2개, BE PR 1개)

| 순서 | 위치 | 변경 내용 |
|---|---|---|
| 2-1 | infra `scripts/bootstrap.sh` | 리전에 `us-east-1` 추가. **사용자가 CloudShell에서 한 번 실행한다** |
| 2-2 | infra `lib/admin-site-stack.ts` (신규), `lib/app.ts`, `lib/config.ts` | 비공개 S3 버킷, OAC, 인증서(DNS 자동 검증), CloudFront 배포(`/api/*`는 캐시 없음), 방화벽 규칙 4개, 무료 플랜, Route 53 레코드, main에서만 맡는 배포 역할 |
| 2-2 | infra `functions/admin-site/` (신규) | CloudFront Function 2개. 경로 처리, 그리고 보안 헤더(`spa-status.js`와 같은 값)와 `X-Robots-Tag: noindex` |
| 2-2 | infra `deploy.yml`, `drift-check.yml`, `test/guards.test.ts`, `README.md` | 새 스택의 시험·운영 배포와 매일 검사. 시험 단계에는 주소, 인증서, 방화벽, 플랜, `/api`를 넣지 않는다 |
| 2-3 | BE `application.yml`, CORS 테스트, `docs/DEPLOY.md`, `CHANGELOG.md` | 허용 주소에 `https://admin.linksphere.click` 추가. 옛 계획 사본의 결과 블록에 "대체됨"을 덧붙인다 |
| 2-3 | infra `lib/baseline-stack.ts`, `lib/config.ts` | 새 배포의 ARN에 Lambda 호출 권한 2개 추가 |

### Phase 3 — 로그인과 첫 배포 (`link-sphere-admin`, PR 2)

| 위치 | 변경 내용 |
|---|---|
| `src/api/client.ts` | `openapi-fetch`에 토큰 헤더, 본문 해시, 한 번만 도는 refresh를 붙인다. 409 `SESSION_MISMATCH`면 이 탭만 로그아웃한다 |
| `src/features/auth/` | 로그인 폼(`useActionState`), 내 계정 조회, 로그아웃. 5번 틀려 잠기면 일반 사이트의 비밀번호 재설정으로 안내한다 |
| `src/routes/login.tsx`, `_admin.tsx` | `beforeLoad`에서 계정을 확인한다. 비로그인은 로그인 화면으로 보내고 원래 주소로 돌아온다. `ADMIN`이 아니면 403 화면과 로그아웃 버튼을 보여 준다 |
| `src/features/layout/` | 데스크톱은 옆 메뉴, 폰은 위쪽 메뉴 |
| `.github/workflows/deploy.yml` | main 병합 → 검사 → S3 업로드 → 캐시 비우기 → `version.json`으로 반영 확인 |
| `e2e/` | API를 흉내 내어 로그인, 403, 만료 뒤 갱신을 데스크톱과 폰 크기로 확인. 접근성 검사(axe) 포함 |

### Phase 4 — 관리자 계정 (사용자)

1. `linksphere.click`에서 다른 이메일로 새 계정을 가입하고 메일을 확인한다. `이름+admin@…` 형태도 서버에서는 다른 계정으로 취급된다(코드로만 확인).
2. 운영 DB에서 아래를 실행하고 결과가 `ADMIN` 한 줄인지 본다. 되돌릴 때는 `'USER'`로 바꾼다.

```sql
UPDATE members SET role = 'ADMIN' WHERE email = 'me@example.com' AND deleted_at IS NULL RETURNING role;
```

Claude는 읽기 전용 계정으로 역할별 수만 세어 확인한다.

### Phase 5 — AI 요약 관리 화면 (`link-sphere-admin`, PR 3)

**화면을 먼저 고른다.** 새 앱의 실제 부품으로 시안 2~3개를 데스크톱과 폰 크기로 보여 주고, 배치와 문구, 확인 창 여부를 정한 뒤 구현한다.

| 위치 | 변경 내용 |
|---|---|
| `src/routes/_admin/posts.tsx` | 상태 필터를 주소에 둔다(`?status=FAILED`). 라우터의 `validateSearch`로 검사한다 |
| `src/features/post-analysis/` | 상태별 건수, 목록과 더 보기, 10건까지 고르기, 다시 분석하기, 새로고침, 빈 화면과 오류 화면. 재시도 요청은 자동으로 다시 보내지 않는다 |
| 테스트 | 10건 상한, 건너뛴 글 안내, 비공개 글 표시, 필터와 뒤로 가기 |

### Phase 6 — 마무리

| 위치 | 변경 내용 |
|---|---|
| FE `docs/SYSTEM-ARCHITECTURE.md` | 관리자 사이트와 새 CloudFront 배포를 그림과 설명에 더한다 |
| `link-sphere-admin` `docs/plans/` | 결과 블록. 검증 기록은 PR 본문에 둔다 |
| 워크트리 | FE `admin-page`를 이 문서 PR에 쓰고, 병합 뒤 지운다 |

## 영향 범위

- **일반 회원**: 화면과 동작이 그대로다. 기존 CloudFront 배포와 방화벽은 고치지 않는다.
- **BE**: 허용 주소 한 줄만 바뀐다. API 응답과 DB 구조는 그대로다.
- **요청 수 제한**: 방화벽이 배포마다 세므로 한 IP가 두 사이트에서 각각 5분 1,000건까지 보낼 수 있다. 비밀번호 5번 잠금은 계정 기준이라 함께 적용된다.
- **비용**: 새 고정비는 $0로 예상한다. 무료 플랜 한도는 월 100만 요청, 100GB다.
- **관리할 일**: 배포 워크플로, 의존성 업데이트, 보안 알림이 레포 하나만큼 늘어난다.

## 검증 방법

**완료 조건**: 전용 관리자 계정으로 `https://admin.linksphere.click`에 로그인해 멈춘 글을 다시 돌리면 상태가 바뀌고 `admin_actions`에 기록이 남는다. 일반 계정은 403 화면을 본다. 일반 사이트의 로그인과 피드는 그대로다.

- **레포마다**: 관리자 레포는 CI와 같은 명령, BE는 `./gradlew ktlintCheck test integrationTest`, infra는 `pnpm type-check`, `pnpm test`, `pnpm synth`.
- **테스트 먼저**: 허용 주소는 실패하는 CORS 테스트를 먼저 쓴다. refresh 한 번만 돌기, 403 처리, 10건 상한은 코드를 일부러 깨서 테스트가 잡는지 본다.
- **AWS**: 방화벽 연결과 무료 플랜 적용을 확인한 뒤에 호출 권한 PR을 병합한다. 권한을 주기 전에는 `/api`가 403, 준 뒤 비로그인 요청은 401인지 본다.
- **화면**: 데스크톱과 폰 크기를 녹화해 보여 준다. 운영에 쓰기 요청이 나가지 않게 API를 흉내 내어 찍는다.
- **운영**: 사용자가 1건을 먼저 다시 돌리고, Claude가 읽기 전용 조회와 로그로 확인한다. 이상이 없으면 10건을 돌린다.
- **대조**: PR마다 `plan-verifier`로 이 계획과 비교한다.
- **병합**: 모든 PR은 사용자가 승인한 뒤 병합한다.

## 남은 것

- **다음 기능**은 RSS 피드 관리, 통계, 글·댓글 관리와 신고 순서로 각각 새로 계획한다.
- **회원 정보를 보여 주는 기능**을 만들기 전에는 국내 고시(개인정보의 안전성 확보조치 기준) 원문에서 추가 인증, 자동 로그아웃, 접속기록 조항을 확인한다. 이번 단계는 회원 정보를 보여 주지 않고, 로그인 유지 시간은 일반 사이트와 같은 7일이다.
- **RSS 본문으로만 복구되는 봇 글**과 **`admin_actions` 보존 기간**은 옛 계획에서처럼 뒤로 미룬다.
- **공용 API 패키지**는 만들지 않는다. 두 앱에서 같은 코드가 실제로 겹치면 그때 정한다.
