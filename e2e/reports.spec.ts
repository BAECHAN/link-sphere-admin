import { expect, type Page } from '@playwright/test';

import { expectAccessible } from './accessibility';
import { fakeServer, makeAppeal, makePosts, makeReport, minutesAgo } from './server';
import { test } from './test';

const cards = (page: Page) => page.getByRole('article');
const cardOf = (page: Page, title: string) =>
  cards(page).filter({ has: page.getByText(title, { exact: true }) });
const tab = (page: Page, name: string) =>
  page.getByRole('group', { name: '신고 상태' }).getByRole('button', { name });
const status = (page: Page) => page.getByRole('main').getByRole('status').first();
/** 글 관리에서 숨기거나 되돌리거나 지운 결과를 읽어 주는 칸 */
const postNotice = (page: Page) => page.getByRole('main').locator('p[aria-live=polite]');
/** 연 클릭이 이어져 눌리지 않게 창이 막는 시간을 지난다 */
const waitForClickGuard = (page: Page) => page.waitForTimeout(500);

const comment = (index: number) =>
  makeReport(index, {
    target: {
      type: 'COMMENT',
      authorNickname: '돌멩이',
      authorHiddenCommentCount: 1,
      content: { text: '연락처예요', imageUrls: ['https://img.example.com/uploads/1.webp'] },
      post: { id: '00000000-0000-0000-0001-000000000001', title: '달린 글', isHidden: false },
    },
  });

test('신고를 숨기는 것으로 처리한다', async ({ page }) => {
  const report = makeReport(1);

  report.reports.push({
    id: '00000000-0000-0000-0006-000000000099',
    reason: 'OTHER',
    detail: '로그인 화면이 떠요',
    createdAt: minutesAgo(10),
  });

  const { state } = await fakeServer(page, {
    signedIn: true,
    reports: [report, comment(2)],
    appeals: [makeAppeal(3)],
  });

  await page.goto('/reports');
  await expect(tab(page, '처리할 신고 2')).toHaveAttribute('aria-pressed', 'true');
  await expect(tab(page, '다시 봐 달라는 요청 1')).toBeVisible();

  const card = cardOf(page, '글 1');

  await expect(card).toContainText('2시간째 기다리는 중');
  await expect(card).toContainText('신고 2건');
  await expect(card).toContainText('탈퇴한 회원');
  await expect(card).toContainText('기타 · “로그인 화면이 떠요”');
  await expect(card).toContainText('글쓴이: 숨긴 적 없음');
  await expectAccessible(page);

  await card.getByRole('button', { name: '숨기기' }).click();

  const dialog = page.getByRole('dialog', { name: '이 글을 숨길까요?' });

  await expect(dialog).toContainText(
    '글쓴이만 볼 수 있게 되고, 신고 2건은 처리한 것으로 바뀌어요.'
  );
  await waitForClickGuard(page);
  await dialog.getByRole('button', { name: '숨기기' }).click();
  await expect(dialog).toContainText('숨기는 이유를 골라 주세요.');
  await expect(dialog.getByRole('radio', { name: '광고·도배' })).toBeFocused();

  await dialog.getByRole('radio', { name: '광고·도배' }).check();
  await expect(dialog).toContainText('운영 원칙에 맞지 않아 글을 숨겼어요');
  await dialog.getByRole('textbox', { name: /^메모/ }).fill(' 세 번째 올림 ');
  await expect(dialog).toContainText('7 / 500');
  await expectAccessible(page);
  await dialog.getByRole('button', { name: '숨기기' }).click();

  await expect(dialog).toHaveCount(0);
  await expect(card).toHaveCount(0);
  await expect(tab(page, '처리할 신고 1')).toBeVisible();
  await expect(status(page)).toHaveText('글을 숨겼어요.');
  await expect(page.getByRole('region', { name: '처리할 신고' })).toBeFocused();
  expect(state.moderated).toEqual([
    {
      request: `PUT /admin/post/${report.target.id}/hide`,
      body: { reason: 'SPAM', note: '세 번째 올림' },
    },
  ]);

  await tab(page, '처리한 신고 1').click();
  await expect(page).toHaveURL('/reports?tab=done');
  await expect(card).toContainText('숨긴 이유: 광고·도배 · 내 메모: 세 번째 올림');
  await expectAccessible(page);
});

