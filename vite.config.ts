import { fileURLToPath } from 'node:url';

import babel from '@rolldown/plugin-babel';
import tailwindcss from '@tailwindcss/vite';
import { tanstackRouter } from '@tanstack/router-plugin/vite';
import react, { reactCompilerPreset } from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

// 화면과 API를 같은 주소로 부르게 개발 서버가 /api를 넘겨 준다. 운영에서는 CloudFront가 같은 일을 한다.
const apiTarget = process.env.API_PROXY_TARGET ?? 'http://localhost:8080';

// React Compiler가 처리하지 못하는 함수를 만나면 운영 빌드는 그 함수만 건너뛰고, pnpm check:compiler는 실패한다
// (https://react.dev/reference/react-compiler/panicThreshold)
const panicThreshold = process.env.REACT_COMPILER_STRICT ? 'all_errors' : 'none';

// 브라우저에게 이 화면이 쓸 수 있는 것을 알려 주는 정책(CSP). 끼어든 스크립트가 실행되거나 다른 주소로 요청을 보내지 못하게 한다.
// 외부 주소를 새로 쓰면 여기에 더한다. style-src의 'unsafe-inline'은 알림 부품이 인라인 스타일을 써서 필요하다.
// frame-ancestors는 meta 태그에서 듣지 않아 CloudFront가 응답 헤더로 붙인다(link-sphere-infra functions/admin-site/headers.js).
const CSP = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "base-uri 'none'",
  "form-action 'self'",
].join('; ');

// 개발 서버는 인라인 스크립트로 새로고침을 붙이므로 빌드할 때만 넣는다
function cspMeta(): Plugin {
  const charset = '<meta charset="UTF-8" />';

  return {
    name: 'csp-meta',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        // 정책은 이 태그 뒤에 오는 것에만 걸리므로 가장 앞에 둔다
        if (!html.includes(charset)) {
          throw new Error(`index.html에 ${charset}가 없어 CSP를 넣지 못했다.`);
        }

        return html.replace(
          charset,
          `${charset}\n    <meta http-equiv="Content-Security-Policy" content="${CSP}" />`
        );
      },
    },
  };
}

export default defineConfig({
  plugins: [
    // 라우터 플러그인은 React 플러그인보다 앞에 둔다
    // (https://tanstack.com/router/latest/docs/framework/react/installation/with-vite)
    tanstackRouter({ target: 'react', autoCodeSplitting: true }),
    react(),
    // React Compiler. 끄려면 이 줄과 위의 babel·reactCompilerPreset import를 지운다(https://react.dev/learn/react-compiler/installation)
    // @babel/core는 7에 둔다. 8에서는 구조 분해에 기본값을 쓴 함수를 오류 없이 건너뛴다(https://github.com/react/react/issues/37406)
    babel({ presets: [reactCompilerPreset({ panicThreshold })] }),
    tailwindcss(),
    cspMeta(),
  ],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: {
    port: 31120,
    strictPort: true,
    proxy: { '/api': { target: apiTarget, changeOrigin: true } },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
