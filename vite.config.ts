import { fileURLToPath } from 'node:url';

import babel from '@rolldown/plugin-babel';
import tailwindcss from '@tailwindcss/vite';
import { tanstackRouter } from '@tanstack/router-plugin/vite';
import react, { reactCompilerPreset } from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// 화면과 API를 같은 주소로 부르게 개발 서버가 /api를 넘겨 준다. 운영에서는 CloudFront가 같은 일을 한다.
const apiTarget = process.env.API_PROXY_TARGET ?? 'http://localhost:8080';

export default defineConfig({
  plugins: [
    // 라우터 플러그인은 React 플러그인보다 앞에 둔다
    // (https://tanstack.com/router/latest/docs/framework/react/installation/with-vite)
    tanstackRouter({ target: 'react', autoCodeSplitting: true }),
    react(),
    // React Compiler. 끄려면 이 줄과 위의 babel·reactCompilerPreset import를 지운다(https://react.dev/learn/react-compiler/installation)
    babel({ presets: [reactCompilerPreset()] }),
    tailwindcss(),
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
