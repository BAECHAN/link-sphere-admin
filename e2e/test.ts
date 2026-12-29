import { expect, test as base } from '@playwright/test';

/** 정책(CSP)에 막힌 것이 있으면 실패하는 test. 막혀도 화면에는 드러나지 않을 수 있어, 화면을 여는 테스트는 모두 이것을 쓴다. */
export const test = base.extend<{ cspViolations: void }>({
  cspViolations: [
    async ({ context }, use) => {
      const violations: string[] = [];

      context.on('console', (message) => {
        if (message.text().includes('Content Security Policy')) {
          violations.push(message.text());
        }
      });

      await use();

      expect(violations, 'vite.config.ts의 CSP에 막혔다').toEqual([]);
    },
    { auto: true },
  ],
});