test('불법촬영물을 고르면 숨기지 않고 완전히 지운다', async ({ page }) => {
  const report = comment(1);
  const { state } = await fakeServer(page, { signedIn: true, reports: [report] });

  await page.goto('/reports');
  await cards(page).getByRole('button', { name: '숨기기' }).click();
  await waitForClickGuard(page);
  await page.getByRole('radio', { name: '불법촬영물' }).check();

  const dialog = page.getByRole('dialog', { name: '이 댓글을 완전히 지울까요?' });

  await expect(dialog.getByRole('status')).toHaveText(
    '숨기지 않고 완전히 지워요. 되돌릴 수 없어요.'
  );
  await expect(dialog).toContainText('불법촬영물로 확인돼 댓글을 완전히 지웠어요');
  await expect(dialog.getByRole('textbox')).toHaveCount(0);
  await expectAccessible(page);
  await dialog.getByRole('button', { name: '완전히 지우기' }).click();

  await expect(page.getByText('처리할 신고가 없어요.')).toBeVisible();
  await expect(status(page)).toHaveText('댓글을 완전히 지웠어요.');
  expect(state.moderated).toEqual([{ request: `DELETE /admin/comment/${report.target.id}` }]);
});

test('문제없음은 알림을 받을 회원 수를 보이고 화면에서 본 신고만 닫는다', async ({ page }) => {
  const report = comment(1);
  const { state } = await fakeServer(page, { signedIn: true, reports: [report] });

  await page.goto('/reports');
  await expect(cards(page).getByRole('link', { name: /^앞뒤 댓글 보기/ })).toHaveAttribute(
    'href',
    `https://linksphere.click/post/00000000-0000-0000-0001-000000000001#comment-${report.target.id}`
  );
  await expect(cards(page).getByRole('link', { name: /^사진 1장 보기/ })).toBeVisible();
  await expect(cards(page).getByRole('img')).toHaveCount(0);
  await cards(page).getByRole('button', { name: '문제없음' }).click();

  const dialog = page.getByRole('alertdialog', { name: '문제없다고 볼까요?' });

  await expect(dialog).toContainText('댓글은 그대로 두고, 신고한 회원 1명에게 알려요.');
  await expect(dialog.getByRole('button', { name: '취소' })).toBeFocused();
  await expectAccessible(page);
  await waitForClickGuard(page);
  await dialog.getByRole('button', { name: '문제없음' }).click();

  await expect(cards(page)).toHaveCount(0);
  await expect(status(page)).toHaveText('문제없음으로 처리했어요.');
  expect(state.moderated).toEqual([
    { request: 'POST /admin/report/dismissal', body: { reportIds: [report.reports[0]!.id] } },
  ]);
});

test('신고가 100건을 넘으면 서버가 받는 만큼씩 나눠 닫는다', async ({ page }) => {
  const report = makeReport(1);

  report.reports = Array.from({ length: 101 }, (_, index) => ({
    ...report.reports[0]!,
    id: `00000000-0000-0000-0006-${String(index + 1).padStart(12, '0')}`,
  }));

  const { state } = await fakeServer(page, { signedIn: true, reports: [report] });

  await page.goto('/reports');
  await cards(page).getByRole('button', { name: '문제없음' }).click();
  await waitForClickGuard(page);
  await page.getByRole('alertdialog').getByRole('button', { name: '문제없음' }).click();

  await expect(status(page)).toHaveText('문제없음으로 처리했어요.');

  const ids = report.reports.map(({ id }) => id);

  expect(state.moderated.map(({ body }) => body)).toEqual([
    { reportIds: ids.slice(0, 100) },
    { reportIds: ids.slice(100) },
  ]);
});

test('먼저 지워진 글의 신고는 확인만 한다', async ({ page }) => {
  const report = makeReport(1, { target: { exists: false } });
  const { state } = await fakeServer(page, { signedIn: true, reports: [report] });

  report.target.content = null;
  await page.goto('/reports');
  await expect(cards(page)).toContainText('글쓴이가 먼저 지운 글이에요.');
  await expect(cards(page).getByRole('button')).toHaveCount(1);
  await cards(page).getByRole('button', { name: '확인했어요' }).click();

  await expect(page.getByText('처리할 신고가 없어요.')).toBeVisible();
  await expect(status(page)).toHaveText('확인한 것으로 처리했어요.');
  await expect(page.getByRole('region', { name: '처리할 신고' })).toBeFocused();
  expect(state.moderated).toHaveLength(1);
});

