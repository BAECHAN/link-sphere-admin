import { expect, type Page } from '@playwright/test';

import { expectAccessible } from './accessibility';
import { addPasskeyDevice, PASSKEY_ID } from './passkey';
import { fakeServer } from './server';
import { test } from './test';

async function signIn(page: Page, password = 'correct') {
  await page.getByLabel('이메일').fill('admin@example.com');
  await page.getByLabel('비밀번호', { exact: true }).fill(password);
  await page.getByRole('button', { name: '로그인' }).click();
}

/** 닉네임과 로그아웃 버튼이 폰에서는 메뉴 안에 있다. */
async function openMenuOnPhone(page: Page, isMobile: boolean) {
  if (isMobile) {
    await page.getByRole('button', { name: '메뉴 열기' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    // 연 클릭이 이어져 눌리지 않게 부품이 막는 시간을 지난다
    await page.waitForTimeout(500);
  }
}

test('로그인하면 처음 가려던 주소로 돌아간다', async ({ page, isMobile }) => {
  await addPasskeyDevice(page);
  await fakeServer(page, { passkeyId: PASSKEY_ID });
  await page.goto('/posts?tab=retryable');

  await expect(page).toHaveURL('/login?redirect=%2Fposts%3Ftab%3Dretryable');
  await expectAccessible(page);

  await signIn(page);

  await expect(page).toHaveURL('/posts?tab=retryable');
  await expect(page.getByRole('heading', { name: '글 관리' })).toBeVisible();
  await expectAccessible(page);

  await openMenuOnPhone(page, isMobile);
  await expect(page.getByText('관리자', { exact: true }).filter({ visible: true })).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);

  // 뒤로 가도 로그인 화면으로 돌아오지 않는다
  await page.goBack();
  await expect(page).not.toHaveURL(/login/);
});

test('비밀번호가 틀리면 이유를 알리고 이메일을 남긴다', async ({ page }) => {
  await fakeServer(page);
  await page.goto('/login');
  await signIn(page, 'wrong');

  await expect(page.getByRole('alert')).toContainText('(1/5)');
  await expect(page.getByLabel('이메일')).toHaveValue('admin@example.com');
  await expect(page.getByLabel('비밀번호', { exact: true })).toHaveValue('');
  await expectAccessible(page);
});

test('비밀번호 칸 안내가 떠도 접근성 위반이 없고, 로그인 버튼의 아래쪽 끝을 눌러도 로그인을 보낸다', async ({
  page,
}) => {
  await fakeServer(page);
  await page.goto('/login');

  const password = page.getByLabel('비밀번호', { exact: true });
  const button = page.getByRole('button', { name: '로그인' });
  const capsLockNotice = page.getByText('Caps Lock이 켜져 있어요.');

  await page.getByLabel('이메일').fill('admin@example.com');
  await password.fill('ㅂrong');
  await expect(password).toHaveAccessibleDescription(/한글이나 이모지를 사용할 수 없어요/);
  await expectAccessible(page);

  await password.fill('wrong');
  // 자동화로는 진짜 Caps Lock을 켤 수 없어, 켜졌다는 신호가 든 키 이벤트를 보낸다
  await password.dispatchEvent('keydown', { key: 'G', modifierCapsLock: true });
  await expect(capsLockNotice).toBeVisible();
  await expectAccessible(page);

  // 칸을 벗어날 때 안내를 지우면, 마우스를 누르는 순간 버튼이 움직여 클릭이 빗나간다
  const box = await button.boundingBox();

  if (!box) {
    throw new Error('로그인 버튼이 화면에 없다');
  }

  await page.mouse.move(box.x + box.width / 2, box.y + box.height - 4);
  await page.mouse.down();
  await expect(button).toBeFocused();
  await expect(capsLockNotice).toBeVisible();
  await page.mouse.up();

  await expect(page.getByRole('alert')).toContainText('(1/5)');
});

test('로그인한 뒤 계정을 확인하는 동안 로그인 버튼을 다시 누를 수 없다', async ({ page }) => {
  await addPasskeyDevice(page);
  await fakeServer(page, { passkeyId: PASSKEY_ID });

  let answer = () => {};
  const answered = new Promise<void>((resolve) => {
    answer = resolve;
  });

  await page.route('**/api/auth/account', async (route) => {
    await answered;
    await route.fallback();
  });
  await page.goto('/login');

  const accountRequest = page.waitForRequest('**/api/auth/account');

  await signIn(page);
  await accountRequest;
  // 화면이 한 번 더 그려질 시간을 준다. 기다리는 표시로 바뀌는 1초보다 짧아야 한다
  await page.waitForTimeout(300);
  await expect(page.getByRole('button', { name: '로그인하는 중' })).toBeDisabled({ timeout: 1 });

  answer();
  await expect(page.getByRole('heading', { name: '글 관리' })).toBeVisible();
});

test('패스키가 없으면 등록하고, 복구 코드를 한 번 보여 준 뒤 들어간다', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await addPasskeyDevice(page);

  const server = await fakeServer(page);

  await page.goto('/login?redirect=%2Fposts%3Ftab%3Dretryable');
  await signIn(page);

  await expect(page.getByRole('heading', { name: '패스키 등록' })).toBeFocused();
  await expectAccessible(page);
  await page.getByRole('button', { name: '패스키 만들기' }).click();

  await expect(page.getByRole('heading', { name: '복구 코드를 저장해 주세요' })).toBeFocused();
  await expect(page.getByText(server.state.recoveryCode)).toBeVisible();
  await page.getByRole('button', { name: '복사' }).click();
  await expect(page.getByRole('status')).toHaveText('복사했어요.');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(server.state.recoveryCode);
  await expectAccessible(page);

  await page.getByRole('button', { name: '저장했어요' }).click();
  await expect(page).toHaveURL('/posts?tab=retryable');
});

