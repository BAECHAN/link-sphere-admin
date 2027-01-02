import { expect, type Page } from '@playwright/test';

import { expectAccessible } from './accessibility';
import { BOTS, fakeServer, type FeedSource, makeSources } from './server';
import { test } from './test';

const [LINK_BOT, FRONT_BOT] = BOTS.map(({ id }) => id);

const rows = (page: Page) => page.getByRole('row').filter({ has: page.getByRole('cell') });
const row = (page: Page, name: string) =>
  rows(page).filter({ has: page.getByText(name, { exact: true }) });
const names = (page: Page) => rows(page).locator('td:first-child > p');
const tab = (page: Page, name: string) =>
  page.getByRole('group', { name: '봇' }).getByRole('button', { name, exact: true });
const notices = (page: Page) => page.locator('[data-sonner-toast]');
const dialog = (page: Page, name: string) => page.getByRole('dialog', { name });
const confirmDialog = (page: Page) => page.getByRole('alertdialog', { name: '출처를 삭제할까요?' });
const searchBox = (page: Page) => page.getByRole('textbox', { name: '출처 검색' });
const header = (page: Page, name: string) => page.getByRole('columnheader', { name });
/** 넓은 화면은 머리글을, 좁은 화면은 메뉴를 쓴다 */
const sortBy = async (page: Page, isMobile: boolean, column: string, label: string) => {
  // 머리글은 두 번 누르기를 걸러 내고, 메뉴는 닫힌 직후에 다시 열리지 않는다
  await waitForClickGuard(page);

  if (isMobile) {
    await page.getByRole('combobox', { name: '정렬' }).click();
    await page.getByRole('option', { name: label }).click();
  } else {
    await header(page, column).getByRole('button').click();
  }
};
const status = (page: Page) => page.getByRole('status').first();
const enabledSwitch = (page: Page, name: string) =>
  page.getByRole('switch', { name: `${name} 켜짐`, exact: true });
const menuButton = (page: Page, name: string) =>
  page.getByRole('button', { name: `${name} 메뉴`, exact: true });
/** 창은 두 번 누르기에 걸리지 않게, 열리고 0.4초 동안 누르기를 무시한다 */
const waitForClickGuard = (page: Page) => page.waitForTimeout(450);

async function openAddDialog(page: Page) {
  await page.getByRole('button', { name: '출처 추가' }).click();
  await expect(dialog(page, '출처 추가')).toBeVisible();
  await waitForClickGuard(page);

  return dialog(page, '출처 추가');
}

async function openMenu(page: Page, name: string, item: '고치기' | '삭제') {
  await menuButton(page, name).click();
  await page.getByRole('menuitem', { name: item }).click();

  const opened = item === '고치기' ? dialog(page, '출처 고치기') : confirmDialog(page);

  await expect(opened).toBeVisible();
  await waitForClickGuard(page);

  return opened;
}

const SOURCES = makeSources([
  {
    name: '정상 블로그',
    createdAt: '2026-12-23T05:52:00Z',
    postCount: 35,
    lastPostedAt: '2026-12-22T22:00:00Z',
  },
  { name: '꺼진 블로그', enabled: false, lastError: '피드가 HTTP 403로 답함' },
  { name: '안 읽은 블로그', botId: FRONT_BOT, lastFetchedAt: null },
  {
    name: '막힌 블로그',
    botId: FRONT_BOT,
    lastError: '피드가 HTTP 403로 답함',
    lastErrorAt: '2026-12-25T22:00:00Z',
  },
  { name: '가 정상 블로그' },
]);

const open = async (page: Page, sources: FeedSource[] = SOURCES, url = '/bots') => {
  const server = await fakeServer(page, { signedIn: true, sources });

  await page.goto(url);
  await expect(rows(page).first()).toBeVisible();

  return server;
};

