/** 처음, 끝, 지금 쪽과 그 앞뒤(첫 쪽이면 3쪽까지)만 남기고 나머지는 '…'로 줄인다. 한 쪽만 빠질 자리에는 그 번호를 그대로 적는다. */
export function pageNumbers(current: number, last: number): (number | '…')[] {
  const middle = Math.max(2, Math.min(current, last - 1));
  const shown = [1, middle - 1, middle, middle + 1, last]
    .filter((page) => page >= 1 && page <= last)
    .filter((page, index, pages) => pages.indexOf(page) === index)
    .sort((a, b) => a - b);

  return shown.flatMap((page, index) => {
    const gap = page - (shown[index - 1] ?? 0) - 1;

    if (gap === 0) {
      return [page];
    }

    return gap === 1 ? [page - 1, page] : ['…' as const, page];
  });
}