test('패스키 확인에 실패하면 다시 확인할 수 있고, 그 전에는 들어가지 못한다', async ({ page }) => {
  const device = await addPasskeyDevice(page);
  const server = await fakeServer(page, { passkeyId: PASSKEY_ID });

  await device.setVerified(false);
  await page.goto('/login');
  await signIn(page);

  await expect(page.getByRole('heading', { name: '패스키 확인' })).toBeVisible();
  await expect(page.getByRole('alert')).toContainText('패스키 확인을 끝내지 못했어요');
  expect(server.state.cookie).toBe(false);
  await expectAccessible(page);

  await device.setVerified(true);
  await page.getByRole('button', { name: '다시 확인' }).click();
  await expect(page).toHaveURL('/posts');
});

test('복구 코드로 들어오면 새 패스키를 등록한다', async ({ page }) => {
  const device = await addPasskeyDevice(page);
  const server = await fakeServer(page, { passkeyId: PASSKEY_ID });

  await device.setVerified(false);
  await page.goto('/login');
  await signIn(page);
  await page.getByRole('button', { name: '복구 코드로 들어가기' }).click();

  const input = page.getByLabel('복구 코드', { exact: true });

  await input.fill('wrong');
  await page.getByRole('button', { name: '확인', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('복구 코드가 맞지 않아요.');
  await expectAccessible(page);

  await input.fill(server.state.recoveryCode);
  await page.getByRole('button', { name: '확인', exact: true }).click();
  await device.setVerified(true);
  await page.getByRole('button', { name: '패스키 만들기' }).click();
  await page.getByRole('button', { name: '저장했어요' }).click();

  await expect(page).toHaveURL('/posts');
  expect(server.state.passkeyId).not.toBe(PASSKEY_ID);
});

test('확인할 시간이 지났으면 비밀번호부터 다시 하고, 적은 이메일은 남긴다', async ({ page }) => {
  await addPasskeyDevice(page);

  const server = await fakeServer(page);

  await page.goto('/login');
  await signIn(page);
  await expect(page.getByRole('heading', { name: '패스키 등록' })).toBeVisible();

  server.state.stepToken = 'expired';
  await page.getByRole('button', { name: '패스키 만들기' }).click();

  await expect(page.getByRole('alert')).toContainText('확인할 시간이 지났어요');
  await expect(page.getByLabel('이메일')).toHaveValue('admin@example.com');
});

test('쓰는 도중 허용하지 않은 주소로 바뀌면 지금 주소를 알리고, 돌아와 새로고침하면 이어진다', async ({
  page,
}) => {
  await page.clock.install();

  const server = await fakeServer(page, { signedIn: true });

  await page.goto('/posts');
  await expect(page.getByRole('heading', { name: '글 관리' })).toBeVisible();

  server.state.blockedNetwork = '203.0.113.7/32';
  await page.clock.fastForward('05:00');
  await page.getByRole('heading', { name: '글 관리' }).click();

  await expect(page).toHaveURL('/login?redirect=%2Fposts');
  await expect(page.getByRole('alert')).toContainText('지금 주소는 203.0.113.7/32예요.');
  await expectAccessible(page);

  await page.reload();
  await expect(page.getByRole('alert')).toContainText('203.0.113.7/32');

  server.state.blockedNetwork = '';
  await page.reload();
  await expect(page).toHaveURL('/posts');
});

test('다른 사이트로 보내는 주소는 무시하고 첫 화면으로 간다', async ({ page }) => {
  await addPasskeyDevice(page);
  await fakeServer(page, { passkeyId: PASSKEY_ID });
  await page.goto('/login?redirect=//other.example');
  await signIn(page);

  await expect(page).toHaveURL('/posts');
});

test('새로고침해도 로그인이 이어지고, 로그인 화면 주소로 가면 첫 화면으로 보낸다', async ({
  page,
}) => {
  await fakeServer(page, { signedIn: true });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: '글 관리' })).toBeVisible();

  await page.goto('/login');
  await expect(page).toHaveURL('/posts');
});

