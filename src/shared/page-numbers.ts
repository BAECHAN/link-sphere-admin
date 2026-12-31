/**
 * 처음과 끝 쪽을 늘 두고 '…'까지 [slots]칸(7 이상의 홀수)에 맞춘다. 쪽이 더 많으면 늘 그만큼을 채워, 쪽을 옮겨도 화살표가
 * 움직이지 않는다.
 */
export function pageNumbers(current: number, last: number, slots: number): (number | '…')[] {
  if (last <= slots) {
    return range(1, last);
  }

  // 한쪽 끝 가까이에서 이어 보이는 쪽 수. 남은 두 칸은 '…'와 반대쪽 끝이다
  const run = slots - 2;
  // 가운데에서 지금 쪽의 앞뒤로 보이는 쪽 수. 양쪽 끝과 '…' 둘이 네 칸을 쓴다
  const around = (slots - 5) / 2;

  if (current <= run - around) {
    return [...range(1, run), '…', last];
  }

  if (current > last - run + around) {
    return [1, '…', ...range(last - run + 1, last)];
  }

  return [1, '…', ...range(current - around, current + around), '…', last];
}

const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, index) => from + index);