test('메뉴에서 열면 등록 최신순으로 보이고, 봇 탭은 주소에 남는다', async ({ page, isMobile }) => {
  // 올해가 아닌 날짜에는 연도가 붙으므로 오늘을 정해 둔다
  await page.clock.install({ time: new Date('2026-12-26T03:00:00Z') });
  await fakeServer(page, { signedIn: true, sources: SOURCES });
  await page.goto('/posts');

  if (isMobile) {
    await page.getByRole('button', { name: '메뉴 열기' }).click();
    await waitForClickGuard(page);
  }

  await page.getByRole('link', { name: '봇 관리' }).click();
  await expect(page).toHaveURL('/bots');
  await expect(names(page)).toHaveText([
    '정상 블로그',
    '가 정상 블로그',
    '꺼진 블로그',
    '막힌 블로그',
    '안 읽은 블로그',
  ]);
  await expect(row(page, '정상 블로그')).toContainText('12월 23일 14:52');
  await expect(row(page, '막힌 블로그')).toContainText('읽기 실패');
  await expect(row(page, '막힌 블로그')).toContainText('피드가 HTTP 403로 답함');
  await expect(row(page, '막힌 블로그')).toContainText('프론트봇');
  await expect(row(page, '안 읽은 블로그')).toContainText('아직 안 읽음');
  await expect(row(page, '막힌 블로그')).toContainText('12월 26일 07:00 실패');
  await expect(row(page, '막힌 블로그')).toContainText('12월 23일 07:00까지 성공');
  await expect(row(page, '정상 블로그')).toContainText('12월 23일 07:00');
  await expect(row(page, '정상 블로그')).not.toContainText('성공');
  await expect(row(page, '정상 블로그')).toContainText('35건');
  await expect(row(page, '정상 블로그')).toContainText('마지막 12월 23일 07:00');
  await expect(row(page, '정상 블로그').getByRole('link')).toHaveAttribute(
    'href',
    'https://feed1.example.com/rss'
  );
  await expect(row(page, '꺼진 블로그')).toContainText('꺼짐');
  await expect(row(page, '꺼진 블로그')).not.toContainText('피드가 HTTP 403로 답함');
  await expect(page.getByRole('region', { name: '관심사' })).toHaveCount(0);
  await expectAccessible(page);

  await tab(page, '프론트봇 2').click();
  await expect(page).toHaveURL(`/bots?bot=${FRONT_BOT}`);
  await expect(names(page)).toHaveText(['막힌 블로그', '안 읽은 블로그']);
  await expect(row(page, '막힌 블로그')).not.toContainText('프론트봇');
  await expect(page.getByRole('region', { name: '관심사' })).toContainText('웹 프론트엔드');
  await expectAccessible(page);

  await page.reload();
  await expect(tab(page, '프론트봇 2')).toHaveAttribute('aria-pressed', 'true');
  await expect(rows(page)).toHaveCount(2);
  await page.goBack();
  await expect(rows(page)).toHaveCount(5);

  // 없는 봇이면 전체를 보여 준다
  await page.goto('/bots?bot=none');
  await expect(tab(page, '전체 5')).toHaveAttribute('aria-pressed', 'true');
});

test('상태로 정렬하면 켜고 끈 줄은 그 자리에 있다가 새로고침하면 다시 정렬된다', async ({
  page,
  isMobile,
}) => {
  const server = await open(page, SOURCES, '/bots?sort=STATUS');
  const before = await names(page).allTextContents();

  await enabledSwitch(page, '막힌 블로그').click();
  await expect(row(page, '막힌 블로그')).toContainText('꺼짐');
  await expect(status(page)).toHaveText('막힌 블로그 출처를 껐어요.');
  await expect(notices(page)).toHaveCount(0);
  expect(await names(page).allTextContents()).toEqual(before);

  await enabledSwitch(page, '꺼진 블로그').click();
  await expect(enabledSwitch(page, '꺼진 블로그')).toBeChecked();
  await expect(row(page, '꺼진 블로그')).toContainText('읽기 실패');
  expect(await names(page).allTextContents()).toEqual(before);
  expect(server.state.feed.sources.map(({ enabled }) => enabled)).toEqual([
    true,
    true,
    true,
    false,
    true,
  ]);

  await page.getByRole('button', { name: '새로고침' }).click();
  await expect(names(page).first()).toHaveText('꺼진 블로그');
  await expect(names(page).last()).toHaveText('막힌 블로그');

  // 정렬을 바꿔도 붙잡아 둔 자리를 잊는다
  await enabledSwitch(page, '꺼진 블로그').click();
  await expect(enabledSwitch(page, '꺼진 블로그')).not.toBeChecked();
  await sortBy(page, isMobile, '상태', '꺼진 출처부터');
  await expect(names(page).first()).toHaveText('꺼진 블로그');
});