test('다시 봐 달라는 요청에 답하거나 되돌린다', async ({ page }) => {
  const kept = makeAppeal(1, { note: '할인 링크만 올림' });
  const restored = makeAppeal(2);
  const { state } = await fakeServer(page, { signedIn: true, appeals: [kept, restored] });

  await page.goto('/reports?tab=appeals');

  const card = cardOf(page, '글 1');

  await expect(card).toContainText('할인 링크만 올림');
  await expect(card).toContainText('“써 보고 좋아서 올렸어요.”');
  await expect(card).toContainText('글쓴이: 이 글 말고 숨긴 적 없음');
  await expectAccessible(page);
  await card.getByRole('button', { name: '그대로 두기' }).click();

  const answer = page.getByRole('dialog', { name: '그대로 숨겨 둘까요?' });

  await waitForClickGuard(page);
  await answer.getByRole('button', { name: '그대로 두기' }).click();
  await expect(answer).toContainText('설명을 적어 주세요.');
  await answer.getByRole('textbox', { name: '설명' }).fill('할인 링크만 이어서 올렸어요.');
  await expectAccessible(page);
  await answer.getByRole('button', { name: '그대로 두기' }).click();
  await expect(card).toHaveCount(0);
  await expect(status(page)).toHaveText('그대로 두기로 했어요.');

  await cards(page).getByRole('button', { name: '다시 보이게 하기' }).click();

  const confirm = page.getByRole('alertdialog', { name: '다시 보이게 할까요?' });

  await expect(confirm).toContainText(
    '모두에게 다시 보이고 글쓴이에게 알려요. 숨겼다고 알린 회원이 있으면 함께 알려요.'
  );
  await waitForClickGuard(page);
  await confirm.getByRole('button', { name: '다시 보이게 하기' }).click();

  await expect(page.getByText('다시 봐 달라는 요청이 없어요.')).toBeVisible();
  await expect(status(page)).toHaveText('다시 보이게 했어요.');
  expect(state.moderated).toEqual([
    {
      request: `POST /admin/appeal/${kept.hideId}/rejection`,
      body: { answer: '할인 링크만 이어서 올렸어요.' },
    },
    { request: `DELETE /admin/post/${restored.target.id}/hide` },
  ]);
});

test('볼 수 없거나 지워진 요청 카드', async ({ page }) => {
  await fakeServer(page, {
    signedIn: true,
    appeals: [
      makeAppeal(1, { target: { isPrivate: true, content: null, authorNickname: null } }),
      makeAppeal(2, { target: { exists: false, content: null, createdAt: null } }),
    ],
  });
  await page.goto('/reports?tab=appeals');

  const [masked, gone] = [cards(page).nth(0), cards(page).nth(1)];

  await expect(masked).toContainText('다른 회원의 비공개 글');
  await expect(masked).not.toContainText('탈퇴한 회원');
  await masked.getByRole('button', { name: '다시 보이게 하기' }).click();
  await expect(page.getByRole('alertdialog')).toContainText('비공개 글이라 글쓴이에게만 알려요.');
  await page.goBack();
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  await expect(masked.getByRole('button', { name: '다시 보이게 하기' })).toBeFocused();

  await expect(gone).toContainText('이미 지워진 글이에요.');
  await gone.getByRole('button', { name: '확인했어요' }).click();
  await expect(cards(page)).toHaveCount(1);
});

