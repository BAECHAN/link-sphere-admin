import type { components } from '@/api/openapi.gen';

type Schemas = components['schemas'];

/** 서버가 준 글자와 브라우저의 패스키를 서로 바꿔 주는 함수는 Chrome 129, Safari 18.4부터 있다. */
export function isPasskeySupported() {
  return (
    typeof PublicKeyCredential !== 'undefined' &&
    'parseCreationOptionsFromJSON' in PublicKeyCredential &&
    'parseRequestOptionsFromJSON' in PublicKeyCredential
  );
}

/** 새 패스키를 만들어 서버에 보낼 글자로 돌려준다. 취소하면 DOMException을 던진다. */
export async function createPasskey(options: Schemas['PasskeyCreationOptions']) {
  const credential = await navigator.credentials.create({
    publicKey: PublicKeyCredential.parseCreationOptionsFromJSON(
      // 서버 스펙에는 정해진 값(required 등)이 string으로만 적혀 있다
      options as PublicKeyCredentialCreationOptionsJSON
    ),
  });

  return JSON.stringify(credential);
}

/** 등록해 둔 패스키로 본인인지 확인받고 서버에 보낼 글자로 돌려준다. 취소하면 DOMException을 던진다. */
export async function signWithPasskey(options: Schemas['PasskeyRequestOptions']) {
  const credential = await navigator.credentials.get({
    publicKey: PublicKeyCredential.parseRequestOptionsFromJSON(options),
  });

  return JSON.stringify(credential);
}
