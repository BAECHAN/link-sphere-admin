import { expect, type Page } from '@playwright/test';

import { expectAccessible } from './accessibility';
import { fakeServer, makePosts, type Post } from './server';
import { test } from './test';

const tab = (page: Page, name: RegExp) =>
  page.getByRole('group', { name: '묶음' }).getByRole('button', { name });
const chip = (page: Page, name: RegExp) =>
  page.getByRole('group', { name: '상태' }).getByRole('button', { name });
const rows = (page: Page) => page.getByRole('row').filter({ has: page.getByRole('cell') });
const row = (page: Page, title: string) =>
  rows(page).filter({ has: page.getByText(title, { exact: true }) });
const pageButton = (page: Page, name: string) =>
  page.getByRole('navigation', { name: '쪽 이동' }).getByRole('button', { name });
const selected = (page: Page) => page.getByRole('group', { name: '고른 글' });
const notices = (page: Page) => page.locator('[data-sonner-toast]');
const searchBox = (page: Page) => page.getByRole('textbox', { name: '글 검색' });
const historyButton = (page: Page, title: string) =>
  row(page, title).getByRole('button', { name: /^기록 \d+건$/ });
const sortButton = (page: Page, name: string) =>
  page.getByRole('columnheader', { name }).getByRole('button', { name });
const sortMenu = (page: Page) => page.getByRole('combobox', { name: '정렬' });
const pageSizeMenu = (page: Page) => page.getByRole('combobox', { name: '한 쪽에 볼 글 수' });
const choosePageSize = async (page: Page, size: 10 | 50) => {
  const option = page.getByRole('option', { name: `${size}개씩 보기` });

  // 부품이 닫은 직후 0.4초 동안은 다시 열지 않는다
  await expect(async () => {
    await pageSizeMenu(page).click();
    await expect(option).toBeVisible({ timeout: 300 });
  }).toPass();
  await option.click();
  await expect(pageSizeMenu(page)).toHaveText(`${size}개씩 보기`);
};
const histories = (page: Page) => page.getByRole('list', { name: '분석 기록' });

const UPLOAD_FAILED: Post['analysisLogs'][number] = {
  status: 'FAILED',
  reason: 'AI_QUOTA_EXCEEDED',
  trigger: 'UPLOAD',
  requestedAt: '2026-12-20T00:05:00Z',
};
const EDIT_STALLED: Post['analysisLogs'][number] = {
  status: 'STALLED',
  trigger: 'EDIT',
  requestedAt: '2026-12-21T00:05:00Z',
};
const withLogs = (posts: Post[], analysisLogs: Post['analysisLogs']) =>
  posts.map((post) => ({ ...post, analysisLogs, requestedAt: analysisLogs[0]?.requestedAt }));

test('맡긴 글은 걸러 보던 자리에서 처리 중을 거쳐 결과로 바뀐다', async ({ page }) => {
  await page.clock.install();

  const server = await fakeServer(page, {
    signedIn: true,
    posts: makePosts(4, ['FAILED', 'NOT_ANALYZED']),
  });

  await page.goto('/posts?tab=retryable&status=FAILED');
  await expect(chip(page, /^분석 실패 2$/)).toHaveAttribute('aria-pressed', 'true');
  await expect(rows(page)).toHaveCount(2);

  const firstRow = await rows(page).first().boundingBox();

  await page.getByRole('checkbox', { name: '이 쪽의 글 모두 고르기' }).click();
  await expect(selected(page)).toContainText('2건 골랐어요');
  // 막대가 나타나도 표가 밀리지 않는다
  expect(await rows(page).first().boundingBox()).toEqual(firstRow);
  await expectAccessible(page);

  await page.getByRole('button', { name: '다시 분석하기' }).click();
  // 줄이 바뀌는 것으로 충분해 알림은 띄우지 않고, 화면 읽기 프로그램에만 알린다
  await expect(page.getByRole('status')).toHaveText('2건을 다시 분석하고 있어요.');
  await expect(notices(page)).toHaveCount(0);
  await expect(row(page, '글 1')).toContainText('처리 중');
  await expect(row(page, '글 3')).toContainText('처리 중');
  await expect(row(page, '글 3').getByRole('checkbox')).toHaveCount(0);
  await expect(tab(page, /^재분석 불가 2$/)).toBeVisible();
  await expect(selected(page)).toHaveCount(0);
  expect(server.state.retried).toEqual([[server.state.posts[0]?.id, server.state.posts[2]?.id]]);

  server.updatePost('글 1', { status: 'COMPLETED', hasSummary: true });
  await page.clock.runFor(5_000);
  await expect(row(page, '글 1')).toContainText('이 화면에서 분석했어요');
  await expect(row(page, '글 3')).toContainText('처리 중');
  await expect(tab(page, /^분석 완료 1$/)).toBeVisible();

  server.updatePost('글 3', {
    status: 'INSUFFICIENT_CONTENT',
    reason: 'CONTENT_TOO_SHORT',
    contentLength: 26,
  });
  await page.clock.runFor(5_000);
  await expect(row(page, '글 3')).toContainText('글자가 26자뿐이에요');

  // 모두 끝났으니 더 확인하지 않는다
  const checksAgain = page.waitForRequest('**/api/admin/post?**', { timeout: 1_000 }).then(
    () => true,
    () => false
  );

  await page.clock.runFor(10_000);
  expect(await checksAgain).toBe(false);

  // 새로고침하면 조건에 맞는 글만 남는다
  await page.getByRole('button', { name: '새로고침' }).click();
  await expect(page.getByText('분석 실패 상태인 글이 없어요.')).toBeVisible();
});

test('맡긴 뒤 다음 쪽으로 가도 글을 건너뛰지 않고, 새로고침하면 맡긴 글이 빠진다', async ({
  page,
}) => {
  await fakeServer(page, { signedIn: true, posts: makePosts(23) });
  await page.goto('/posts?tab=retryable');
  await page.getByRole('checkbox', { name: '이 쪽의 글 모두 고르기' }).click();
  await page.getByRole('button', { name: '다시 분석하기' }).click();
  await expect(row(page, '글 10')).toContainText('처리 중');

  await pageButton(page, '다음 쪽').click();
  await expect(page).toHaveURL('/posts?tab=retryable&page=2');
  await expect(row(page, '글 11')).toBeVisible();
  await expect(row(page, '글 20')).toBeVisible();

  // 앞쪽으로 돌아가면 맡긴 글이 그대로 있다
  await page.goBack();
  await expect(row(page, '글 1')).toContainText('처리 중');
  await expect(row(page, '글 10')).toContainText('처리 중');

  await pageButton(page, '3 쪽').click();
  await expect(rows(page)).toHaveCount(3);
  await expect(row(page, '글 23')).toBeVisible();

  // 목록을 새로 열어 13건이 남았다. 3쪽은 없어져 마지막 쪽을 보여 준다
  await page.getByRole('button', { name: '새로고침' }).click();
  await expect(page).toHaveURL('/posts?tab=retryable&page=2');
  await expect(row(page, '글 21')).toBeVisible();
  await expect(rows(page)).toHaveCount(3);
  await pageButton(page, '이전 쪽').click();
  await expect(row(page, '글 11')).toBeVisible();
  await expect(row(page, '글 1')).toHaveCount(0);
});

test('다른 탭에 다녀오면 상태가 바뀐 글은 목록에서 빠진다', async ({ page }) => {
  await fakeServer(page, { signedIn: true, posts: makePosts(2) });
  await page.goto('/posts?tab=retryable');
  await page.getByRole('checkbox', { name: '글 1' }).click();
  await page.getByRole('button', { name: '다시 분석하기' }).click();
  await expect(row(page, '글 1')).toContainText('처리 중');

  await tab(page, /^재분석 불가 1$/).click();
  await expect(row(page, '글 2')).toHaveCount(0);
  await expect(row(page, '글 1')).toBeVisible();

  await tab(page, /^재분석 가능 1$/).click();
  await expect(row(page, '글 2')).toBeVisible();
  await expect(row(page, '글 1')).toHaveCount(0);
});

