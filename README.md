# link-sphere-admin

[LinkSphere](https://linksphere.click)의 관리자 사이트입니다. 사용자 사이트와 레포, 도메인, 배포를 나누고 서버와 DB는 같이 씁니다.

```mermaid
flowchart LR
  U["회원"] --> FE["linksphere.click"]
  A["관리자"] --> AD["admin.linksphere.click<br/>(이 레포)"]
  FE -->|"/api"| BE["서버 (Spring Boot)"]
  AD -->|"/api"| BE
  BE --> DB[("DB")]
```

## 기술 스택

React 19(React Compiler), Vite 8, TypeScript, TanStack Router·Query, Tailwind CSS 4, [`@baechan/ui`](https://www.npmjs.com/package/@baechan/ui)

## 실행

Node 24와 pnpm이 필요합니다.

```bash
pnpm install
pnpm dev     # http://localhost:31120 — /api는 http://localhost:8080으로 넘깁니다
```

| 명령                                 | 하는 일                                         |
| ------------------------------------ | ----------------------------------------------- |
| `pnpm check`                         | 타입, 린트, 서식 검사                           |
| `pnpm test`                          | 단위 테스트                                     |
| `pnpm build`                         | 운영 빌드                                       |
| `pnpm test:e2e`                      | 빌드한 화면을 브라우저로 검사. 서버는 흉내 낸다 |
| `pnpm codegen:fetch && pnpm codegen` | 서버 스펙을 받아 타입을 다시 만듦               |

`pnpm test:e2e`를 처음 돌리기 전에 `pnpm exec playwright install chromium`으로 브라우저를 받습니다.

## AI 요약

로그인하면 처음 나오는 화면(`/posts`)입니다. 요약이 만들어지지 않은 글을 상태별로 보고, 10건까지 골라 다시 분석하도록 맡깁니다.

| 상태      | 뜻                                         |
| --------- | ------------------------------------------ |
| 실패      | 분석하다 오류가 났다                       |
| 본문 없음 | 링크에서 읽을 본문을 찾지 못했다           |
| 멈춤      | 맡긴 지 1시간이 넘도록 끝나지 않았다       |
| 처리 중   | 맡긴 지 1시간이 안 됐다. 다시 맡길 수 없다 |

- **분석은 서버에서 이어집니다.** 맡긴 글은 "처리 중"이 됩니다. 요약이 만들어지면 목록에서 빠지고, 못 만들면 "실패"나 "본문 없음"으로 다시 나옵니다. 끝난 순간 화면이 바뀌지는 않으니 새로고침 버튼을 누릅니다(다른 탭에 갔다 돌아와도 새로 받습니다).
- **다른 회원의 비공개 글은 제목과 링크를 가립니다.** 서버가 보내지 않습니다. 다시 맡길 수는 있습니다.
- **다시 맡긴 기록은 서버에 남습니다**(`admin_actions`).

## 로그인

관리자(`ADMIN`) 계정만 로그인됩니다. 다른 계정은 비밀번호가 맞아도 틀렸을 때와 같은 응답을 받습니다. 역할은 서버가 로그인할 때와 요청마다 확인합니다.

- **사용자 사이트와 따로입니다.** 관리자용 API(`/auth/admin/*`)와 쿠키를 쓰고, 사용자 사이트에서 로그인한 관리자 계정으로는 관리자 기능을 쓸 수 없습니다.
- **30분 동안 누르거나 입력하지 않으면 로그아웃합니다.** 탭이 여러 개면 한 탭에서만 써도 이어집니다.
- **로그인하고 8시간이 지나면** 쓰는 중이어도 다시 로그인해야 합니다.
- **로그인, 로그인 실패, 로그아웃은 서버에 기록됩니다.** 이미 잠긴 뒤의 시도는 기록하지 않습니다.

## 배포

`main`에 병합하면 `.github/workflows/deploy.yml`이 검사, 빌드, S3 업로드, CloudFront 캐시 비우기를 차례로 하고, 새 버전이 실제로 나오는지 `https://admin.linksphere.click/version.json`으로 확인합니다. 문서만 바꾼 병합은 배포하지 않습니다.

## 관련 레포

- [link-sphere_FE_NEW](https://github.com/BAECHAN/link-sphere_FE_NEW): 사용자 사이트와 공용 UI 패키지
- [link-sphere_BE_NEW](https://github.com/BAECHAN/link-sphere_BE_NEW): 서버
