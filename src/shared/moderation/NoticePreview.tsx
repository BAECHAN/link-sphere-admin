import type { Notice } from './notices';

/** 글쓴이가 알림함에서 볼 글을 보내기 전에 보여 준다. */
export function NoticePreview({ notice: { title, note } }: { notice: Notice }) {
  return (
    <section className="space-y-2">
      <h3 className="text-sm font-medium">글쓴이에게 이렇게 보내요</h3>
      <div className="rounded-md bg-bg-neutral-weak p-3 text-sm">
        <p className="font-medium">{title}</p>
        {note && <p className="mt-1 text-fg-neutral-muted">{note}</p>}
      </div>
    </section>
  );
}