test('다시 돌려도 링크를 못 연 글은 보류 탭에 모이고, 거기서 또 돌릴 수 있다', async ({ page }) => {
  await page.clock.install();

  const server = await fakeServer(page, { signedIn: true, posts: makePosts(2) });

  await page.goto('/posts?tab=retryable');
  await page.getByRole('checkbox', { name: '글 1' }).click();
  await page.getByRole('button', { name: '다시 분석하기' }).click();
  await expect(row(page, '글 1')).toContainText('처리 중');

  server.updatePost('글 1', { status: 'UNREACHABLE', reason: 'SITE_BLOCKED' });
  await page.clock.runFor(5_000);
  await expect(row(page, '글 1')).toContainText('접속 실패');
  await expect(tab(page, /^재분석 가능 1$/)).toBeVisible();

  await tab(page, /^재분석 보류 1$/).click();
  await expect(page).toHaveURL('/posts?tab=held');
  await expect(rows(page)).toHaveCount(1);
  await expect(row(page, '글 1')).toContainText('사이트가 접속을 막았어요');
  await expectAccessible(page);

  await page.getByRole('checkbox', { name: '글 1' }).click();
  await page.getByRole('button', { name: '다시 분석하기' }).click();
  await expect(row(page, '글 1')).toContainText('처리 중');
  expect(server.state.retried).toHaveLength(2);

  server.updatePost('글 1', { status: 'COMPLETED', reason: null, hasSummary: true });
  await page.clock.runFor(5_000);
  await expect(tab(page, /^재분석 보류 0$/)).toBeVisible();
  await expect(tab(page, /^분석 완료 1$/)).toBeVisible();
});

test('돌릴 수 없는 글에는 체크박스가 없고 링크는 열린다', async ({ page, context }) => {
  await fakeServer(page, {
    signedIn: true,
    posts: makePosts(4, ['PROCESSING', 'INSUFFICIENT_CONTENT', 'COMPLETED', 'FAILED']),
  });
  await context.route('https://blog.example.com/**', (route) => route.fulfill({ body: '' }));
  await page.goto('/posts');
  await expect(tab(page, /^전체 4$/)).toHaveAttribute('aria-pressed', 'true');
  await expectAccessible(page);

  for (const title of ['글 1', '글 2', '글 3']) {
    await expect(row(page, title).getByRole('checkbox')).toHaveCount(0);
    await row(page, title).click({ position: { x: 4, y: 4 } });
  }

  await expect(selected(page)).toHaveCount(0);

  const opened = page.waitForEvent('popup');

  await row(page, '글 3').getByRole('link').click();
  expect((await opened).url()).toBe('https://blog.example.com/3');

  await page.getByRole('checkbox', { name: '이 쪽의 글 모두 고르기' }).click();
  await expect(selected(page)).toContainText('1건 골랐어요');

  // 고를 글이 하나도 없으면 한꺼번에 고르는 체크박스도 없다
  await tab(page, /^재분석 불가 2$/).click();
  await expect(rows(page)).toHaveCount(2);
  await expect(page.getByRole('checkbox')).toHaveCount(0);
  await expectAccessible(page);
});

test('줄의 빈 곳을 눌러도 골라지고, 링크는 고르지 않고 열린다', async ({ page, context }) => {
  await fakeServer(page, { signedIn: true, posts: makePosts(2) });
  await context.route('https://blog.example.com/**', (route) => route.fulfill({ body: '' }));
  await page.goto('/posts');

  await rows(page)
    .first()
    .click({ position: { x: 4, y: 4 } });
  await expect(page.getByRole('checkbox', { name: '글 1' })).toBeChecked();

  const opened = page.waitForEvent('popup');

  await rows(page).last().getByRole('link').click();
  expect((await opened).url()).toBe('https://blog.example.com/2');
  await expect(page.getByRole('checkbox', { name: '글 2' })).not.toBeChecked();
});

test('맡긴 뒤 바로 이어서 고르고 맡길 수 있다', async ({ page }) => {
  const server = await fakeServer(page, { signedIn: true, posts: makePosts(3) });

  await page.goto('/posts');

  for (const name of ['글 1', '글 2']) {
    await page.getByRole('checkbox', { name }).click();
    await page.getByRole('button', { name: '다시 분석하기' }).click({ timeout: 2_000 });
    await expect(page.getByRole('status')).toHaveText('1건을 다시 분석하고 있어요.');
    await expect(selected(page)).toHaveCount(0);
  }

  expect(server.state.retried).toHaveLength(2);

  // 골랐다가 취소해도 앞서 맡긴 결과를 다시 읽어 주지 않는다
  await page.getByRole('checkbox', { name: '글 3' }).click();
  await expect(page.getByRole('status')).toHaveText('1건 골랐어요');
  await page.getByRole('button', { name: '고르기 취소' }).click();
  await expect(page.getByRole('status')).toHaveText('');
});

test('쪽을 옮기면 주소에 남고 골라 둔 글은 풀린다', async ({ page }) => {
  await fakeServer(page, { signedIn: true, posts: makePosts(23) });
  await page.goto('/posts');
  await expect(rows(page)).toHaveCount(10);
  await page.getByRole('checkbox', { name: '이 쪽의 글 모두 고르기' }).click();
  await expect(selected(page)).toContainText('10건 골랐어요');

  // 폰에서는 막대가 화면 아래에 붙는다. 끝까지 내리면 막대와 쪽 번호를 모두 누를 수 있다
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect(page.getByRole('button', { name: '다시 분석하기' })).toBeInViewport({ ratio: 1 });
  await pageButton(page, '다음 쪽').click({ timeout: 3_000 });
  await expect(page).toHaveURL('/posts?page=2');
  await expect(row(page, '글 11')).toBeVisible();
  await expect(selected(page)).toHaveCount(0);

  // 돌아와도 골라 둔 것이 되살아나지 않는다
  await page.goBack();
  await expect(page).toHaveURL('/posts');
  await expect(page.getByRole('checkbox', { name: '글 1', exact: true })).not.toBeChecked();
  await expect(selected(page)).toHaveCount(0);

  await pageButton(page, '3 쪽').click();
  await expect(rows(page)).toHaveCount(3);
  await expect(pageButton(page, '3 쪽')).toHaveAttribute('aria-current', 'page');
  await expect(pageButton(page, '다음 쪽')).toHaveAttribute('aria-disabled', 'true');
  await expectAccessible(page);

  await page.reload();
  await expect(row(page, '글 23')).toBeVisible();

  // 없는 쪽이면 마지막 쪽을 보여 준다
  await page.goto('/posts?page=99');
  await expect(page).toHaveURL('/posts?page=3');
  await expect(rows(page)).toHaveCount(3);
});

test('쪽 번호는 넓은 화면에서 11칸, 좁은 화면에서 7칸이고 화면 밖으로 넘치지 않는다', async ({
  page,
}) => {
  await fakeServer(page, { signedIn: true, posts: makePosts(1_200) });

  const nav = page.getByRole('navigation', { name: '쪽 이동' });

  for (const [width, slots] of [
    [320, 7],
    [393, 7],
    [768, 7],
    [1023, 7],
    [1024, 11],
    [1280, 11],
  ] as const) {
    await page.setViewportSize({ width, height: 900 });

    for (const current of [1, 60, 120]) {
      await page.goto(`/posts?page=${current}`);
      await expect(pageButton(page, `${current} 쪽`)).toHaveAttribute('aria-current', 'page');
      // 줄임표는 버튼이 아니다. 앞뒤 화살표 두 개를 더한다
      await expect(nav.getByRole('button')).toHaveCount(slots + 2 - (current === 60 ? 2 : 1));

      await nav.scrollIntoViewIfNeeded();
      await expect(pageButton(page, '이전 쪽')).toBeInViewport({ ratio: 1 });
      await expect(pageButton(page, '다음 쪽')).toBeInViewport({ ratio: 1 });
    }
  }
});

