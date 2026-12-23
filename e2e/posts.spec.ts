import { expect, type Page, test } from '@playwright/test';

import { expectAccessible } from './accessibility';
import { fakeServer, makePosts } from './server';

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
const searchBox = (page: Page) => page.getByRole('textbox', { name: '글 검색' });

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
  await expect(page.getByText('2건을 다시 분석하고 있어요.')).toBeVisible();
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

test('맡긴 알림이 떠 있어도 이어서 고르고 맡길 수 있다', async ({ page }) => {
  const server = await fakeServer(page, { signedIn: true, posts: makePosts(3) });

  await page.goto('/posts');

  for (const name of ['글 1', '글 2']) {
    await page.getByRole('checkbox', { name }).click();
    await page.getByRole('button', { name: '다시 분석하기' }).click({ timeout: 2_000 });
    await expect(page.getByText('1건을 다시 분석하고 있어요.').first()).toBeVisible();
    await expect(selected(page)).toHaveCount(0);
  }

  expect(server.state.retried).toHaveLength(2);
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
  await fakeServer(page, { signedIn: true, posts: makePosts(3) });
  await page.goto('/posts');
  await expect(rows(page)).toHaveCount(3);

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
  }
});

test('메뉴가 옆에 있는 좁은 화면에서도 고른 글의 버튼을 누를 수 있다', async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 900 });
  await fakeServer(page, { signedIn: true, posts: makePosts(3) });
  await page.goto('/posts');
  await page.getByRole('checkbox', { name: '글 1' }).click();

  await expect(page.getByRole('button', { name: '고르기 취소' })).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('button', { name: '다시 분석하기' })).toBeInViewport({ ratio: 1 });
  await expectAccessible(page);
});
