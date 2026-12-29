// 일부러 정책을 어기므로 위반이 있으면 실패하는 ./test를 쓰지 않는다
import { expect, test } from '@playwright/test';

import { fakeServer } from './server';

test.beforeEach(async ({ context, page }) => {
  await fakeServer(context);
  await page.goto('/login');
  await expect(page.getByRole('button', { name: '로그인' })).toBeVisible();
});

test('끼워 넣은 스크립트는 실행되지 않는다', async ({ page }) => {
  const ran = await page.evaluate(() => {
    const script = document.createElement('script');

    script.textContent = 'document.title = "끼어듦"';
    document.head.append(script);

    const image = document.createElement('img');

    image.setAttribute('onerror', 'document.title = "끼어듦"');
    image.src = 'data:,';
    document.body.append(image);

    return new Promise<boolean>((resolve) => {
      setTimeout(() => resolve(document.title === '끼어듦'), 500);
    });
  });

  expect(ran).toBe(false);
});

test('다른 주소로는 요청을 보내지 못한다', async ({ context, page }) => {
  const sent: string[] = [];

  await context.route('https://other.example.com/**', async (route) => {
    sent.push(route.request().url());
    await route.fulfill({ status: 200, headers: { 'Access-Control-Allow-Origin': '*' } });
  });

  const result = await page.evaluate(async () => {
    const image = new Image();

    image.src = 'https://other.example.com/image?token=1';

    return fetch('https://other.example.com/fetch?token=1').then(
      () => '보냄',
      () => '막힘'
    );
  });

  expect(result).toBe('막힘');
  expect(sent).toEqual([]);
});