test('키보드로 쪽 번호를 누르면 번호 줄이 바뀌어도 초점이 그 번호에 남는다', async ({ page }) => {
  await fakeServer(page, { signedIn: true, posts: makePosts(200) });
  await page.goto('/posts');
  await pageButton(page, '5 쪽').focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL('/posts?page=5');
  await expect(row(page, '글 41')).toBeVisible();
  await expect(pageButton(page, '5 쪽')).toHaveAttribute('aria-current', 'page');
  await expect(pageButton(page, '5 쪽')).toBeFocused();
});

test('탭과 상태를 고르면 주소에 남아 뒤로 가기와 새로고침에도 이어진다', async ({ page }) => {
  await fakeServer(page, {
    signedIn: true,
    posts: makePosts(12, ['FAILED', 'STALLED', 'COMPLETED']),
  });
  await page.goto('/posts?page=2');
  await expect(rows(page)).toHaveCount(2);

  // 탭을 옮기면 첫 쪽부터 본다
  await tab(page, /^재분석 가능 8$/).click();
  await expect(page).toHaveURL('/posts?tab=retryable');
  await expect(rows(page)).toHaveCount(8);

  await chip(page, /^멈춤 4$/).click();
  await expect(page).toHaveURL('/posts?tab=retryable&status=STALLED');
  await expect(rows(page)).toHaveCount(4);

  await page.reload();
  await expect(chip(page, /^멈춤 4$/)).toHaveAttribute('aria-pressed', 'true');
  await expect(rows(page)).toHaveCount(4);

  // 켜진 칩을 다시 누르면 그 탭을 모두 본다
  await chip(page, /^멈춤 4$/).click();
  await expect(rows(page)).toHaveCount(8);

  await page.goBack();
  await expect(rows(page)).toHaveCount(4);
  await page.goBack();
  await expect(rows(page)).toHaveCount(8);

  // 상태가 하나뿐인 탭에는 고를 것이 없다
  await tab(page, /^분석 완료 4$/).click();
  await expect(rows(page)).toHaveCount(4);
  await expect(page.getByRole('group', { name: '상태' })).toHaveCount(0);
});

test('검색하면 요약이 잘된 글까지 찾고, 지우면 목록으로 돌아온다', async ({ page }) => {
  const server = await fakeServer(page, {
    signedIn: true,
    posts: makePosts(3, ['FAILED', 'SUMMARIZED_ON_UPLOAD']),
  });

  await page.goto('/posts');
  await expect(rows(page)).toHaveCount(2);

  await searchBox(page).fill('글 2');
  // Enter를 누르기 전에는 찾지 않는다
  await expect(rows(page)).toHaveCount(2);
  expect(server.state.listed.some((params) => params.has('query'))).toBe(false);

  await searchBox(page).press('Enter');
  await expect(page).toHaveURL(/\/posts\?q=/);
  await expect(page.getByRole('status').filter({ hasText: '검색 결과 1건' })).toBeVisible();
  await expect(row(page, '글 2')).toContainText('글을 올릴 때 요약됐어요');
  await expect(page.getByRole('group', { name: '묶음' })).toHaveCount(0);
  await expectAccessible(page);

  await page.reload();
  await expect(searchBox(page)).toHaveValue('글 2');
  await expect(row(page, '글 2')).toBeVisible();

  // 뒤로 가면 입력칸도 따라 바뀐다
  await page.goBack();
  await expect(page).toHaveURL('/posts');
  await expect(searchBox(page)).toHaveValue('');
  await expect(tab(page, /^전체 2$/)).toBeVisible();

  await searchBox(page).fill('없는 글');
  await searchBox(page).press('Enter');
  await expect(page.getByText('찾는 글이 없어요.')).toBeVisible();
  await page.getByRole('search').getByRole('button').click();
  await expect(page).toHaveURL('/posts');
  await expect(rows(page)).toHaveCount(2);
});

test('비공개 글은 글 주소로 찾아지고 제목과 닉네임을 가린다', async ({ page }) => {
  const [post] = makePosts(1);

  await fakeServer(page, {
    signedIn: true,
    posts: post ? [{ ...post, title: null, url: null, nickname: null, isPrivate: true }] : [],
  });
  await page.goto('/posts');
  await searchBox(page).fill(`https://linksphere.click/post/${post?.id}`);
  await searchBox(page).press('Enter');
  await expect(page.getByText('검색 결과 1건')).toBeVisible();
  await expect(page.getByRole('checkbox', { name: '다른 회원의 비공개 글' })).toBeEnabled();
  await expect(rows(page).getByRole('link')).toHaveCount(0);
  await expect(rows(page)).not.toContainText('탈퇴한 회원');
});

test('키보드만으로 찾고, 고르고, 맡긴다', async ({ page }) => {
  const server = await fakeServer(page, { signedIn: true, posts: makePosts(2) });

  await page.goto('/posts');
  await searchBox(page).focus();
  await page.keyboard.type('글 1');
  await page.keyboard.press('Enter');
  await expect(rows(page)).toHaveCount(1);

  await page.getByRole('checkbox', { name: '글 1' }).focus();
  await page.keyboard.press('Space');
  await expect(selected(page)).toContainText('1건 골랐어요');
  await page.getByRole('button', { name: '다시 분석하기' }).focus();
  await page.keyboard.press('Enter');
  await expect(row(page, '글 1')).toContainText('처리 중');
  await expect(page.getByRole('table')).toBeFocused();
  expect(server.state.retried).toHaveLength(1);
});

test('좁은 폰에서도 탭이 화면 밖으로 나가지 않는다', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await fakeServer(page, { signedIn: true, posts: makePosts(120) });
  await page.goto('/posts');

  await expect(tab(page, /^재분석 가능 120$/)).toBeInViewport({ ratio: 1 });
  await expect(tab(page, /^분석 완료 0$/)).toBeInViewport({ ratio: 1 });
});

test('표는 어느 폭에서도 화면 밖으로 넘치지 않고 제목이 보인다', async ({ page }) => {
  await fakeServer(page, { signedIn: true, posts: withLogs(makePosts(3), [UPLOAD_FAILED]) });
  await page.goto('/posts');
  await expect(rows(page)).toHaveCount(3);
  await historyButton(page, '글 3').click();

  for (const width of [320, 393, 768, 850, 1023, 1024, 1280]) {
    await page.setViewportSize({ width, height: 900 });

    const [documentWidth, titleWidth] = await page.evaluate(() => [
      document.documentElement.scrollWidth,
      document.querySelector('tbody label')?.getBoundingClientRect().width,
    ]);

    expect.soft(documentWidth, `${width}px에서 문서의 폭`).toBeLessThanOrEqual(width);
    expect.soft(titleWidth, `${width}px에서 제목의 폭`).toBeGreaterThanOrEqual(150);
    // 칸이 다 들어가는 폭부터 상태와 날짜를 칸으로 나눈다
    await expect
      .soft(page.getByRole('columnheader', { name: '올린 날' }))
      .toBeVisible({ visible: width >= 1024 });
    // 펼친 기록은 어느 폭에서든 하나만 보인다
    await expect.soft(histories(page)).toHaveCount(1);
  }
});

test('메뉴가 위에 있는 좁은 화면에서도 고른 글의 버튼을 누를 수 있다', async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 900 });
  await fakeServer(page, { signedIn: true, posts: makePosts(3) });
  await page.goto('/posts');
  await page.getByRole('checkbox', { name: '글 1' }).click();

  await expect(page.getByRole('button', { name: '고르기 취소' })).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('button', { name: '다시 분석하기' })).toBeInViewport({ ratio: 1 });
  await expectAccessible(page);
});