test('머리글이나 메뉴로 정렬하고, 탭을 옮기면 등록 최신순으로 돌아간다', async ({
  page,
  isMobile,
}) => {
  await open(page);
  await sortBy(page, isMobile, '출처', '이름 가나다순');
  await expect(page).toHaveURL('/bots?sort=NAME');
  await expect(names(page).first()).toHaveText('가 정상 블로그');
  await sortBy(page, isMobile, '출처', '이름 가나다 역순');
  await expect(names(page).first()).toHaveText('정상 블로그');

  // 기본 정렬은 주소에 적지 않는다
  await sortBy(page, isMobile, '등록일', '등록 최신순');
  await expect(page).toHaveURL('/bots');
  await expect(names(page).first()).toHaveText('정상 블로그');
  await sortBy(page, isMobile, '등록일', '등록 오래된순');
  await expect(page).toHaveURL('/bots?sort=OLDEST');
  await expect(names(page).last()).toHaveText('정상 블로그');

  // 읽은 적이 없는 출처는 어느 방향이든 맨 아래다
  await sortBy(page, isMobile, '마지막 수집', '마지막 수집 최신순');
  await expect(names(page).first()).toHaveText('막힌 블로그');
  await expect(names(page).last()).toHaveText('안 읽은 블로그');
  await sortBy(page, isMobile, '마지막 수집', '마지막 수집 오래된순');
  await expect(page).toHaveURL('/bots?sort=CRAWL_OLDEST');
  await expect(names(page).last()).toHaveText('안 읽은 블로그');
  await sortBy(page, isMobile, '올린 글', '마지막 글 최신순');
  await expect(names(page).first()).toHaveText('정상 블로그');
  await sortBy(page, isMobile, '상태', '손볼 상태부터');
  await expect(names(page).first()).toHaveText('막힌 블로그');
  await expectAccessible(page);

  if (isMobile) {
    await expect(header(page, '출처').getByRole('button')).toHaveCount(0);
  } else {
    await expect(header(page, '상태')).toHaveAttribute('aria-sort', 'descending');
    await expect(header(page, '출처')).not.toHaveAttribute('aria-sort');
  }

  await page.reload();
  await expect(names(page).first()).toHaveText('막힌 블로그');
  await tab(page, '링크봇 3').click();
  await expect(page).toHaveURL(`/bots?bot=${LINK_BOT}`);
  await expect(names(page)).toHaveText(['정상 블로그', '가 정상 블로그', '꺼진 블로그']);
  await page.goBack();
  await expect(names(page).first()).toHaveText('막힌 블로그');
});

test('Enter를 누르면 모든 봇의 출처에서 찾고, 지우면 전체 탭으로 간다', async ({
  page,
  isMobile,
}) => {
  await open(page, SOURCES, `/bots?bot=${FRONT_BOT}`);
  await searchBox(page).fill('정상');
  await expect(names(page)).toHaveText(['막힌 블로그', '안 읽은 블로그']);
  await searchBox(page).press('Enter');
  await expect(page).toHaveURL(`/bots?q=${encodeURIComponent('정상')}`);
  await expect(names(page)).toHaveText(['정상 블로그', '가 정상 블로그']);
  await expect(page.getByText('검색 결과 2곳')).toBeVisible();
  await expect(page.getByRole('group', { name: '봇' })).toHaveCount(0);
  await expect(page.getByRole('region', { name: '관심사' })).toHaveCount(0);
  await expectAccessible(page);

  // 검색 결과를 정렬해도 검색어가 남고, 다시 검색하면 기본 정렬로 돌아간다
  await sortBy(page, isMobile, '출처', '이름 가나다순');
  await expect(page).toHaveURL(`/bots?q=${encodeURIComponent('정상')}&sort=NAME`);
  await expect(names(page)).toHaveText(['가 정상 블로그', '정상 블로그']);

  // 주소로도 찾는다
  await searchBox(page).fill('FEED4.example');
  await searchBox(page).press('Enter');
  await expect(page).toHaveURL('/bots?q=FEED4.example');
  await expect(names(page)).toHaveText(['막힌 블로그']);

  await searchBox(page).fill('없는 출처');
  await searchBox(page).press('Enter');
  await expect(page.getByText('찾는 출처가 없어요.')).toBeVisible();
  await page.reload();
  await expect(searchBox(page)).toHaveValue('없는 출처');

  await searchBox(page).fill('');
  await searchBox(page).press('Enter');
  await expect(page).toHaveURL('/bots');
  await expect(rows(page)).toHaveCount(5);
  await page.goBack();
  await expect(searchBox(page)).toHaveValue('없는 출처');
});

test('검색 중에 추가하거나 고친 출처가 결과에 없으면 어디서 볼지 알린다', async ({ page }) => {
  await open(page, SOURCES, `/bots?q=${encodeURIComponent('정상')}`);

  const form = await openAddDialog(page);

  await form.getByLabel('주소').fill('https://blog.example.com');
  await form.getByRole('button', { name: '확인' }).click();
  await expect(form.getByLabel('이름')).toHaveValue('예시 블로그');
  await form.getByRole('combobox').click();
  await page.getByRole('option', { name: '링크봇' }).click();
  await form.getByRole('button', { name: '저장' }).click();
  await expect(notices(page)).toContainText('예시 블로그 출처는 전체 탭에서 볼 수 있어요.');
  await expect(rows(page)).toHaveCount(2);

  const editForm = await openMenu(page, '가 정상 블로그', '고치기');

  await editForm.getByLabel('이름').fill('바뀐 블로그');
  await editForm.getByRole('button', { name: '저장' }).click();
  await expect(
    notices(page).filter({ hasText: '바뀐 블로그 출처는 전체 탭에서 볼 수 있어요.' })
  ).toBeVisible();
  await expect(names(page)).toHaveText(['정상 블로그']);
});

