import { SearchInput } from '@baechan/ui/elements/SearchInput';
import { useState } from 'react';

type PostSearchFormProps = {
  /** 지금 찾고 있는 검색어 */
  query?: string;
  onSearch: (query?: string) => void;
};

/** Enter를 눌렀을 때 찾는다. */
export function PostSearchForm({ query = '', onSearch }: PostSearchFormProps) {
  const [text, setText] = useState(query);
  const [shownQuery, setShownQuery] = useState(query);

  // 뒤로 가기로 검색어가 바뀌면 입력칸도 맞춘다
  if (query !== shownQuery) {
    setShownQuery(query);
    setText(query);
  }

  return (
    <form
      role="search"
      className="mt-4 w-full lg:mt-0 lg:w-96"
      onSubmit={(event) => {
        event.preventDefault();

        const next = text.trim();

        // 찾던 것도 없는데 빈 칸으로 찾으면 보던 탭에 그대로 둔다
        if (next || query) {
          onSearch(next || undefined);
        }
      }}
    >
      <SearchInput
        variant="outline"
        enterKeyHint="search"
        aria-label="글 검색"
        placeholder="제목, 닉네임, 글 주소, 원문 링크"
        value={text}
        onChange={(event) => setText(event.target.value)}
        onClear={() => {
          setText('');

          if (query) {
            onSearch();
          }
        }}
      />
    </form>
  );
}
