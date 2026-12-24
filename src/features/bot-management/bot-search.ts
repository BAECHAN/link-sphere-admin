/** 주소에 남는 조건. 비어 있으면 모든 봇의 출처를 본다. */
export type BotSearch = {
  /** 고른 봇의 id */
  bot?: string;
};

/** 주소창의 값이라 아무 글자나 올 수 있다. 없는 봇인지는 목록을 받은 뒤에 안다. */
export const toBotSearch = (search: Record<string, unknown>): BotSearch => ({
  bot: typeof search.bot === 'string' ? search.bot : undefined,
});
