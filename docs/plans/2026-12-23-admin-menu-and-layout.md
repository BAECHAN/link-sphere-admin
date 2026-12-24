# 관리자 메뉴에 아이콘을 넣고 layout을 features 밖으로 옮기기

<!-- plan-result:start — 이 블록만 병합 뒤에도 고칠 수 있다(`plan-pr-procedure` skill). 아래는 승인된 계획 원문 -->

## 구현 결과

> #4 · 2026-12-23 대조 · 이탈 0 · 미구현 0 — 판정 근거(파일:줄)는 PR 본문 "계획 대비 구현"

- 계획에 없던 변경(보강): 문서 동기화 — `.claude/CLAUDE.md`의 `src/routes` 설명, 관리자 사이트 계획의 결과 블록
- 대체됨: [폰 메뉴를 서랍으로](2026-12-24-admin-phone-menu.md)(#5) — 폰의 위쪽 메뉴가 ☰ 버튼과 왼쪽 서랍으로 바뀜
- 대체됨: [위쪽 메뉴](2026-12-24-post-table-columns-and-top-menu.md)(#15) — 데스크톱의 왼쪽 메뉴를 위쪽 메뉴로 옮김. 위쪽 바를 두지 않기로 한 결정을 뒤집음

<!-- plan-result:end -->

> 관리자 사이트의 메뉴 항목을 사용자 사이트와 같은 모양(아이콘 + 글자)으로 맞추고, 레포 규칙을 어기던 `features/layout`을 `src/layout`으로 옮긴 뒤 린트로 막는다. `link-sphere-admin` PR 하나다.

## Context

- **메뉴 모양**: 사용자가 "AI 요약" 글자만 덩그러니 있다고 지적했다. 관리자 사이트 계획에는 "데스크톱은 옆 메뉴, 폰은 위쪽 메뉴"만 있었다. 아이콘을 뺀 이유는 기록에 없고, 사용자 사이트와 다르다는 것도 알리지 않았다.
- **폴더 구조**: 기능별 폴더는 의도한 것이다(`docs/plans/2026-12-23-admin-site.md` "폴더 구조"). 다만 "다른 기능의 안쪽 파일을 가져다 쓰지 않는다"는 규칙을 `src/features/layout/AdminLayout.tsx:4-5`가 어기고 `features/auth`를 가져다 쓴다. 막는 검사도 없다.

```mermaid
flowchart LR
  subgraph now["현재"]
    R1["routes"] --> L1["features/layout"]
    R1 --> A1["features/auth"]
    L1 -->|"규칙 위반"| A1
  end
  subgraph next["개선 후"]
    R2["routes"] --> L2["layout"]
    R2 --> F2["features/*"]
    L2 --> F2
    F2 -.->|"린트가 막음"| L2
  end
```

개선 후의 방향은 [bulletproof-react](https://github.com/alan2207/bulletproof-react/blob/master/docs/project-structure.md)와 같다. 기능끼리는 서로 가져다 쓰지 않고, 조립은 위층에서 한다(재인용).

## 대화와 달라진 점

- 메뉴 아이콘: 미리보기에서는 ✦(반짝임)였는데 펜(`PenLine`)으로 바꾼다. 메뉴 이름이 곧 "글 관리"로 바뀌어 ✦가 안 맞는다. 답(질문 12-23 "달라진 점"): 문서·반짝임·전구는 모두 마음에 안 드니 업계에서 많이 쓰는 것으로 골라 달라. 조사해서 펜으로 골랐다.

## 판단이 필요했던 항목

### 사용자가 정한 것 (2026-12-23 대화)

| 항목 | 결정 | 근거·기각한 대안 |
|---|---|---|
| 맞추는 범위 | 메뉴 항목의 모양과 사이드바 바탕색만 | 위쪽 바, 프로필 메뉴, 접기, 폰 서랍까지 맞추면 위쪽 바에 프로필만 남는다 |
| 폴더 구조 | 기능별 폴더를 유지하고 위반만 고친다 | FSD로 바꾸면 화면 하나에 폴더 단계가 많다. 여러 기능이 같은 데이터를 나눠 쓰기 시작하면 다시 본다 |
| 메뉴 이름 | 이번에는 "AI 요약" 그대로 | "글 관리"로 바꾸는 것은 글 관리 작업(워크트리 `post-management`)에서 한다 |

### Claude가 정한 것

| 항목 | 결정 | 근거·기각한 대안 |
|---|---|---|
| 아이콘 | lucide `PenLine` | 소스로 확인한 여덟 곳 가운데 제품끼리 겹치는 것은 펜 계열뿐이다(Ghost `PenLine`, Strapi `Feather`). 문서는 Decap과 Filament 데모, 책은 Halo와 react-admin 예제, 압정은 WordPress, 상자는 Directus다. "글쓰기"로 읽힐 수 있지만 글자가 늘 옆에 있다 |
| 메뉴 부품 | 새로 만들지 않고 `AdminLayout.tsx`의 `Link`에 바로 쓴다 | `@baechan/ui`에는 사이드바 부품이 없다. 사용자 사이트의 `NavItem`(`Sidebar.tsx:40`)은 React Router와 로그인 창에 묶여 있어 가져올 수 없다. 메뉴가 둘 이상이 되면 그때 나눈다 |
| 새 폴더 | `src/layout` | `src/routes`에 두면 파일 기반 라우터가 주소로 읽는다 |
| 규칙 강제 | ESLint 기본 규칙 `no-restricted-imports` | 새 의존성이 필요 없다. 같은 기능 안에서는 이미 모두 `./`로 가져다 써서 걸리는 코드가 없다 |

## 세부 계획

`link-sphere-admin`의 새 워크트리에서 작업한다.

| 위치 | 변경 내용 |
|---|---|
| `src/features/layout/` → `src/layout/` | `AdminLayout.tsx`, `StatusScreen.tsx`, `StatusScreen.test.tsx`를 `git mv`로 옮긴다 |
| `src/router.tsx:7`, `src/routes/_admin.tsx:6` | import 경로를 `@/layout/…`으로 바꾼다 |
| `src/layout/AdminLayout.tsx` 메뉴 링크 | `PenLine`(`aria-hidden`, `size-5 shrink-0`)과 글자를 나란히 둔다. 사용자 사이트의 펼친 메뉴와 같은 `flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium`, 고른 메뉴는 `text-fg-brand` |
| `src/layout/AdminLayout.tsx` 바깥 틀 | 바탕을 `bg-bg-layer-basement`로 바꾼다. 사이트 이름과 닉네임 줄의 `md:px-3`을 `md:px-4`로 바꿔 아이콘과 왼쪽 끝을 맞춘다 |
| `eslint.config.js` | `src/features/**`에서 `@/features/`, `@/layout/`, `@/routes/`, `../`로 시작하는 import를 막고, 조립은 `src/layout`이나 `src/routes`에서 하라고 알린다 |
| `.claude/CLAUDE.md` "아키텍처" | `src/layout`(여러 기능을 조립하는 화면 틀) 한 줄과, 기능끼리 가져다 쓰면 린트가 막는다는 문장 |
| `docs/plans/2026-12-23-admin-menu-and-layout.md` (신규) | 이 계획의 사본과 구현 결과 블록 |

## 영향 범위

- **보이는 변화**: 아이콘, 조금 작고 굵어진 글자, 넓은 여백, 더 둥근 모서리. 브랜드 색이 무채색이라 글자색은 거의 그대로고, 바탕색은 어두운 화면에서만 달라진다. 폰의 위쪽 메뉴에도 같은 항목 모양이 적용된다.
- **그대로인 것**: 메뉴 이름과 주소, 로그아웃 위치, 로그인과 AI 요약 기능, 서버, 사용자 사이트.
- **글 관리 작업과 겹침**: 두 작업이 `AdminLayout.tsx`를 함께 고친다. 이 PR을 먼저 병합하고, 그 세션에 파일이 옮겨졌다고 알려 rebase하게 한다. 확인한 시점에 그 워크트리에는 바뀐 파일이 없었다.
- **배포**: `src/**`가 바뀌어 병합하면 운영에 배포된다.

## 검증 방법

**완료 조건**: 운영의 관리자 메뉴에 아이콘과 글자가 함께 보이고, `src/features` 안에서 다른 기능을 가져다 쓰면 `pnpm lint`가 실패한다. 기존 테스트의 기대값은 바꾸지 않는다.

- **CI와 같은 순서**: `pnpm check` → `pnpm test` → `pnpm build` → `pnpm test:e2e` → `pnpm codegen` 뒤 `git status`. e2e의 axe 검사가 밝은 화면과 어두운 화면의 글자 대비를 데스크톱과 폰에서 본다.
- **린트 확인**: 파일을 옮기기 전에 규칙부터 넣어 지금 위반(`AdminLayout.tsx:4-5`)이 걸리는지 보고, 옮긴 뒤 통과하는지 본다. `../`와 `@/layout/`도 파일을 잠깐 고쳐 걸리는지 보고 되돌린다.
- **화면**: 바꾸기 전과 후를 데스크톱·폰, 밝은·어두운 화면으로 찍고 사용자 사이트의 사이드바와 나란히 보여 준다. 서버는 `e2e/server.ts`로 흉내 낸다. 모양만 바뀌어 새 단위 테스트는 쓰지 않는다.
- **대조와 병합**: `plan-verifier`로 대조한 뒤 PR을 연다. 화면을 보고 승인받은 다음 병합하고, `deploy.yml` 성공과 `version.json`을 확인한다.

## 남은 것

- **폰 메뉴**: 관리자 기능이 일곱 가지로 예정돼 있어 위쪽에 가로로 다 놓기 어려울 것으로 보인다(재지 않음). 메뉴가 늘어 한 줄을 넘기 전에 서랍 메뉴나 하단 탭을 따로 정한다.