test('처리한 신고는 결과와 지금 할 수 있는 일을 보인다', async ({ page }) => {
  const resolvedAt = minutesAgo(5);
  const { state } = await fakeServer(page, {
    signedIn: true,
    reports: [
      makeReport(1, {
        badge: 'HIDDEN',
        resolvedAt,
        target: { hide: { reason: 'FRAUD' } },
      }),
      makeReport(2, { badge: 'NO_VIOLATION', resolvedAt }),
      makeReport(3, { badge: 'RESTORED', resolvedAt }),
      makeReport(4, {
        badge: 'DELETED',
        resolvedAt,
        reportedContent: null,
        target: { exists: false, content: null },
      }),
    ],
  });

  await page.goto('/reports?tab=done');

  const [hidden, kept, deleted] = [0, 1, 3].map((index) => cards(page).nth(index));

  await expect(kept!).toContainText('문제없음');
  await expect(kept!.getByRole('button')).toHaveText(['숨기기']);
  await expect(deleted!).toContainText('완전히 지운 글이에요.');
  await expect(deleted!).not.toContainText('하늘');
  await expect(deleted!.getByRole('button')).toHaveCount(0);

  await kept!.getByRole('button', { name: '숨기기' }).click();
  await expect(page.getByRole('dialog')).toContainText(
    '글쓴이만 볼 수 있게 돼요. 처리 전인 신고가 있으면 함께 처리한 것으로 바뀌어요.'
  );
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await hidden!.getByRole('button', { name: '메뉴' }).click();
  await page.getByRole('menuitem', { name: '완전히 지우기' }).click();

  const dialog = page.getByRole('alertdialog', { name: '완전히 지울까요?' });

  await expect(dialog).toContainText(
    '불법촬영물일 때만 지워요. 되돌릴 수 없고, 글쓴이와 신고한 회원에게 알려요.'
  );
  await waitForClickGuard(page);
  await dialog.getByRole('button', { name: '완전히 지우기' }).click();
  await expect(status(page)).toHaveText('글을 완전히 지웠어요.');
  await expect(page.getByRole('region', { name: '처리한 신고' })).toBeFocused();
  expect(state.moderated).toHaveLength(1);
});

test('신고한 뒤에 바뀐 글은 신고할 때와 지금을 함께 보인다', async ({ page }) => {
  await fakeServer(page, {
    signedIn: true,
    reports: [
      makeReport(1, {
        reportedContent: { title: '예전 제목', url: 'https://old.example.com', imageUrls: [] },
      }),
    ],
  });
  await page.goto('/reports');

  await expect(cards(page).getByRole('definition')).toHaveText([/예전 제목/, /글 1/]);
  await expectAccessible(page);
});

test('실패하면 이유를 알리고 적던 것을 남긴다', async ({ page }) => {
  const { state } = await fakeServer(page, {
    signedIn: true,
    reports: [makeReport(1)],
    appeals: [makeAppeal(2)],
  });

  await page.goto('/reports');
  state.moderationFailure = 'POST_NOT_FOUND';
  await cards(page).getByRole('button', { name: '숨기기' }).click();

  const dialog = page.getByRole('dialog');

  await waitForClickGuard(page);
  await dialog.getByRole('radio', { name: '음란물' }).check();
  await dialog.getByRole('textbox').fill('메모');
  await dialog.getByRole('button', { name: '숨기기' }).click();
  await expect(dialog.getByRole('alert')).toHaveText('이미 지워진 글이에요.');
  await expect(dialog.getByRole('textbox')).toHaveValue('메모');
  await dialog.getByRole('button', { name: '취소' }).click();

  await tab(page, '다시 봐 달라는 요청').click();
  state.moderationFailure = 'APPEAL_NOT_PENDING';
  await cards(page).getByRole('button', { name: '다시 보이게 하기' }).click();
  await waitForClickGuard(page);
  await page.getByRole('alertdialog').getByRole('button', { name: '다시 보이게 하기' }).click();
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  await expect(page.getByText('이미 답한 요청이에요. 새로고침해 주세요.')).toBeVisible();
  await expect(cards(page)).toHaveCount(1);
});

test('창으로 돌아와도 목록은 새로고침할 때만 다시 받는다', async ({ page }) => {
  const { state } = await fakeServer(page, { signedIn: true, reports: [makeReport(1)] });

  await page.goto('/reports');
  await expect(cards(page)).toHaveCount(1);
  expect(state.reportViews).toBe(1);

  state.reports = [...state.reports, makeReport(2)];
  await page.evaluate(() =>
    document.dispatchEvent(new Event('visibilitychange', { bubbles: true }))
  );
  await expect(tab(page, '처리할 신고 2')).toBeVisible();
  await expect(cards(page)).toHaveCount(1);
  expect(state.reportViews).toBe(1);

  await page.getByRole('button', { name: '새로고침' }).click();
  await expect(cards(page)).toHaveCount(2);
  expect(state.reportViews).toBe(2);
});

