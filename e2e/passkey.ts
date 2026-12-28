import { generateKeyPairSync } from 'node:crypto';

import type { Page } from '@playwright/test';

/** 가짜 인증기에 미리 넣어 두는 패스키의 번호. fakeServer의 passkeyId로 넘기면 로그인할 때 이 패스키로 확인한다 */
export const PASSKEY_ID = Buffer.from('registered-passkey').toString('base64url');

/**
 * 지문까지 확인해 주는 가짜 인증기를 브라우저에 단다. 등록해 둔 패스키(PASSKEY_ID)도 넣어 둔다.
 * (https://chromedevtools.github.io/devtools-protocol/tot/WebAuthn/)
 */
export async function addPasskeyDevice(page: Page) {
  const client = await page.context().newCDPSession(page);

  await client.send('WebAuthn.enable');

  const { authenticatorId } = await client.send('WebAuthn.addVirtualAuthenticator', {
    options: {
      protocol: 'ctap2',
      transport: 'internal',
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  });
  const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });

  await client.send('WebAuthn.addCredential', {
    authenticatorId,
    credential: {
      credentialId: Buffer.from(PASSKEY_ID, 'base64url').toString('base64'),
      isResidentCredential: true,
      rpId: 'localhost',
      privateKey: privateKey.export({ format: 'der', type: 'pkcs8' }).toString('base64'),
      userHandle: Buffer.from('admin').toString('base64'),
      signCount: 1,
    },
  });

  return {
    /** false면 지문이 맞지 않는 것처럼 실패한다 */
    setVerified: (isUserVerified: boolean) =>
      client.send('WebAuthn.setUserVerified', { authenticatorId, isUserVerified }),
  };
}
