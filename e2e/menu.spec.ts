import { expect, type Page, test } from '@playwright/test';

import { expectAccessible } from './accessibility';
import { fakeServer, makePosts } from './server';

const PHONE = { width: 393, height: 727 };

test.use({ viewport: PHONE });

const openButton = (page: Page) => page.getByRole('button', { name: '메뉴 열기' });
const menu = (page: Page) => page.getByRole('dialog', { name: 'LinkSphere 관리자' });

/** 처음 화면(/posts)에서 다시 돌릴 수 있는 글만 골라 본다. 뒤로 갈 화면이 하나 생긴다. */
async function goToRetryablePosts(page: Page) {
  await page.goto('/posts');
  await page.getByRole('button', { name: /^재분석 가능/ }).click();
  await expect(page).toHaveURL('/posts?tab=retryable');
}

test('폰에서는 메뉴 버튼을 눌러 메뉴와 계정을 본다', async ({ page }) => {
  await fakeServer(page, { signedIn: true });
  await page.goto('/posts');
  await expect(page.getByRole('navigation', { name: '주 메뉴' })).toHaveCount(0);

  await openButton(page).click();

  await expect(menu(page).getByRole('link', { name: '글 관리' })).toHaveAttribute(
    'aria-current',
    'page'
  );
  await expect(menu(page).getByText('관리자', { exact: true })).toBeVisible();
  await expect(menu(page).getByRole('button', { name: '로그아웃' })).toBeVisible();
  await expectAccessible(page);
});

const WAYS_TO_CLOSE = {
  '닫기 버튼': (page) => menu(page).getByRole('button', { name: '메뉴 닫기' }).click(),
  '메뉴 바깥': (page) => page.mouse.click(PHONE.width - 20, PHONE.height / 2),
  Esc: (page) => page.keyboard.press('Escape'),
  '뒤로 가기': (page) => page.goBack(),
} satisfies Record<string, (page: Page) => Promise<unknown>>;

for (const [name, close] of Object.entries(WAYS_TO_CLOSE)) {
  test(`메뉴를 닫으면 보던 자리에 그대로 있다: ${name}`, async ({ page }) => {
    await fakeServer(page, { signedIn: true, posts: makePosts(10) });
    await goToRetryablePosts(page);
    await page.getByText('글 1', { exact: true }).click();
    await page.evaluate(() => window.scrollTo(0, 150));

    await openButton(page).click();
    await expect(menu(page)).toBeVisible();
    // 연 클릭이 이어져 바로 닫히지 않게 부품이 막는 시간을 지난다
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => window.scrollY)).toBe(150);
    await close(page);

    await expect(menu(page)).toHaveCount(0);
    await expect(page).toHaveURL('/posts?tab=retryable');
    await expect(openButton(page)).toBeFocused();
    await expect(page.getByRole('group', { name: '고른 글' })).toContainText('1건 골랐어요');
    expect(await page.evaluate(() => window.scrollY)).toBe(150);

    // 메뉴를 여닫은 흔적이 뒤로 가기에 남지 않는다
    await page.goBack();
    await expect(page).toHaveURL('/posts');
    await expect(menu(page)).toHaveCount(0);
  });
}

test('닫기를 연달아 눌러도 보던 화면을 떠나지 않는다', async ({ page }) => {
  await fakeServer(page, { signedIn: true });
  await goToRetryablePosts(page);
  await openButton(page).click();
  await expect(menu(page)).toBeVisible();

  // 뒤로 가기는 늦게 반영된다. 그 전에 닫기가 두 번 불리는 상황이다
  await page.evaluate(() => {
    for (let count = 0; count < 2; count += 1) {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    }
  });

  await expect(menu(page)).toHaveCount(0);
  await page.waitForTimeout(300);
  await expect(page).toHaveURL('/posts?tab=retryable');
});

test('메뉴를 고르면 이동하고, 뒤로 가도 메뉴가 다시 열리지 않는다', async ({ page }) => {
  await fakeServer(page, { signedIn: true });
  await goToRetryablePosts(page);
  await openButton(page).click();
  await expect(menu(page)).toBeVisible();
  await page.waitForTimeout(500);
  await menu(page).getByRole('link', { name: '글 관리' }).click();

  await expect(page).toHaveURL('/posts');
  await expect(menu(page)).toHaveCount(0);

  await page.goBack();
  await expect(page).toHaveURL('/posts?tab=retryable');
  await expect(menu(page)).toHaveCount(0);
});

test('지금 보는 메뉴를 고르면 닫히기만 한다', async ({ page }) => {
  await fakeServer(page, { signedIn: true });
  await page.goto('/posts?tab=retryable');
  await page.getByRole('button', { name: /^전체/ }).click();
  await expect(page).toHaveURL('/posts');
  await openButton(page).click();
  await expect(menu(page)).toBeVisible();
  await page.waitForTimeout(500);
  await menu(page).getByRole('link', { name: '글 관리' }).click();

  await expect(menu(page)).toHaveCount(0);
  await expect(page).toHaveURL('/posts');

  await page.goBack();
  await expect(page).toHaveURL('/posts?tab=retryable');
});

test('메뉴를 연 채 화면이 넓어지면 닫히고 뒤 화면을 쓸 수 있다', async ({ page }) => {
  await fakeServer(page, { signedIn: true });
  await page.goto('/posts');
  await openButton(page).click();
  await expect(menu(page)).toBeVisible();

  await page.setViewportSize({ width: PHONE.height + 200, height: PHONE.width });

  await expect(menu(page)).toHaveCount(0);
  await expect(page.getByRole('navigation', { name: '주 메뉴' })).toBeVisible();
  await page.getByRole('button', { name: /^재분석 가능/ }).click();
  await expect(page).toHaveURL('/posts?tab=retryable');
});

test('메뉴에서 로그아웃하고 다시 로그인한 뒤 뒤로 가도 메뉴가 열리지 않는다', async ({ page }) => {
  await fakeServer(page, { signedIn: true });
  await goToRetryablePosts(page);
  await openButton(page).click();
  await expect(menu(page)).toBeVisible();
  await page.waitForTimeout(500);
  await menu(page).getByRole('button', { name: '로그아웃' }).click();
  await expect(page).toHaveURL('/login');

  await page.getByLabel('이메일').fill('admin@example.com');
  await page.getByLabel('비밀번호', { exact: true }).fill('correct');
  await page.getByRole('button', { name: '로그인' }).click();
  await expect(page).toHaveURL('/posts');

  await page.goBack();
  await expect(page).toHaveURL('/posts?tab=retryable');
  await expect(openButton(page)).toBeVisible();
  await expect(menu(page)).toHaveCount(0);
});
