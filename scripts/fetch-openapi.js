// 서버의 OpenAPI 스펙을 받아 src/api/openapi.json으로 저장한다. CI의 `pnpm codegen`은 이 사본만 읽어
// 서버 배포 시점과 상관없이 늘 같은 결과를 낸다. link-sphere_FE_NEW의 scripts/fetch-openapi.js를 본떴다.
import { writeFileSync } from 'node:fs';

const SOURCES = {
  prod: 'https://linksphere.click/api',
  local: 'http://localhost:8080/api',
};
const from = process.argv.find((arg) => arg.startsWith('--from='))?.slice('--from='.length);
const BASE_URL = SOURCES[from ?? 'prod'];

if (!BASE_URL) {
  throw new Error(`--from은 prod나 local이어야 한다: ${from}`);
}

// 응답의 키 순서는 매번 같다는 보장이 없다. 정렬해야 바뀐 것만 diff에 남는다
function sortKeys(value) {
  if (Array.isArray(value)) {
    return value.map(sortKeys);
  }

  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((key) => [key, sortKeys(value[key])])
    );
  }

  return value;
}

const response = await fetch(`${BASE_URL}/v3/api-docs`);

if (!response.ok) {
  throw new Error(`스펙 요청 실패: HTTP ${response.status}`);
}

const spec = await response.json();

// servers에는 요청한 주소가 그대로 들어가 어디서 받았는지에 따라 달라진다
delete spec.servers;

writeFileSync(
  new URL('../src/api/openapi.json', import.meta.url),
  `${JSON.stringify(sortKeys(spec), null, 2)}\n`
);
