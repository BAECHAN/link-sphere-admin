/**
 * 로그인한 뒤 돌아갈 주소. 이 사이트 안의 경로만 받는다.
 * 주소창의 값이라 아무나 만들 수 있다. `//other.example`이나 `/\other.example`은 브라우저가 다른 사이트로 읽는다.
 * 탭과 줄바꿈은 브라우저가 지우고 읽어서 함께 막는다.
 */
export function toRedirectPath(value: unknown): string | undefined {
  return typeof value === 'string' && /^\/(?![/\\])[^\t\n\r]*$/.test(value) ? value : undefined;
}