test('블로그 주소를 확인하면 이름을 채우고, 저장하면 표에 나온다', async ({ page }) => {
  const server = await open(page, SOURCES, `/bots?bot=${LINK_BOT}`);

  const form = await openAddDialog(page);

  // 확인하지 않고 저장하면 먼저 확인하라고 알린다
  await form.getByLabel('주소').fill('https://blog.example.com');
  await form.getByRole('button', { name: '저장' }).click();
  await expect(form).toContainText('확인을 먼저 눌러 주세요.');
  await expect(form).toContainText('이름을 넣어 주세요.');
  await expect(form.getByLabel('주소')).toBeFocused();
  await expectAccessible(page);

  await form.getByRole('button', { name: '확인' }).click();
  await expect(form.getByRole('status')).toContainText('https://blog.example.com/feed.xml');
  await expect(form.getByRole('listitem')).toHaveText(['첫째 글', '둘째 글']);
  await expect(form.getByLabel('이름')).toHaveValue('예시 블로그');
  await expect(form.getByRole('combobox')).toHaveText('링크봇');
  await expect(form).not.toContainText('확인을 먼저 눌러 주세요.');
  await expect(form).not.toContainText('이름을 넣어 주세요.');
  await expectAccessible(page);

  // 주소를 고치면 확인한 결과가 사라지고, Enter로 다시 확인한다
  await form.getByLabel('주소').fill('https://other.example.com');
  await expect(form.getByRole('status')).toBeEmpty();
  await form.getByLabel('주소').press('Enter');
  await expect(form.getByRole('status')).toContainText('https://other.example.com/feed.xml');

  await form.getByLabel('이름').fill('  새 블로그 ');
  await form.getByRole('button', { name: '저장' }).click();
  await expect(form).toHaveCount(0);
  await expect(row(page, '새 블로그')).toContainText('아직 안 읽음');
  await expect(row(page, '새 블로그')).toBeInViewport();
  await expect(status(page)).toHaveText('새 블로그 출처를 추가했어요.');
  await expect(notices(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: '출처 추가' })).toBeFocused();
  expect(server.state.feed.sources.at(-1)).toMatchObject({ name: '새 블로그', botId: LINK_BOT });
});

test('새로 추가한 출처가 맨 위에 나온다', async ({ page }) => {
  await open(page);

  const form = await openAddDialog(page);

  await form.getByLabel('주소').fill('https://blog.example.com');
  await form.getByRole('button', { name: '확인' }).click();
  await expect(form.getByLabel('이름')).toHaveValue('예시 블로그');
  await form.getByRole('combobox').click();
  await page.getByRole('option', { name: '링크봇' }).click();
  await form.getByRole('button', { name: '저장' }).click();
  await expect(names(page)).toHaveCount(6);
  await expect(names(page).first()).toHaveText('예시 블로그');
});

test('관리자가 적은 이름은 확인해도 바꾸지 않는다', async ({ page }) => {
  await open(page);
  const form = await openAddDialog(page);

  await form.getByLabel('이름').fill('내가 지은 이름');
  await form.getByLabel('주소').fill('https://blog.example.com');
  await form.getByRole('button', { name: '확인' }).click();
  await expect(form.getByRole('listitem')).toHaveCount(2);
  await expect(form.getByLabel('이름')).toHaveValue('내가 지은 이름');

  // 전체 탭에서는 봇을 골라야 한다
  await form.getByRole('button', { name: '저장' }).click();
  await expect(form).toContainText('봇을 골라 주세요.');
});

test('읽을 수 없는 주소는 이유를 주소 칸에 알린다', async ({ page }) => {
  await open(page);
  const form = await openAddDialog(page);

  for (const [code, message] of [
    ['FEED_UNREACHABLE', '사이트에 접속하지 못했어요.'],
    ['FEED_NOT_DETECTED', '피드를 찾지 못했어요.'],
    ['FEED_EMPTY', '3분 넘는 최근 영상이 있어야 해요.'],
    ['INVALID_URL', '주소 형식이 맞지 않아요.'],
    ['URL_UNRESOLVABLE', '없는 주소예요.'],
    ['URL_NOT_ALLOWED', '쓸 수 없는 주소예요.'],
    ['SERVER_ERROR', '확인하지 못했어요.'],
  ] as const) {
    await form.getByLabel('주소').fill(`https://blog.example.com/${code}`);
    await expect(form.locator('#url-message')).toContainText('확인을 눌러 주세요.');
    await form.getByRole('button', { name: '확인' }).click();
    await expect(form.locator('#url-message')).toContainText(message);
  }

  await expectAccessible(page);
});