/** 페이지와 표가 저마다 창보다 얼마나 긴지. 0이면 스크롤이 없다 */
const overflow = (page: Page) =>
  page.evaluate(() => {
    const table = document.querySelector('table')?.parentElement;

    return {
      page: document.documentElement.scrollHeight - window.innerHeight,
      table: table ? table.scrollHeight - table.clientHeight : undefined,
    };
  });

test('맥북과 1080p 모니터에서는 글 10건과 쪽 번호가 스크롤 없이 모두 보인다', async ({ page }) => {
  // 기록이 있는 글은 "기록 N건"이 한 줄 더 붙는다
  await fakeServer(page, { signedIn: true, posts: withLogs(makePosts(120), [UPLOAD_FAILED]) });

  // 브라우저의 탭과 주소창을 뺀 크기다
  for (const [width, height] of [
    [1512, 829],
    [1920, 930],
  ] as const) {
    await page.setViewportSize({ width, height });

    // 상태 칩이 나오는 탭이 가장 길다
    for (const url of ['/posts', '/posts?tab=retryable']) {
      await page.goto(url);
      await expect(rows(page)).toHaveCount(10);
      await expect.soft(rows(page).last()).toBeInViewport({ ratio: 1 });
      await expect.soft(pageButton(page, '다음 쪽')).toBeInViewport({ ratio: 1 });
      expect.soft(await overflow(page), `${width}x${height} ${url}`).toEqual({ page: 0, table: 0 });
    }
  }
});

test('창이 작으면 표 안에서만 스크롤되고 머리줄과 쪽 번호는 늘 보인다', async ({ page }) => {
  await fakeServer(page, { signedIn: true, posts: makePosts(120) });

  for (const [width, height] of [
    [1280, 720],
    [850, 900],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto('/posts?tab=retryable');
    await expect(rows(page)).toHaveCount(10);
    expect((await overflow(page)).page).toBe(0);
    await expect(rows(page).last()).not.toBeInViewport();
    await expect(pageButton(page, '다음 쪽')).toBeInViewport({ ratio: 1 });

    await rows(page).last().hover();
    await page.mouse.wheel(0, 2_000);
    await expect(rows(page).last()).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole('columnheader', { name: '글', exact: true })).toBeInViewport({
      ratio: 1,
    });
    await expect(pageButton(page, '다음 쪽')).toBeInViewport({ ratio: 1 });
    await expectAccessible(page);

    // 거꾸로 초점을 옮겨 가려진 줄이 나올 때 머리줄에 덮이지 않는다
    await page.getByRole('checkbox', { name: '글 10' }).focus();

    for (const title of ['글 5', '글 1']) {
      const checkbox = page.getByRole('checkbox', { name: title, exact: true });

      while (!(await checkbox.evaluate((element) => element === document.activeElement))) {
        await page.keyboard.press('Shift+Tab');
      }

      const header = await page
        .getByRole('columnheader', { name: '글', exact: true })
        .boundingBox();
      const focused = await checkbox.boundingBox();

      expect(focused?.y).toBeGreaterThanOrEqual((header?.y ?? 0) + (header?.height ?? 0));
    }

    // 다음 쪽은 첫 줄부터 보인다
    await rows(page).last().scrollIntoViewIfNeeded();
    await pageButton(page, '다음 쪽').click();
    await expect(row(page, '글 11')).toBeInViewport({ ratio: 1 });
  }
});

test('눕힌 폰에서는 페이지를 내려 쪽 번호까지 본다', async ({ page }) => {
  await page.setViewportSize({ width: 850, height: 390 });
  await fakeServer(page, { signedIn: true, posts: makePosts(23) });
  await page.goto('/posts');
  await expect(rows(page)).toHaveCount(10);

  const { page: pageOverflow, table } = await overflow(page);

  expect(table).toBe(0);
  expect(pageOverflow).toBeGreaterThan(390);
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect(pageButton(page, '다음 쪽')).toBeInViewport({ ratio: 1 });
});

test('PC에서 건너뛴 글이 있으면 쪽 번호와 표를 가리지 않는 자리에 알린다', async ({ page }) => {
  const server = await fakeServer(page, { signedIn: true, posts: makePosts(120) });

  for (const [index, [width, height]] of (
    [
      [1512, 829],
      [1280, 800],
      [1024, 768],
    ] as const
  ).entries()) {
    const [first, second] = [`글 ${index * 2 + 1}`, `글 ${index * 2 + 2}`];

    await page.setViewportSize({ width, height });
    await page.goto('/posts');
    await page.getByRole('checkbox', { name: first, exact: true }).click();
    await page.getByRole('checkbox', { name: second, exact: true }).click();
    // 고르는 사이 다른 곳에서 먼저 맡겼다
    server.updatePost(first, { status: 'PROCESSING', requestedAt: new Date().toISOString() });
    await page.getByRole('button', { name: '다시 분석하기' }).click();
    await expect(notices(page)).toContainText('1건을 다시 분석하고 있어요. 1건은 이미 분석 중');
    // 다 내려온 뒤의 자리를 잰다
    await notices(page).evaluate((element) =>
      Promise.allSettled(element.getAnimations().map(({ finished }) => finished))
    );

    const notice = await notices(page).boundingBox();
    const table = await page.getByRole('table').boundingBox();

    expect
      .soft((notice?.y ?? 0) + (notice?.height ?? 0), `${width}x${height}`)
      .toBeLessThanOrEqual(table?.y ?? 0);
  }
});

test('글 아래로 분석 기록을 최신부터 펼치고 접는다', async ({ page }) => {
  // 올해가 아닌 날짜에는 연도가 붙으므로 오늘을 정해 둔다
  await page.clock.setFixedTime('2026-12-24T03:00:00Z');

  const [first, second, third] = makePosts(3);

  if (!first || !second || !third) {
    throw new Error('글이 세 개여야 한다');
  }

  await fakeServer(page, {
    signedIn: true,
    posts: [
      ...withLogs([first], [EDIT_STALLED, UPLOAD_FAILED]),
      ...withLogs([second], [UPLOAD_FAILED]),
      third,
    ],
  });
  await page.goto('/posts');
  await expect(historyButton(page, '글 1')).toHaveText('기록 2건');
  await expect(historyButton(page, '글 1')).toHaveAttribute('aria-expanded', 'false');
  await expect(histories(page)).toHaveCount(0);
  // 기록을 남기기 전에 분석한 글이다
  await expect(historyButton(page, '글 3')).toHaveCount(0);
  await expect(row(page, '글 3')).toContainText('기록 없음');

  await historyButton(page, '글 1').click();
  await expect(historyButton(page, '글 1')).toHaveAttribute('aria-expanded', 'true');
  await expect(histories(page).getByRole('listitem')).toHaveText([
    /^멈춤1시간 넘게 끝나지 않았어요12월 21일 09:05 · 회원이 글을 고침$/,
    /^분석 실패AI 사용량 한도에 걸렸어요12월 20일 09:05 · 글을 올릴 때$/,
  ]);
  // 줄 전체가 글을 고르는 라벨이지만 기록을 펼치거나 눌러도 골라지지 않는다
  await histories(page).click();
  await expect(selected(page)).toHaveCount(0);

  // 다른 글을 함께 펼쳐 견줄 수 있다. 펼친 채로도 고를 수 있다
  await historyButton(page, '글 2').click();
  await expect(histories(page)).toHaveCount(2);
  await page.getByRole('checkbox', { name: '글 1' }).click();
  await expect(selected(page)).toContainText('1건 골랐어요');
  await expectAccessible(page);

  await historyButton(page, '글 1').click();
  await expect(histories(page)).toHaveCount(1);
  await expect(selected(page)).toContainText('1건 골랐어요');
});