test('마지막 쪽의 카드를 모두 처리하면 앞 쪽으로 옮긴다', async ({ page }) => {
  await fakeServer(page, {
    signedIn: true,
    reports: Array.from({ length: 11 }, (_, index) =>
      makeReport(index + 1, { target: { exists: false } })
    ),
  });
  await page.goto('/reports');
  await expect(cards(page)).toHaveCount(10);
  await page.getByRole('button', { name: '다음 쪽' }).click();
  await expect(page).toHaveURL('/reports?page=2');
  await expect(cards(page)).toHaveCount(1);

  await cards(page).getByRole('button', { name: '확인했어요' }).click();
  await expect(page).toHaveURL('/reports');
  await expect(cards(page)).toHaveCount(10);
  await expect(page.getByRole('region', { name: '처리할 신고' })).toBeFocused();
});

test('목록을 받지 못하면 알리고 다시 시도하게 한다', async ({ page }) => {
  await fakeServer(page, { signedIn: true, reports: [makeReport(1)] });
  await page.route('**/api/admin/report?*', (route) => route.fulfill({ status: 500, json: {} }));
  await page.goto('/reports');
  await expect(page.getByText('목록을 불러오지 못했어요.')).toBeVisible({ timeout: 15_000 });

  await page.unroute('**/api/admin/report?*');
  await page.getByRole('button', { name: '다시 시도' }).click();
  await expect(cards(page)).toHaveCount(1);
});

for (const width of [320, 393, 768, 1024, 1280]) {
  test(`긴 글자가 있어도 옆으로 넘치지 않는다: ${width}px`, async ({ page }) => {
    const long = 'a'.repeat(200);

    await page.setViewportSize({ width, height: 800 });
    await fakeServer(page, {
      signedIn: true,
      reports: [
        makeReport(1, {
          target: {
            authorNickname: '가'.repeat(20),
            content: {
              title: long,
              text: long,
              url: `https://${'b'.repeat(60)}.com`,
              imageUrls: [],
            },
          },
          reports: [
            {
              id: '1',
              reporterNickname: '나'.repeat(20),
              reason: 'OTHER',
              detail: long,
              createdAt: minutesAgo(1),
            },
          ],
        }),
        makeReport(2, { target: { type: 'COMMENT', content: { text: long, imageUrls: [] } } }),
      ],
    });
    await page.goto('/reports');
    await expect(cards(page)).toHaveCount(2);

    const overflow = () =>
      page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

    expect(await overflow()).toBeLessThanOrEqual(0);
    await cards(page).first().getByRole('button', { name: '숨기기' }).click();
    await waitForClickGuard(page);
    await page.getByRole('radio', { name: '욕설·괴롭힘·혐오' }).check();

    const dialog = (await page.getByRole('dialog').boundingBox())!;

    expect(dialog.x).toBeGreaterThanOrEqual(0);
    expect(dialog.x + dialog.width).toBeLessThanOrEqual(width);
    await expect(page.getByRole('dialog').getByRole('button', { name: '숨기기' })).toBeInViewport({
      ratio: 1,
    });
  });
}