test('이름이나 봇만 고치면 주소를 확인하지 않아도 저장된다', async ({ page }) => {
  const server = await open(page, SOURCES, `/bots?bot=${LINK_BOT}`);

  const form = await openMenu(page, '정상 블로그', '고치기');

  await expect(form.getByLabel('주소')).toHaveValue('https://feed1.example.com/rss');
  await form.getByLabel('이름').fill('바꾼 블로그');
  await form.getByRole('button', { name: '저장' }).click();
  await expect(row(page, '바꾼 블로그')).toContainText('정상');
  expect(server.state.feedRequests).not.toContain('POST /admin/feed/source/check');
  await expect(menuButton(page, '바꾼 블로그')).toBeFocused();

  // 다른 봇으로 옮기면 이 표에서 사라져 어디로 갔는지 알린다
  await openMenu(page, '바꾼 블로그', '고치기');
  await expect(form).toContainText('이미 올린 글의 작성자는 그대로예요.');
  await form.getByRole('combobox').click();
  await page.getByRole('option', { name: '프론트봇' }).click();
  await form.getByRole('button', { name: '저장' }).click();
  await expect(notices(page)).toContainText('바꾼 블로그 출처는 프론트봇 탭에서 볼 수 있어요.');
  await expect(row(page, '바꾼 블로그')).toHaveCount(0);
  await expect(tab(page, '프론트봇 3')).toBeVisible();
});

test('주소를 바꾸면 다시 확인해야 하고 상태가 아직 안 읽음으로 돌아간다', async ({ page }) => {
  await open(page);
  const form = await openMenu(page, '막힌 블로그', '고치기');

  await form.getByLabel('주소').fill('https://blog.example.com');
  await form.getByRole('button', { name: '저장' }).click();
  await expect(form).toContainText('확인을 먼저 눌러 주세요.');
  await form.getByRole('button', { name: '확인' }).click();
  await expect(form.getByRole('listitem')).toHaveCount(2);
  // 전부터 쓰던 이름은 남긴다
  await expect(form.getByLabel('이름')).toHaveValue('막힌 블로그');
  await form.getByRole('button', { name: '저장' }).click();
  await expect(row(page, '막힌 블로그')).toContainText('아직 안 읽음');
});

test('삭제하기 전에 이름을 보여 주며 묻고, 지우면 초점이 표에 남는다', async ({ page }) => {
  const server = await open(page);
  const confirm = await openMenu(page, '막힌 블로그', '삭제');

  await expect(confirm).toContainText('막힌 블로그');
  await expect(confirm).toContainText('이미 올린 글은 남아요.');
  await expect(confirm.getByRole('button', { name: '취소' })).toBeFocused();
  await expectAccessible(page);
  await confirm.getByRole('button', { name: '취소' }).click();
  await expect(confirm).toHaveCount(0);
  await expect(menuButton(page, '막힌 블로그')).toBeFocused();
  await expect(rows(page)).toHaveCount(5);

  await openMenu(page, '막힌 블로그', '삭제');
  await confirm.getByRole('button', { name: '삭제' }).click();
  await expect(rows(page)).toHaveCount(4);
  await expect(status(page)).toHaveText('막힌 블로그 출처를 삭제했어요.');
  await expect(notices(page)).toHaveCount(0);
  await expect(page.getByRole('table')).toBeFocused();
  await expect(tab(page, '전체 4')).toBeVisible();
  expect(server.state.feed.sources).toHaveLength(4);
});

test('봇의 관심사를 고친다. 비우거나 300자를 넘길 수 없다', async ({ page }) => {
  const server = await open(page, SOURCES, `/bots?bot=${LINK_BOT}`);

  await page.getByRole('button', { name: '관심사 고치기' }).click();
  await waitForClickGuard(page);

  const form = dialog(page, '링크봇의 관심사');
  const topic = form.getByLabel('관심사');

  await topic.fill('   ');
  await form.getByRole('button', { name: '저장' }).click();
  await expect(form).toContainText('관심사를 넣어 주세요.');
  // 이모지도 한 글자로 센다
  await topic.fill('😀'.repeat(301));
  await expect(form).toContainText('301 / 300자');
  await expect(form).toContainText('관심사는 300자까지 쓸 수 있어요.');
  await expectAccessible(page);
  await topic.fill('데이터베이스와 분산 시스템');
  await form.getByRole('button', { name: '저장' }).click();
  await expect(form).toHaveCount(0);
  await expect(page.getByRole('region', { name: '관심사' })).toContainText(
    '데이터베이스와 분산 시스템'
  );
  await expect(page.getByRole('button', { name: '관심사 고치기' })).toBeFocused();
  expect(server.state.feed.bots[0]?.topic).toBe('데이터베이스와 분산 시스템');
});