test('관리자가 아닌 계정은 비밀번호가 맞아도 로그인되지 않는다', async ({ page }) => {
  await fakeServer(page, { isAdmin: false });
  await page.goto('/login');
  await signIn(page);

  await expect(page.getByRole('alert')).toContainText('관리자 계정이 아니에요');

  await page.goto('/');
  await expect(page).toHaveURL('/login');
});

test('로그아웃하면 새로고침해도 로그인되지 않는다', async ({ page, isMobile }) => {
  await fakeServer(page, { signedIn: true });
  await page.goto('/');
  await openMenuOnPhone(page, isMobile);
  await page.getByRole('button', { name: '로그아웃' }).click();
  await expect(page).toHaveURL('/login');

  await page.goto('/');
  await expect(page).toHaveURL('/login');
});

test('연결이 끊긴 채 로그아웃하면 실패했다고 알리고 로그인 상태를 남긴다', async ({
  page,
  context,
  isMobile,
}) => {
  await fakeServer(page, { signedIn: true });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: '글 관리' })).toBeVisible();
  await openMenuOnPhone(page, isMobile);

  await context.setOffline(true);
  await page.route('**/api/auth/admin/logout', (route) => route.abort('internetdisconnected'));
  await page.getByRole('button', { name: '로그아웃' }).click();

  await expect(page.getByText('로그아웃하지 못했어요. 잠시 뒤 다시 시도해 주세요.')).toBeVisible();
  await expect(page.getByRole('button', { name: '로그아웃' })).toBeEnabled();
});

test('토큰이 만료되면 새로 받아 이어 간다', async ({ page }) => {
  const server = await fakeServer(page, { signedIn: true });

  // 계정을 묻기 직전에 토큰이 만료된 상황이다
  await page.route('**/api/auth/account', async (route) => {
    if (server.state.refreshCount === 1) {
      server.expireToken();
    }

    await route.fallback();
  });
  await page.goto('/');

  await expect(page.getByRole('heading', { name: '글 관리' })).toBeVisible();
  expect(server.state.refreshCount).toBe(2);
});

test('쓰는 도중 로그인이 끊기면 알리고 로그인 화면으로 보낸다', async ({ page }) => {
  const server = await fakeServer(page, { signedIn: true });

  await page.route('**/api/auth/account', async (route) => {
    server.expireToken();
    server.state.cookie = false;
    await route.fallback();
  });
  await page.goto('/');

  await expect(page).toHaveURL('/login');
  await expect(page.getByText('로그인이 만료됐어요. 다시 로그인해 주세요.')).toBeVisible();
});

test('서버가 늦으면 기다리는 표시를, 실패하면 다시 시도 버튼을 보여 준다', async ({ page }) => {
  const server = await fakeServer(page, { signedIn: true });
  let failing = true;

  await page.route('**/api/auth/admin/refresh', async (route) => {
    if (!failing) {
      return route.fallback();
    }

    await new Promise((resolve) => setTimeout(resolve, 2_000));

    return route.fulfill({ status: 503, body: '' });
  });
  await page.goto('/');

  await expect(page.getByRole('status')).toBeVisible();
  await expect(page.getByRole('heading', { name: '문제가 생겼어요' })).toBeVisible();

  failing = false;
  await page.getByRole('button', { name: '다시 시도' }).click();
  await expect(page.getByRole('heading', { name: '글 관리' })).toBeVisible();
  expect(server.state.refreshCount).toBe(1);
});

test('30분 동안 쓰지 않으면 로그아웃하고, 다시 로그인하면 보던 주소로 돌아간다', async ({
  page,
}) => {
  await page.clock.install();
  await addPasskeyDevice(page);

  const server = await fakeServer(page, { signedIn: true, passkeyId: PASSKEY_ID });

  await page.goto('/posts?tab=retryable');
  await expect(page.getByRole('heading', { name: '글 관리' })).toBeVisible();

  await page.clock.fastForward('29:00');
  await expect(page.getByRole('heading', { name: '글 관리' })).toBeVisible();

  await page.clock.fastForward('01:00');
  await expect(page.getByText('30분 동안 쓰지 않아 로그아웃했어요.')).toBeVisible();
  await expect(page).toHaveURL('/login?redirect=%2Fposts%3Ftab%3Dretryable');
  await expect.poll(() => server.state.cookie).toBe(false);

  await signIn(page);
  await expect(page.getByRole('heading', { name: '글 관리' })).toBeVisible();
  await expect(page).toHaveURL('/posts?tab=retryable');
});