test.describe('글 관리의 메뉴', () => {
  const [visible, hidden, masked, hiddenMasked] = makePosts(4);
  const secret = { title: null, url: null, nickname: null, isPrivate: true } as const;
  const posts = [
    visible!,
    { ...hidden!, hiddenReason: 'SPAM' as const },
    { ...masked!, ...secret },
    { ...hiddenMasked!, ...secret, hiddenReason: 'SEXUAL' as const },
  ];
  const row = (page: Page, index: number) =>
    page.getByRole('table', { name: '글 목록' }).getByRole('row').nth(index);

  test('숨기고 되돌려도 글이 골라지지 않고, 초점은 메뉴 버튼으로 돌아온다', async ({ page }) => {
    const { state } = await fakeServer(page, { signedIn: true, posts });

    await page.goto('/posts');
    await expect(row(page, 2)).toContainText('숨긴 글(광고·도배)');
    await expect(row(page, 3).getByRole('button', { name: /메뉴$/ })).toHaveCount(0);
    await expect(row(page, 4)).toContainText('숨긴 글(음란물)');
    await expectAccessible(page);

    const menu = page.getByRole('button', { name: '글 1 메뉴' });

    await menu.click();
    await expect(page.getByRole('menuitem')).toHaveText(['숨기기']);
    await page.getByRole('menuitem', { name: '숨기기' }).click();

    const dialog = page.getByRole('dialog', { name: '이 글을 숨길까요?' });

    await waitForClickGuard(page);
    await dialog.getByRole('radio', { name: '권리 침해 요청' }).check();
    await dialog.getByRole('button', { name: '숨기기' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(row(page, 1)).toContainText('숨긴 글(권리 침해 요청)');
    await expect(postNotice(page)).toHaveText('글을 숨겼어요.');
    await expect(menu).toBeFocused();
    await expect(page.getByRole('group', { name: '고른 글' })).toHaveCount(0);

    await page.getByRole('button', { name: '비공개 글 메뉴' }).click();
    await expect(page.getByRole('menuitem')).toHaveText(['다시 보이게 하기']);
    await page.getByRole('menuitem').click();
    await expect(page.getByRole('alertdialog')).toContainText('비공개 글이라 글쓴이에게만 알려요.');
    await waitForClickGuard(page);
    await page.getByRole('alertdialog').getByRole('button', { name: '다시 보이게 하기' }).click();
    await expect(row(page, 4)).not.toContainText('숨긴 글');
    expect(state.moderated.map(({ request }) => request)).toEqual([
      `PUT /admin/post/${visible!.id}/hide`,
      `DELETE /admin/post/${hiddenMasked!.id}/hide`,
    ]);
  });

  test('완전히 지우면 줄이 사라지고 초점은 제목으로 간다', async ({ page }) => {
    await fakeServer(page, { signedIn: true, posts });
    await page.goto('/posts');
    await page.getByRole('button', { name: '글 2 메뉴' }).click();
    await page.getByRole('menuitem', { name: '완전히 지우기' }).click();

    const dialog = page.getByRole('alertdialog', { name: '완전히 지울까요?' });

    await expect(dialog).toContainText(
      '불법촬영물일 때만 지워요. 되돌릴 수 없고, 글쓴이에게 알려요. 숨겼다고 알린 회원이 있으면 함께 알려요.'
    );
    await waitForClickGuard(page);
    await dialog.getByRole('button', { name: '완전히 지우기' }).click();
    await expect(page.getByText('글 2', { exact: true })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: '글 관리' })).toBeFocused();
    await expect(postNotice(page)).toHaveText('글을 완전히 지웠어요.');
  });

  const deletePost = async (page: Page, title: string) => {
    await page.getByRole('button', { name: `${title} 메뉴`, exact: true }).click();
    await page.getByRole('menuitem', { name: '완전히 지우기' }).click();
    await waitForClickGuard(page);
    await page.getByRole('alertdialog').getByRole('button', { name: '완전히 지우기' }).click();
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
  };

  test('검색해서 찾은 글을 지우면 결과 수도 함께 줄어든다', async ({ page }) => {
    await fakeServer(page, {
      signedIn: true,
      posts: makePosts(2).map((post) => ({
        ...post,
        title: `찾는 ${post.title}`,
        hiddenReason: 'SPAM' as const,
      })),
    });
    await page.goto('/posts?q=찾는');
    await expect(page.getByText('검색 결과 2건')).toBeVisible();

    await deletePost(page, '찾는 글 1');
    await expect(page.getByText('검색 결과 1건')).toBeVisible();

    await deletePost(page, '찾는 글 2');
    await expect(page.getByText('검색 결과 0건')).toBeVisible();
    await expect(page.getByText('찾는 글이 없어요.')).toBeVisible();
    await expect(postNotice(page)).toHaveText('글을 완전히 지웠어요.');
    await expect(page.getByRole('heading', { name: '글 관리' })).toBeFocused();
  });

  test('마지막 쪽에 하나 남은 글을 지우면 앞 쪽을 보인다', async ({ page }) => {
    await fakeServer(page, {
      signedIn: true,
      posts: makePosts(11).map((post) => ({ ...post, hiddenReason: 'SPAM' as const })),
    });
    await page.goto('/posts?page=2');
    await deletePost(page, '글 11');

    await expect(page.getByText('글 1', { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: '글 관리' })).toBeFocused();
  });
});