test('펼친 기록은 다시 맡기면 처리 중을 거쳐 결과로 바뀐다', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-24T00:00:00Z') });

  const server = await fakeServer(page, {
    signedIn: true,
    posts: withLogs(makePosts(1), [UPLOAD_FAILED]),
  });
  const items = histories(page).getByRole('listitem');

  await page.goto('/posts');
  await historyButton(page, '글 1').click();
  await expect(items).toHaveCount(1);
  await page.getByRole('checkbox', { name: '글 1' }).click();
  await page.getByRole('button', { name: '다시 분석하기' }).click();
  await expect(historyButton(page, '글 1')).toHaveText('기록 2건');
  await expect(items.first()).toContainText('지금 분석하고 있어요');
  await expect(items.first()).toContainText('관리자가 다시 돌림');

  const [processing] = server.state.posts[0]?.analysisLogs ?? [];

  server.updatePost('글 1', {
    status: 'COMPLETED',
    hasSummary: true,
    analysisLogs: processing && [{ ...processing, status: 'COMPLETED' }, UPLOAD_FAILED],
  });
  await page.clock.runFor(5_000);
  await expect(items.first()).toContainText('요약을 만들었어요');
  await expect(items.last()).toContainText('AI 사용량 한도에 걸렸어요');
});

test('쪽이나 탭을 옮기거나 검색하면 펼친 기록이 접힌다', async ({ page }) => {
  await fakeServer(page, { signedIn: true, posts: withLogs(makePosts(12), [UPLOAD_FAILED]) });
  await page.goto('/posts');

  const open = async () => {
    await historyButton(page, '글 1').click();
    await expect(histories(page)).toHaveCount(1);
  };

  await open();
  await pageButton(page, '다음 쪽').click();
  await expect(row(page, '글 11')).toBeVisible();
  await page.goBack();
  await expect(row(page, '글 1')).toBeVisible();
  await expect(histories(page)).toHaveCount(0);

  await open();
  await tab(page, /^재분석 가능 12$/).click();
  await expect(page).toHaveURL('/posts?tab=retryable');
  await expect(row(page, '글 1')).toBeVisible();
  await expect(histories(page)).toHaveCount(0);

  await open();
  await searchBox(page).fill('글 1');
  await searchBox(page).press('Enter');
  await expect(page.getByText('검색 결과 4건')).toBeVisible();
  await expect(histories(page)).toHaveCount(0);
});

test('본문을 못 읽어 맡기지 못한 글은 마지막 분석이 없다고 알리고, 비공개 글도 키보드로 기록을 펼친다', async ({
  page,
  isMobile,
}) => {
  const [post] = makePosts(1, ['NOT_ANALYZED']);

  await fakeServer(page, {
    signedIn: true,
    posts: post
      ? [
          {
            ...post,
            title: null,
            url: null,
            nickname: null,
            isPrivate: true,
            analysisLogs: [{ ...UPLOAD_FAILED, status: 'NOT_ANALYZED', reason: 'SITE_BLOCKED' }],
          },
        ]
      : [],
  });
  await page.goto('/posts');
  // 폰에서는 "마지막 분석" 바로 뒤에 붙어 다르게 적는다
  await expect(
    row(page, '다른 회원의 비공개 글').getByText(isMobile ? '마지막 분석 없음' : '분석 안 됨')
  ).toBeVisible();
  await expect(row(page, '다른 회원의 비공개 글')).not.toContainText('기록 없음');

  await historyButton(page, '다른 회원의 비공개 글').focus();
  await page.keyboard.press('Enter');
  await expect(histories(page)).toContainText('미분석사이트가 접속을 막았어요');
  await expect(historyButton(page, '다른 회원의 비공개 글')).toBeFocused();
  await expectAccessible(page);
  await page.keyboard.press('Space');
  await expect(histories(page)).toHaveCount(0);
});

test('창이 넓으면 상태와 이유와 기록을 칸으로 나누고, 올린 날은 시각까지 보인다', async ({
  page,
}) => {
  await page.clock.setFixedTime('2026-12-24T03:00:00Z');
  await fakeServer(page, { signedIn: true, posts: withLogs(makePosts(1), [UPLOAD_FAILED]) });

  for (const [width, headers] of [
    [1280, ['글', '상태', '이유', '올린 날', '마지막 분석', '기록', '메뉴']],
    [1024, ['글', 'AI 요약 상태', '올린 날', '마지막 분석', '메뉴']],
  ] as const) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/posts');
    await expect(row(page, '글 1')).toBeVisible();

    // 첫 칸은 체크박스다
    for (const [index, name] of headers.entries()) {
      const header = page.getByRole('columnheader').nth(index + 1);

      await expect(header).toHaveAccessibleName(name);
      await expect(header).toHaveCSS('text-align', 'center');
    }

    await expect(page.getByRole('columnheader')).toHaveCount(headers.length + 1);
    await expect(row(page, '글 1').getByRole('cell', { name: '12월 20일 09:00' })).toBeVisible();
    await expect(historyButton(page, '글 1')).toHaveCount(1);

    // 펼친 기록은 표의 오른쪽 끝까지 쓴다
    await historyButton(page, '글 1').click();

    const [table, history] = await Promise.all([
      page.getByRole('table').boundingBox(),
      histories(page).boundingBox(),
    ]);

    expect((history?.x ?? 0) + (history?.width ?? 0)).toBeCloseTo(
      (table?.x ?? 0) + (table?.width ?? 0) - 16,
      0
    );
  }
});

test('해가 바뀌어도 날짜가 칸을 넘지 않고 줄이 높아지지 않는다', async ({ page }) => {
  await page.clock.setFixedTime('2027-01-05T03:00:00Z');

  // 마지막 줄은 아래 선이 없어 낮다. 견주는 두 글은 그 앞에 둔다
  const dates = ['2027-01-04T01:10:00Z', '2026-12-24T01:10:00Z'];

  await fakeServer(page, {
    signedIn: true,
    posts: makePosts(3).map((post, index) => {
      const at = dates[index] ?? post.createdAt;

      return {
        ...post,
        createdAt: at,
        requestedAt: at,
        analysisLogs: [{ ...UPLOAD_FAILED, requestedAt: at }],
      };
    }),
  });
  await page.goto('/posts');
  await expect(rows(page)).toHaveCount(3);

  for (const width of [1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });

    const [thisYear, lastYear] = await Promise.all(
      ['글 1', '글 2'].map((title) => row(page, title).boundingBox())
    );

    expect.soft(lastYear?.height, `${width}px에서 줄의 높이`).toBeCloseTo(thisYear?.height ?? 0, 0);

    const outside = await row(page, '글 2').evaluate((element) =>
      Array.from(element.querySelectorAll('time'))
        .filter((time) => time.checkVisibility())
        .map((time) => {
          const cell = time.closest('td')?.getBoundingClientRect();
          const { left, right } = time.getBoundingClientRect();

          // 옆 칸의 글자와 붙어 보이지 않게 양쪽에 틈이 있어야 한다
          return Math.min(left - (cell?.left ?? 0), (cell?.right ?? 0) - right);
        })
    );

    expect.soft(outside, `${width}px에서 보이는 날짜`).toHaveLength(2);
    expect.soft(Math.min(...outside), `${width}px에서 칸 안의 틈`).toBeGreaterThanOrEqual(4);
  }
});

const DESKTOP = { width: 1280, height: 900 };
/** 올린 날과 마지막 분석의 순서가 다른 글 네 건. 글 4는 분석한 적이 없다 */
const postsAnalyzedInMixedOrder = (status: Post['status']) =>
  makePosts(4, [status]).map((post, index) => ({
    ...post,
    requestedAt: [
      '2026-12-21T00:00:00Z',
      '2026-12-23T00:00:00Z',
      '2026-12-22T00:00:00Z',
      undefined,
    ][index],
  }));