/** 사람이 두 번 누르는 속도 */
const SLOW = { delay: 50 };

test('두 번 눌러도 요청은 한 번만 간다', async ({ page }) => {
  const server = await open(page);
  const writes = () => server.state.feedRequests.filter((request) => !request.startsWith('GET'));

  // 응답이 늦는 동안 또 누른다
  await page.route('**/api/admin/feed/source**', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 300));
    await route.fallback();
  });

  await enabledSwitch(page, '막힌 블로그').dblclick(SLOW);
  await expect(row(page, '막힌 블로그')).toContainText('꺼짐');
  expect(writes()).toHaveLength(1);

  const form = await openAddDialog(page);

  await form.getByLabel('주소').fill('https://blog.example.com');
  await form.getByRole('button', { name: '확인' }).dblclick(SLOW);
  await expect(form.getByRole('listitem')).toHaveCount(2);
  expect(writes()).toHaveLength(2);
  await form.getByRole('combobox').click();
  await page.getByRole('option', { name: '링크봇' }).click();
  await form.getByRole('button', { name: '저장' }).dblclick(SLOW);
  await expect(row(page, '예시 블로그')).toBeVisible();
  expect(writes()).toHaveLength(3);

  await openMenu(page, '예시 블로그', '삭제');
  await confirmDialog(page).getByRole('button', { name: '삭제' }).dblclick(SLOW);
  await expect(confirmDialog(page)).toHaveCount(0);
  await expect(row(page, '예시 블로그')).toHaveCount(0);
  expect(writes()).toHaveLength(4);
});

test('저장하지 못하면 적은 것을 남기고 이유를 창 안에 알린다', async ({ page }) => {
  await open(page);
  const form = await openMenu(page, '정상 블로그', '고치기');
  const save = form.getByRole('button', { name: '저장' });
  let reply: 'refuse' | 'lose' | 'missing' = 'refuse';

  await page.route('**/api/admin/feed/source/*', (route) => {
    if (reply === 'lose') {
      return route.abort();
    }

    return route.fulfill(
      reply === 'refuse'
        ? { status: 500, json: {} }
        : { status: 404, json: { code: 'FEED_SOURCE_NOT_FOUND' } }
    );
  });

  await form.getByLabel('이름').fill('바꾼 이름');
  await save.click();
  await expect(form.getByRole('alert')).toHaveText(
    '저장하지 못했어요. 잠시 뒤 다시 시도해 주세요.'
  );
  await expect(form.getByLabel('이름')).toHaveValue('바꾼 이름');
  await expectAccessible(page);

  reply = 'lose';
  await save.click();
  await expect(form.getByRole('alert')).toHaveText(
    '서버의 응답을 받지 못했어요. 바뀌었는지 목록에서 확인해 주세요.'
  );

  reply = 'missing';
  await save.click();
  await expect(form.getByRole('alert')).toHaveText('이미 지워진 출처예요.');
  await expect(notices(page)).toHaveCount(0);
});

test('확인한 뒤 저장할 때 주소가 거절되면 주소 칸에 이유를 알린다', async ({ page }) => {
  await open(page, SOURCES, `/bots?bot=${FRONT_BOT}`);
  const form = await openAddDialog(page);

  await form.getByLabel('주소').fill('https://blog.example.com');
  await form.getByRole('button', { name: '확인' }).click();
  await expect(form.getByLabel('이름')).toHaveValue('예시 블로그');
  await page.route('**/api/admin/feed/source', (route) =>
    route.fulfill({ status: 409, json: { code: 'DUPLICATE_FEED_SOURCE' } })
  );
  await form.getByRole('button', { name: '저장' }).click();
  await expect(form.locator('#url-message')).toHaveText('이미 있는 출처예요.');
  await expect(form.getByLabel('주소')).toBeFocused();
  await expect(form.getByRole('alert')).toHaveCount(0);
});

