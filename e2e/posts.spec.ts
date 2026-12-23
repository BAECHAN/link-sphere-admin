import { expect, type Page, test } from '@playwright/test';

import { expectAccessible } from './accessibility';
import { fakeServer, makePosts } from './server';

const chip = (page: Page, name: RegExp) =>
  page.getByRole('group', { name: '상태' }).getByRole('button', { name });
const rows = (page: Page) => page.getByRole('row').filter({ has: page.getByRole('cell') });

test('골라서 다시 맡기면 처리 중으로 바뀌고 몇 건인지 알린다', async ({ page }) => {
  const server = await fakeServer(page, {
    signedIn: true,
    posts: makePosts(5, ['FAILED', 'NONE', 'STALLED', 'PROCESSING']),
  });

  await page.goto('/posts');
  await expect(chip(page, /^전체 5$/)).toHaveAttribute('aria-pressed', 'true');
  await expectAccessible(page);

  // 처리 중인 글은 고를 수 없다
  await expect(page.getByRole('checkbox', { name: '글 4' })).toBeDisabled();

  const firstRow = await rows(page).first().boundingBox();

  await page.getByRole('checkbox', { name: '글 1' }).click();
  await page.getByText('글 2', { exact: true }).click();
  await expect(page.getByRole('group', { name: '고른 글' })).toContainText('2건 골랐어요');
  // 막대가 나타나도 표가 밀리지 않는다
  expect(await rows(page).first().boundingBox()).toEqual(firstRow);
  await expectAccessible(page);

  await page.getByRole('button', { name: '다시 분석하기' }).click();

  await expect(page.getByText('2건을 다시 분석하고 있어요.')).toBeVisible();
  await expect(chip(page, /^처리 중 3$/)).toBeVisible();
  await expect(rows(page).filter({ hasText: '글 1' })).toContainText('처리 중');
  await expect(page.getByRole('group', { name: '고른 글' })).toHaveCount(0);
  expect(server.state.retried).toEqual([[server.state.posts[0]?.id, server.state.posts[1]?.id]]);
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
    await expect(page.getByRole('group', { name: '고른 글' })).toHaveCount(0);
  }

  expect(server.state.retried).toHaveLength(2);
});

test('10건까지만 고를 수 있다', async ({ page }) => {
  await fakeServer(page, { signedIn: true, posts: makePosts(12) });
  await page.goto('/posts');
  // 글을 고르면 폰에서는 화면 아래에 막대가 붙는다. 그래도 목록 끝의 버튼은 눌린다
  await page.getByRole('checkbox', { name: '글 10' }).click();
  await page.getByRole('button', { name: '더 보기' }).click({ timeout: 3_000 });
  await expect(rows(page)).toHaveCount(12);
  await page.getByRole('button', { name: '고르기 취소' }).click();

  await page.getByRole('checkbox', { name: '위에서부터 10건까지 고르기' }).click();
  await expect(page.getByRole('group', { name: '고른 글' })).toContainText('10건 골랐어요');
  await expect(page.getByRole('checkbox', { name: '글 11' })).toBeDisabled();

  // 끝까지 내려도 버튼을 누를 수 있다
  await rows(page).last().scrollIntoViewIfNeeded();
  await expect(page.getByRole('button', { name: '다시 분석하기' })).toBeInViewport({ ratio: 1 });
  await page.getByRole('button', { name: '고르기 취소' }).click();
  await expect(page.getByRole('checkbox', { name: '글 11' })).toBeEnabled();
});

test('상태를 고르면 주소에 남아 뒤로 가기와 새로고침에도 이어진다', async ({ page }) => {
  await fakeServer(page, { signedIn: true, posts: makePosts(4, ['FAILED', 'NONE']) });
  await page.goto('/posts');
  await page.getByRole('checkbox', { name: '글 1' }).click();

  await chip(page, /^본문 없음 2$/).click();
  await expect(page).toHaveURL('/posts?status=NONE');
  await expect(rows(page)).toHaveCount(2);
  await expect(page.getByText('링크에서 읽을 본문을 찾지 못한 글이에요.')).toBeVisible();
  // 보이지 않게 된 글은 고른 채로 두지 않는다
  await expect(page.getByRole('group', { name: '고른 글' })).toHaveCount(0);

  // 돌아와도 되살아나지 않는다
  await page.goBack();
  await expect(rows(page)).toHaveCount(4);
  await expect(page.getByRole('checkbox', { name: '글 1' })).not.toBeChecked();
  await page.goForward();
  await expect(rows(page)).toHaveCount(2);

  await page.reload();
  await expect(chip(page, /^본문 없음 2$/)).toHaveAttribute('aria-pressed', 'true');

  await page.goBack();
  await expect(page).toHaveURL('/posts');
  await expect(rows(page)).toHaveCount(4);
});

test('비공개 글은 가리고, 글이 없는 상태는 없다고 알린다', async ({ page }) => {
  const [post] = makePosts(1);

  await fakeServer(page, {
    signedIn: true,
    posts: post ? [{ ...post, title: null, url: null, isPrivate: true }] : [],
  });
  await page.goto('/posts');
  await expect(page.getByRole('checkbox', { name: '다른 회원의 비공개 글' })).toBeEnabled();
  await expect(rows(page).getByRole('link')).toHaveCount(0);

  await page.goto('/posts?status=STALLED');
  await expect(page.getByText('멈춤 상태인 글이 없어요.')).toBeVisible();
  await expectAccessible(page);
});