test('결과를 보는 탭은 마지막 분석 최신순, 나머지와 검색은 올린 날 최신순으로 열린다', async ({
  page,
}) => {
  const uploadedOrder = ['글 1', '글 2', '글 3', '글 4'];
  const analyzedOrder = ['글 2', '글 3', '글 1', '글 4'];

  for (const [url, status, order] of [
    ['/posts', 'FAILED', uploadedOrder],
    ['/posts?tab=retryable', 'FAILED', uploadedOrder],
    ['/posts?q=글', 'COMPLETED', uploadedOrder],
    ['/posts?tab=held', 'UNREACHABLE', analyzedOrder],
    ['/posts?tab=blocked', 'INSUFFICIENT_CONTENT', analyzedOrder],
    ['/posts?tab=done', 'COMPLETED', analyzedOrder],
  ] as const) {
    await fakeServer(page, { signedIn: true, posts: postsAnalyzedInMixedOrder(status) });
    await page.goto(url);
    await expect(rows(page), url).toContainText(order);
    await page.unrouteAll({ behavior: 'wait' });
  }
});

test('표 머리글을 누르면 최신순, 다시 누르면 오래된순으로 바뀌고 주소에 남는다', async ({
  page,
}) => {
  await page.setViewportSize(DESKTOP);
  await fakeServer(page, { signedIn: true, posts: postsAnalyzedInMixedOrder('COMPLETED') });
  await page.goto('/posts?tab=done');

  const uploaded = page.getByRole('columnheader', { name: '올린 날' });
  const analyzed = page.getByRole('columnheader', { name: '마지막 분석' });

  // 고르지 않아도 지금 어떤 순서인지 보인다
  await expect(analyzed).toHaveAttribute('aria-sort', 'descending');
  await expect(uploaded).not.toHaveAttribute('aria-sort');

  await sortButton(page, '올린 날').click();
  await expect(page).toHaveURL('/posts?tab=done&sort=LATEST');
  await expect(rows(page)).toContainText(['글 1', '글 2', '글 3', '글 4']);
  await expect(uploaded).toHaveAttribute('aria-sort', 'descending');
  await expect(analyzed).not.toHaveAttribute('aria-sort');
  await expectAccessible(page);

  await sortButton(page, '올린 날').click();
  await expect(page).toHaveURL('/posts?tab=done&sort=OLDEST');
  await expect(rows(page)).toContainText(['글 4', '글 3', '글 2', '글 1']);
  await expect(uploaded).toHaveAttribute('aria-sort', 'ascending');

  await page.reload();
  await expect(rows(page)).toContainText(['글 4', '글 3', '글 2', '글 1']);

  // 이 탭의 기본 순서는 주소에 적지 않는다
  await sortButton(page, '마지막 분석').click();
  await expect(page).toHaveURL('/posts?tab=done');
  await expect(rows(page)).toContainText(['글 2', '글 3', '글 1', '글 4']);
  await expectAccessible(page);

  // 분석한 적 없는 글은 거꾸로 봐도 맨 뒤다
  await sortButton(page, '마지막 분석').click();
  await expect(page).toHaveURL('/posts?tab=done&sort=ANALYSIS_OLDEST');
  await expect(rows(page)).toContainText(['글 1', '글 3', '글 2', '글 4']);

  await page.goBack();
  await expect(rows(page)).toContainText(['글 2', '글 3', '글 1', '글 4']);
});

test('정렬은 쪽과 상태를 옮겨도 이어지고, 다른 탭이나 검색으로 가면 기본으로 돌아간다', async ({
  page,
}) => {
  await page.setViewportSize(DESKTOP);
  await fakeServer(page, { signedIn: true, posts: makePosts(24, ['FAILED', 'STALLED']) });
  await page.goto('/posts?tab=retryable&sort=OLDEST');
  await expect(rows(page).first()).toContainText('글 24');

  await pageButton(page, '다음 쪽').click();
  await expect(page).toHaveURL('/posts?tab=retryable&sort=OLDEST&page=2');
  await expect(rows(page).first()).toContainText('글 14');

  await chip(page, /^멈춤 12$/).click();
  await expect(page).toHaveURL('/posts?tab=retryable&status=STALLED&sort=OLDEST');
  await expect(rows(page).first()).toContainText('글 24');

  await tab(page, /^전체 24$/).click();
  await expect(page).toHaveURL('/posts');
  await expect(rows(page).first()).toContainText('글 1');

  await sortButton(page, '올린 날').click();
  await expect(page).toHaveURL('/posts?sort=OLDEST');
  await searchBox(page).fill('글');
  await searchBox(page).press('Enter');
  await expect(page.getByText('검색 결과 24건')).toBeVisible();
  expect(new URL(page.url()).searchParams.has('sort')).toBe(false);
  await expect(rows(page).first()).toContainText('글 1');

  // 검색한 결과도 순서를 바꿀 수 있다
  await sortButton(page, '올린 날').click();
  await expect(rows(page).first()).toContainText('글 24');
});

test('키보드로 정렬을 바꾸면 첫 쪽으로 가고, 초점은 머리글에 남고, 골라 둔 것과 펼친 것은 비운다', async ({
  page,
}) => {
  await page.setViewportSize(DESKTOP);
  await fakeServer(page, { signedIn: true, posts: withLogs(makePosts(12), [UPLOAD_FAILED]) });
  await page.goto('/posts?page=2');
  await page.getByRole('checkbox', { name: '글 11' }).click();
  // 고른 글의 막대가 머리글을 덮는 동안에는 누를 버튼이 없다
  await expect(sortButton(page, '올린 날')).toHaveCount(0);
  await expect(page.getByRole('columnheader', { name: '올린 날' })).toBeVisible();
  await page.getByRole('button', { name: '고르기 취소' }).click();
  await historyButton(page, '글 12').click();
  await expect(histories(page)).toHaveCount(1);

  await sortButton(page, '올린 날').focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL('/posts?sort=OLDEST');
  await expect(rows(page)).toHaveCount(10);
  await expect(rows(page).first()).toContainText('글 12');
  await expect(sortButton(page, '올린 날')).toBeFocused();
  await expect(histories(page)).toHaveCount(0);
});

test('맡긴 뒤 정렬을 바꿔도 맡긴 글이 남고, 상태를 다시 확인해도 보던 순서가 그대로다', async ({
  page,
}) => {
  await page.setViewportSize(DESKTOP);
  await page.clock.install();

  const server = await fakeServer(page, { signedIn: true, posts: makePosts(3) });

  await page.goto('/posts?tab=retryable');
  await page.getByRole('checkbox', { name: '글 1' }).click();
  await page.getByRole('button', { name: '다시 분석하기' }).click();
  await expect(row(page, '글 1')).toContainText('처리 중');

  await sortButton(page, '올린 날').click();
  await expect(page).toHaveURL('/posts?tab=retryable&sort=OLDEST');
  await expect(rows(page)).toContainText(['글 3', '글 2', '글 1']);
  // 앞서 맡긴 결과를 바뀐 목록에서 다시 읽어 주지 않는다
  await expect(page.getByRole('status')).toHaveText('');

  server.updatePost('글 1', { status: 'COMPLETED', hasSummary: true });
  await page.clock.runFor(5_000);
  await expect(row(page, '글 1')).toContainText('이 화면에서 분석했어요');
  await expect(rows(page)).toContainText(['글 3', '글 2', '글 1']);
});

test('마지막 분석 오래된순에서 한 쪽을 모두 맡기고 다음 쪽으로 가도 글을 건너뛰지 않는다', async ({
  page,
}) => {
  await fakeServer(page, {
    signedIn: true,
    posts: makePosts(23).map((post) => ({ ...post, requestedAt: post.createdAt })),
  });
  await page.goto('/posts?tab=retryable&sort=ANALYSIS_OLDEST');
  await expect(rows(page).first()).toContainText('글 23');
  await page.getByRole('checkbox', { name: '이 쪽의 글 모두 고르기' }).click();
  await page.getByRole('button', { name: '다시 분석하기' }).click();
  await expect(row(page, '글 14')).toContainText('처리 중');

  await pageButton(page, '다음 쪽').click();
  await expect(row(page, '글 13')).toBeVisible();
  await expect(row(page, '글 4')).toBeVisible();
});