test('저장한 뒤 목록을 받지 못하면 저장은 됐다고 알린다', async ({ page }) => {
  const server = await open(page);
  const form = await openMenu(page, '정상 블로그', '고치기');

  await page.route('**/api/admin/feed', (route) => route.fulfill({ status: 500, json: {} }));
  await form.getByLabel('이름').fill('바꾼 이름');
  await form.getByRole('button', { name: '저장' }).click();
  await expect(form).toHaveCount(0);
  // 목록은 실패하면 세 번 더 받아 보고(약 7초) 알린다
  await expect(notices(page)).toHaveText(
    '저장했지만 바뀐 목록을 불러오지 못했어요. 새로고침해 주세요.',
    { timeout: 15_000 }
  );
  expect(server.state.feed.sources[0]?.name).toBe('바꾼 이름');
});

test('응답을 받지 못했는데 서버는 처리했으면 바뀐 목록을 다시 받아 보여 준다', async ({ page }) => {
  const server = await open(page);

  await page.route('**/api/admin/feed/source/*/enabled', (route) => {
    const { feed } = server.state;

    feed.sources = feed.sources.map((source) => ({ ...source, enabled: false }));

    return route.abort();
  });
  await enabledSwitch(page, '정상 블로그').click();
  await expect(notices(page)).toContainText('서버의 응답을 받지 못했어요.');
  await expect(enabledSwitch(page, '막힌 블로그')).not.toBeChecked();
});

test('켜기와 삭제에 실패하면 알리고 서버의 목록으로 되돌린다', async ({ page }) => {
  await open(page);
  await page.route('**/api/admin/feed/source/**', (route) => route.abort());

  await enabledSwitch(page, '정상 블로그').click();
  await expect(notices(page).first()).toContainText('서버의 응답을 받지 못했어요.');
  await expect(enabledSwitch(page, '정상 블로그')).toBeChecked();

  await openMenu(page, '정상 블로그', '삭제');
  await confirmDialog(page).getByRole('button', { name: '삭제' }).click();
  await expect(confirmDialog(page)).toHaveCount(0);
  await expect(row(page, '정상 블로그')).toBeVisible();
  await expect(notices(page).first()).toContainText('서버의 응답을 받지 못했어요.');
});

test('저장하는 사이 창을 닫아도 실패를 알린다', async ({ page }) => {
  await open(page);
  await openMenu(page, '정상 블로그', '고치기');
  await page.route('**/api/admin/feed/source/*', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1_000));
    await route.fulfill({ status: 500, json: {} });
  });

  const form = dialog(page, '출처 고치기');

  await form.getByLabel('이름').fill('바꾼 이름');
  await form.getByRole('button', { name: '저장' }).click();
  await form.getByRole('button', { name: '취소' }).click();
  await expect(form).toHaveCount(0);
  await expect(notices(page)).toContainText('저장하지 못했어요.');
});

test('뒤로 가기는 창만 닫고, 앞으로 가기로 지난 창이 다시 열리지 않는다', async ({ page }) => {
  await open(page, SOURCES, '/bots');
  await tab(page, '링크봇 3').click();
  await page.getByRole('button', { name: '출처 추가' }).click();
  await expect(dialog(page, '출처 추가')).toBeVisible();

  await page.goBack();
  await expect(dialog(page, '출처 추가')).toHaveCount(0);
  await expect(page).toHaveURL(`/bots?bot=${LINK_BOT}`);
  await page.goForward();
  await expect(page.getByRole('button', { name: '출처 추가' })).toBeVisible();
  await expect(dialog(page, '출처 추가')).toHaveCount(0);

  // 창을 연 채 새로고침하면 창은 사라진다. 다시 열고 닫을 수 있다
  await page.getByRole('button', { name: '출처 추가' }).click();
  await page.reload();
  await expect(rows(page)).toHaveCount(3);
  await expect(dialog(page, '출처 추가')).toHaveCount(0);
  await page.getByRole('button', { name: '출처 추가' }).click();
  await page.keyboard.press('Escape');
  await expect(dialog(page, '출처 추가')).toHaveCount(0);
  await expect(page).toHaveURL(`/bots?bot=${LINK_BOT}`);
});

test('목록을 받지 못하면 알리고 다시 시도하게 한다', async ({ page }) => {
  await page.clock.install();
  await fakeServer(page, { signedIn: true, sources: SOURCES });

  let failing = true;

  await page.route('**/api/admin/feed', (route) =>
    failing ? route.fulfill({ status: 500, json: {} }) : route.fallback()
  );
  await page.goto('/bots');
  await expect(page.getByRole('heading', { name: '봇 관리' })).toBeVisible();

  // 자동으로 세 번 더 시도한 뒤에 알린다
  for (let attempt = 0; attempt < 4; attempt += 1) {
    await page.waitForTimeout(100);
    await page.clock.runFor(5_000);
  }

  await expect(page.getByText('목록을 불러오지 못했어요.')).toBeVisible();
  failing = false;
  await page.getByRole('button', { name: '다시 시도' }).click();
  await expect(rows(page)).toHaveCount(5);

  // 새로고침에 실패하면 보던 목록을 남긴다
  failing = true;
  await page.getByRole('button', { name: '새로고침' }).click();
  await expect(notices(page)).toContainText('새로고침하지 못했어요.');
  await expect(rows(page)).toHaveCount(5);
});

