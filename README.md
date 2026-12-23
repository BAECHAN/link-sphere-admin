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

| 명령                                 | 하는 일                           |
| ------------------------------------ | --------------------------------- |
| `pnpm check`                         | 타입, 린트, 서식 검사             |
| `pnpm test`                          | 단위 테스트                       |
| `pnpm build`                         | 운영 빌드                         |
| `pnpm codegen:fetch && pnpm codegen` | 서버 스펙을 받아 타입을 다시 만듦 |

## 관련 레포

- [link-sphere_FE_NEW](https://github.com/BAECHAN/link-sphere_FE_NEW): 사용자 사이트와 공용 UI 패키지
- [link-sphere_BE_NEW](https://github.com/BAECHAN/link-sphere_BE_NEW): 서버