test('머리글이 없는 좁은 화면에서는 메뉴로 정렬을 바꾼다', async ({ page }) => {
  await fakeServer(page, { signedIn: true, posts: postsAnalyzedInMixedOrder('FAILED') });

  for (const width of [320, 393, 1023]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/posts');
    await expect(sortMenu(page)).toHaveText('올린 날 최신순');
    await expect(sortMenu(page)).toBeInViewport({ ratio: 1 });
    await page.getByRole('checkbox', { name: '글 1' }).click();
    await expect(selected(page)).toBeVisible();

    await sortMenu(page).click();
    await expect(page.getByRole('option')).toHaveText([
      '올린 날 최신순',
      '올린 날 오래된순',
      '마지막 분석 최신순',
      '마지막 분석 오래된순',
    ]);
    await page.getByRole('option', { name: '마지막 분석 최신순' }).click();
    await expect(page).toHaveURL('/posts?sort=ANALYSIS_LATEST');
    await expect(rows(page)).toContainText(['글 2', '글 3', '글 1', '글 4']);
    await expect(sortMenu(page)).toHaveText('마지막 분석 최신순');
    await expect(selected(page)).toHaveCount(0);
    await expectAccessible(page);
  }

  await page.setViewportSize({ width: 1024, height: 900 });
  await expect(sortMenu(page)).toBeHidden();
  await expect(sortButton(page, '마지막 분석')).toBeVisible();
});

/** 맡긴 요청의 응답을 붙잡아 둔다. 돌려준 함수를 부르면 보낸다 */
async function holdRetry(page: Page) {
  let respond = () => {};
  const held = new Promise<void>((resolve) => {
    respond = resolve;
  });

  await page.route('**/api/admin/post/ai-analysis', async (route) => {
    await held;
    await route.fallback();
  });

  return () => respond();
}

test('맡긴 응답이 오기 전에 다음 쪽의 글을 골라 두면, 일부를 건너뛴 응답이 와도 남아 이어서 맡긴다', async ({
  page,
}) => {
  const server = await fakeServer(page, { signedIn: true, posts: makePosts(12) });
  const respond = await holdRetry(page);

  await page.goto('/posts?tab=retryable');
  await page.getByRole('checkbox', { name: '이 쪽의 글 모두 고르기' }).click();
  await page.getByRole('button', { name: '다시 분석하기' }).click();
  await pageButton(page, '다음 쪽').click();
  await expect(row(page, '글 11')).toBeVisible();
  await page.getByRole('checkbox', { name: '이 쪽의 글 모두 고르기' }).click();
  await expect(selected(page)).toContainText('2건 골랐어요');
  // 요청이 겹치지 않게 앞의 요청이 끝날 때까지 기다린다
  await expect(page.getByRole('button', { name: '맡기는 중' })).toBeDisabled();

  server.updatePost('글 1', { status: 'COMPLETED', hasSummary: true });
  respond();
  await expect(notices(page)).toContainText('1건은 이미 분석 중이거나');
  await expect(page.getByRole('button', { name: '다시 분석하기' })).toBeEnabled();
  await expect(selected(page)).toContainText('2건 골랐어요');

  await page.getByRole('button', { name: '다시 분석하기' }).click();
  await expect(row(page, '글 11')).toContainText('처리 중');
  await expect(row(page, '글 12')).toContainText('처리 중');
  await expect(selected(page)).toHaveCount(0);
  expect(server.state.retried.map((ids) => ids.length)).toEqual([10, 2]);
});

test('맡긴 응답이 오기 전에는 맡긴 글만 잠기고, 같은 쪽에서 새로 고른 글은 응답 뒤에도 남는다', async ({
  page,
}) => {
  await fakeServer(page, { signedIn: true, posts: makePosts(4) });

  const respond = await holdRetry(page);

  await page.goto('/posts?tab=retryable');
  await page.getByRole('checkbox', { name: '글 1' }).click();
  await page.getByRole('button', { name: '다시 분석하기' }).click();
  await expect(page.getByRole('checkbox', { name: '글 1' })).toBeDisabled();

  // 모두 고르고 풀어도 맡긴 글은 그대로다
  await page.getByRole('checkbox', { name: '이 쪽의 글 모두 고르기' }).click();
  await expect(selected(page)).toContainText('4건 골랐어요');
  await page.getByRole('button', { name: '고르기 취소' }).click();
  await expect(selected(page)).toContainText('1건 골랐어요');
  await expect(page.getByRole('checkbox', { name: '글 1' })).toBeChecked();
  await page.getByRole('checkbox', { name: '글 2' }).click();
  await expectAccessible(page);

  respond();
  await expect(row(page, '글 1')).toContainText('처리 중');
  await expect(page.getByRole('checkbox', { name: '글 2' })).toBeChecked();
  await expect(selected(page)).toContainText('1건 골랐어요');
  // 고른 글이 남아 있어도 맡긴 결과를 읽어 준다
  await expect(page.getByRole('status')).toHaveText('1건을 다시 분석하고 있어요. 1건 골랐어요');
});

test('맡기지 못하면 맡기려던 글과 새로 고른 글이 모두 남고, 다른 쪽에서 고른 글도 남는다', async ({
  page,
}) => {
  await fakeServer(page, { signedIn: true, posts: makePosts(12) });

  let fail = () => {};

  await page.route('**/api/admin/post/ai-analysis', async (route) => {
    await new Promise<void>((resolve) => {
      fail = resolve;
    });
    await route.fulfill({ status: 500, json: { message: '실패' } });
  });
  await page.goto('/posts?tab=retryable');
  await page.getByRole('checkbox', { name: '글 1', exact: true }).click();
  await page.getByRole('button', { name: '다시 분석하기' }).click();
  await page.getByRole('checkbox', { name: '글 2', exact: true }).click();
  fail();
  await expect(notices(page)).toContainText('다시 분석하지 못했어요');
  await expect(selected(page)).toContainText('2건 골랐어요');
  await expect(page.getByRole('checkbox', { name: '글 1', exact: true })).toBeEnabled();

  await page.getByRole('button', { name: '다시 분석하기' }).click();
  await expect(page.getByRole('button', { name: '맡기는 중' })).toBeVisible();
  await pageButton(page, '다음 쪽').click();
  await page.getByRole('checkbox', { name: '글 11' }).click();
  fail();
  await expect(page.getByRole('button', { name: '다시 분석하기' })).toBeEnabled();
  await expect(page.getByRole('checkbox', { name: '글 11' })).toBeChecked();
  await expect(selected(page)).toContainText('1건 골랐어요');
});