test('키보드만으로 켜고 끄고, 고치기 창을 열고, 정렬한다', async ({ page, isMobile }) => {
  await open(page);
  await enabledSwitch(page, '막힌 블로그').focus();
  await page.keyboard.press('Space');
  await expect(row(page, '막힌 블로그')).toContainText('꺼짐');
  await expect(enabledSwitch(page, '막힌 블로그')).toBeFocused();

  await menuButton(page, '막힌 블로그').focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(dialog(page, '출처 고치기').getByLabel('주소')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(menuButton(page, '막힌 블로그')).toBeFocused();

  // 좁은 화면은 머리글 대신 메뉴를 쓴다
  if (!isMobile) {
    const sortByName = header(page, '출처').getByRole('button');

    await sortByName.focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL('/bots?sort=NAME');
    await expect(sortByName).toBeFocused();
    await waitForClickGuard(page);
    await page.keyboard.press('Space');
    await expect(page).toHaveURL('/bots?sort=NAME_REVERSED');
  }
});

test('어느 폭에서도 표와 창이 화면 밖으로 넘치지 않는다', async ({ page }) => {
  const long = '아주 긴 이름을 가진 블로그'.repeat(6);

  await open(
    page,
    makeSources([
      {
        name: long,
        lastError: 'https://very-long.example.com/'.repeat(10),
        lastErrorAt: '2025-12-25T22:00:00Z',
        lastFetchedAt: '2025-12-21T22:00:00Z',
        lastPostedAt: '2025-12-21T22:00:00Z',
      },
      ...Array.from({ length: 27 }, () => ({})),
    ])
  );

  for (const width of [320, 393, 768, 850, 1023, 1024, 1280]) {
    await page.setViewportSize({ width, height: 700 });

    const [documentWidth, nameWidth] = await page.evaluate(() => [
      document.documentElement.scrollWidth,
      document.querySelector('tbody p')?.getBoundingClientRect().width,
    ]);

    expect.soft(documentWidth, `${width}px에서 문서의 폭`).toBeLessThanOrEqual(width);
    expect.soft(nameWidth, `${width}px에서 이름의 폭`).toBeGreaterThanOrEqual(130);
    await expect
      .soft(page.getByRole('columnheader', { name: '올린 글' }))
      .toBeVisible({ visible: width >= 1024 });
    await expect.soft(enabledSwitch(page, long)).toBeInViewport({ ratio: 1 });
    await expect.soft(menuButton(page, long)).toBeInViewport({ ratio: 1 });

    const form = await openAddDialog(page);

    await form.getByLabel('주소').fill('https://blog.example.com');
    await form.getByRole('button', { name: '확인' }).click();
    await expect(form.getByRole('listitem')).toHaveCount(2);
    await expect.soft(form.getByRole('button', { name: '저장' })).toBeInViewport({ ratio: 1 });
    await form.getByRole('button', { name: '취소' }).click();
    await expect(form).toHaveCount(0);
  }
});

test('PC에서는 표 안에서만 스크롤되고, 추가한 출처가 보이게 내려간다', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  // 이름순이면 새 출처가 맨 끝에 놓인다
  await open(
    page,
    makeSources(Array.from({ length: 28 }, () => ({ lastFetchedAt: null }))),
    '/bots?sort=NAME'
  );
  expect(
    await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)
  ).toBe(0);
  await expect(rows(page).last()).not.toBeInViewport();

  const form = await openAddDialog(page);

  await form.getByLabel('주소').fill('https://blog.example.com');
  await form.getByRole('button', { name: '확인' }).click();
  await expect(form.getByLabel('이름')).toHaveValue('예시 블로그');
  await form.getByLabel('이름').fill('힣 마지막 블로그');
  await form.getByRole('combobox').click();
  await page.getByRole('option', { name: '링크봇' }).click();
  await form.getByRole('button', { name: '저장' }).click();
  await expect(row(page, '힣 마지막 블로그')).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('columnheader', { name: '출처' })).toBeInViewport({ ratio: 1 });

  await expect(rows(page).first()).not.toBeInViewport();

  // 탭을 옮기면 첫 줄부터 보인다
  await tab(page, '링크봇 29').click();
  await expect(rows(page).first()).toBeInViewport({ ratio: 1 });
});
