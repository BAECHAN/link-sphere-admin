import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

/** 밝은 화면과 어두운 화면에서 접근성 위반이 없는지 본다. */
export async function expectAccessible(page: Page) {
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    await expect(page.locator('html')).toHaveClass(new RegExp(colorScheme));
    // 색이 바뀌는 도중에 재면 없는 대비 위반이 잡힌다
    await page.evaluate(() =>
      Promise.all(document.getAnimations().map(({ finished }) => finished))
    );

    const { violations } = await new AxeBuilder({ page }).analyze();

    expect(violations.map(({ id, nodes }) => [id, nodes.map(({ html }) => html)])).toEqual([]);
  }
}