test('50개씩 보면 보이는 글을 모두 골라 한 번에 맡기고, 결과도 그 자리에서 확인한다', async ({
  page,
}) => {
  await page.clock.install();

  const server = await fakeServer(page, { signedIn: true, posts: makePosts(83) });

  await page.goto('/posts?tab=retryable');
  await expect(rows(page)).toHaveCount(10);
  await choosePageSize(page, 50);
  await expect(rows(page)).toHaveCount(50);
  await expect(pageButton(page, '2 쪽')).toBeVisible();
  await expect(pageButton(page, '3 쪽')).toHaveCount(0);

  await page.getByRole('checkbox', { name: '이 쪽의 글 모두 고르기' }).click();
  await expect(selected(page)).toContainText('50건 골랐어요');
  await page.getByRole('button', { name: '다시 분석하기' }).click();
  await expect(page.getByRole('status')).toHaveText('50건을 다시 분석하고 있어요.');
  await expect(rows(page).filter({ hasText: '처리 중' })).toHaveCount(50);
  await expect(notices(page)).toHaveCount(0);
  expect(server.state.retried.map((ids) => ids.length)).toEqual([50]);

  // 상태를 다시 확인해도 보던 순서 그대로 50건이다
  server.updatePost('글 1', { status: 'COMPLETED', hasSummary: true });
  server.updatePost('글 50', { status: 'COMPLETED', hasSummary: true });
  await page.clock.runFor(5_000);
  await expect(row(page, '글 1')).toContainText('이 화면에서 분석했어요');
  await expect(row(page, '글 50')).toContainText('이 화면에서 분석했어요');
  await expect(rows(page)).toHaveCount(50);
  await expect(rows(page).first()).toContainText('글 1');
  await expect(rows(page).last()).toContainText('글 50');

  // 개수를 바꿔도 같은 목록이라 맡긴 글이 남는다
  await choosePageSize(page, 10);
  await expect(rows(page)).toHaveCount(10);
  await expect(row(page, '글 2')).toContainText('처리 중');
  await choosePageSize(page, 50);
  await expect(row(page, '글 49')).toContainText('처리 중');

  await pageButton(page, '다음 쪽').click();
  await expect(rows(page)).toHaveCount(33);
  await expect(row(page, '글 51')).toBeVisible();

  // 새로고침하면 맡긴 글이 빠지고, 개수는 그대로다
  await pageButton(page, '이전 쪽').click();
  await expect(rows(page)).toHaveCount(50);
  await page.getByRole('button', { name: '새로고침' }).click();
  await expect(rows(page)).toHaveCount(33);
  await expect(rows(page).first()).toContainText('글 51');
});

test('고른 보기 개수는 새로고침하거나 새 탭을 열어도 남는다', async ({ page, context }) => {
  await fakeServer(context, { signedIn: true, posts: makePosts(60) });
  await page.goto('/posts');
  await choosePageSize(page, 50);
  await expect(rows(page)).toHaveCount(50);

  await page.reload();
  await expect(rows(page)).toHaveCount(50);

  const newTab = await context.newPage();

  await newTab.goto('/posts?tab=retryable');
  await expect(rows(newTab)).toHaveCount(50);
  await expect(pageSizeMenu(newTab)).toHaveText('50개씩 보기');
});

test('보기 개수를 바꾸면 보던 첫 글이 있는 쪽이 열리고 골라 둔 글은 풀린다', async ({ page }) => {
  await fakeServer(page, { signedIn: true, posts: makePosts(120) });
  await page.goto('/posts?page=8');
  await pageButton(page, '7 쪽').click();
  await page.getByRole('checkbox', { name: '글 61' }).click();
  await expect(selected(page)).toContainText('1건 골랐어요');

  await choosePageSize(page, 50);
  await expect(page).toHaveURL('/posts?page=2');
  await expect(rows(page)).toHaveCount(50);
  await expect(row(page, '글 61')).toBeVisible();
  await expect(selected(page)).toHaveCount(0);
  await expect(page.getByRole('checkbox', { name: '글 61' })).not.toBeChecked();
  await expect(pageSizeMenu(page)).toBeFocused();

  await choosePageSize(page, 10);
  await expect(page).toHaveURL('/posts?page=6');
  await expect(rows(page)).toHaveCount(10);
  await expect(rows(page).first()).toContainText('글 51');

  // 개수를 바꾼 것은 뒤로 가기에 남지 않는다. 바꾸기 전에 있던 쪽으로 간다
  await page.goBack();
  await expect(page).toHaveURL('/posts?page=8');
  await expect(rows(page).first()).toContainText('글 71');
});

test('글이 10건 이하면 보기 개수를 고르는 칸이 없다', async ({ page }) => {
  await fakeServer(page, {
    signedIn: true,
    posts: makePosts(12, ['FAILED', 'FAILED', 'FAILED', 'FAILED', 'FAILED', 'COMPLETED']),
  });
  await page.goto('/posts');
  await choosePageSize(page, 50);
  await expect(rows(page)).toHaveCount(12);
  // 다시 10개로 줄일 수 있어야 한다
  await expect(pageSizeMenu(page)).toBeVisible();

  await tab(page, /^재분석 가능 10$/).click();
  await expect(rows(page)).toHaveCount(10);
  await expect(pageSizeMenu(page)).toHaveCount(0);
});

test('보기 개수는 PC에서 쪽 번호 줄의 오른쪽 끝, 폰에서 그 아랫줄 가운데에 있다', async ({
  page,
}) => {
  await fakeServer(page, { signedIn: true, posts: makePosts(1_200) });

  const centerOf = (box: { x: number; width: number }) => box.x + box.width / 2;

  for (const [width, isWide] of [
    [320, false],
    [393, false],
    [768, true],
    [1024, true],
    [1512, true],
  ] as const) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/posts?page=60');
    await expect(rows(page)).toHaveCount(10);

    const [nav, menu, table] = await Promise.all([
      page.getByRole('navigation', { name: '쪽 이동' }).boundingBox(),
      pageSizeMenu(page).boundingBox(),
      page.locator('[data-scroll-restoration-id="post-table"]').boundingBox(),
    ]);

    if (!nav || !menu || !table) {
      throw new Error('쪽 번호, 보기 개수, 표가 모두 보여야 한다');
    }

    expect.soft(centerOf(nav), `${width}px에서 쪽 번호의 가운데`).toBeCloseTo(centerOf(table), 0);

    if (isWide) {
      expect.soft(menu.x + menu.width, `${width}px`).toBeCloseTo(table.x + table.width, 0);
      expect.soft(menu.y, `${width}px`).toBeCloseTo(nav.y, 0);
      expect.soft(menu.x, `${width}px`).toBeGreaterThan(nav.x + nav.width);
    } else {
      expect.soft(centerOf(menu), `${width}px`).toBeCloseTo(centerOf(table), 0);
      expect.soft(menu.y, `${width}px`).toBeGreaterThanOrEqual(nav.y + nav.height);
    }

    expect
      .soft(await page.evaluate(() => document.documentElement.scrollWidth), `${width}px`)
      .toBeLessThanOrEqual(width);
  }
});

test('50개씩 봐도 PC에서는 표 안에서만 스크롤되고 쪽 번호는 늘 보인다', async ({ page }) => {
  await page.setViewportSize({ width: 1512, height: 829 });
  await fakeServer(page, { signedIn: true, posts: makePosts(120) });
  await page.goto('/posts?tab=retryable');
  await choosePageSize(page, 50);
  await expect(rows(page)).toHaveCount(50);

  const { page: pageOverflow, table } = await overflow(page);

  expect(pageOverflow).toBe(0);
  expect(table).toBeGreaterThan(0);
  await expect(pageButton(page, '다음 쪽')).toBeInViewport({ ratio: 1 });
  await expect(pageSizeMenu(page)).toBeInViewport({ ratio: 1 });
  await rows(page).last().scrollIntoViewIfNeeded();
  await expect(page.getByRole('columnheader', { name: '글', exact: true })).toBeInViewport({
    ratio: 1,
  });
  await expectAccessible(page);
});

test('맡긴 응답이 오기 전에 보기 개수를 바꿔도 맡긴 글은 잠겨 있다', async ({ page }) => {
  const server = await fakeServer(page, { signedIn: true, posts: makePosts(12) });
  const respond = await holdRetry(page);

  await page.goto('/posts?tab=retryable');
  await page.getByRole('checkbox', { name: '글 1', exact: true }).click();
  await page.getByRole('button', { name: '다시 분석하기' }).click();
  await choosePageSize(page, 50);
  await expect(rows(page)).toHaveCount(12);
  await expect(page.getByRole('checkbox', { name: '글 1', exact: true })).toBeDisabled();
  await page.getByRole('checkbox', { name: '글 12' }).click();
  await expect(page.getByRole('button', { name: '맡기는 중' })).toBeDisabled();

  respond();
  await expect(row(page, '글 1')).toContainText('처리 중');
  await expect(selected(page)).toContainText('1건 골랐어요');
  expect(server.state.retried.map((ids) => ids.length)).toEqual([1]);
});