test('누르거나 입력하면 30분을 처음부터 다시 세고 로그인을 이어 간다', async ({ page }) => {
  await page.clock.install();

  const server = await fakeServer(page, { signedIn: true });

  await page.goto('/');
  await expect(page.getByRole('heading', { name: '글 관리' })).toBeVisible();

  await page.clock.fastForward('29:00');
  await page.getByRole('heading', { name: '글 관리' }).click();
  await expect.poll(() => server.state.refreshCount).toBe(2);

  await page.clock.fastForward('29:00');
  // 앞에서 부탁한 토큰을 아직 받는 중이면 그것으로 갈음하므로, 받을 때까지 누른다
  await expect(async () => {
    await page.keyboard.press('Shift');
    expect(server.state.refreshCount).toBe(3);
  }).toPass();
  await expect(page.getByRole('heading', { name: '글 관리' })).toBeVisible();
});

test('한 탭에서 쓰는 동안 다른 탭은 로그아웃하지 않는다', async ({ context }) => {
  await context.clock.install();
  await fakeServer(context, { signedIn: true });

  const [used, unused] = [await context.newPage(), await context.newPage()];

  for (const page of [used, unused]) {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: '글 관리' })).toBeVisible();
  }

  await context.clock.fastForward('29:00');
  await used.getByRole('heading', { name: '글 관리' }).click();
  await context.clock.fastForward('29:00');
  await expect(unused.getByRole('heading', { name: '글 관리' })).toBeVisible();

  // 탭마다 가짜 시계가 조금씩 어긋난다. 검사 간격인 10초를 더 보낸다
  await context.clock.fastForward('01:10');

  for (const page of [used, unused]) {
    await expect(page).toHaveURL('/login?redirect=%2Fposts');
  }
});

test('30분이 지난 뒤의 첫 조작은 로그인을 되살리지 않는다', async ({ page }) => {
  const server = await fakeServer(page, { signedIn: true });

  await page.goto('/');
  await expect(page.getByRole('heading', { name: '글 관리' })).toBeVisible();

  // 컴퓨터가 잠들었다 깬 직후처럼, 타이머가 돌기 전에 시간만 지난 상황이다
  await page.evaluate(() => {
    localStorage.setItem('last-activity-at', String(Date.now() - 30 * 60_000));
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Shift' }));
  });

  await expect(page).toHaveURL('/login?redirect=%2Fposts');
  expect(server.state.refreshCount).toBe(1);
});

test('로그인한 지 8시간이 지나면 쓰는 중이어도 다시 로그인하게 한다', async ({ page }) => {
  await page.clock.install();

  const server = await fakeServer(page, { signedIn: true });

  await page.goto('/');
  await expect(page.getByRole('heading', { name: '글 관리' })).toBeVisible();

  // 8시간이 지나면 서버가 갱신을 거절한다
  server.state.cookie = false;
  await page.clock.fastForward('05:00');
  await page.getByRole('heading', { name: '글 관리' }).click();

  await expect(page.getByText('로그인이 만료됐어요. 다시 로그인해 주세요.')).toBeVisible();
  await expect(page).toHaveURL('/login?redirect=%2Fposts');
});

test('30분이 지난 뒤 다시 열면 화면을 보여 주지 않고 로그인 화면으로 보낸다', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('last-activity-at', String(Date.now() - 31 * 60_000));
  });

  const server = await fakeServer(page, { signedIn: true });
  let asksAccount = false;

  page.on('request', (request) => {
    asksAccount ||= request.url().endsWith('/auth/account');
  });
  await page.goto('/');

  await expect(page).toHaveURL('/login');
  await expect(page.getByText('30분 동안 쓰지 않아 로그아웃했어요.')).toBeVisible();
  await expect.poll(() => server.state.cookie).toBe(false);
  expect(asksAccount).toBe(false);
});

test('연결이 끊긴 채 30분이 지나도 보던 화면을 남기지 않는다', async ({ page, context }) => {
  await page.clock.install();
  await fakeServer(page, { signedIn: true });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: '글 관리' })).toBeVisible();

  await context.setOffline(true);
  await page.route('**/api/auth/admin/logout', (route) => route.abort('internetdisconnected'));
  await page.clock.fastForward('30:10');

  await expect(page.getByRole('heading', { name: '글 관리' })).toHaveCount(0);
});
