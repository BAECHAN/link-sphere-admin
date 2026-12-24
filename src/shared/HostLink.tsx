import { ExternalLink } from 'lucide-react';

/** 사이트 이름만 보이는 링크. 새 탭에서 연다. */
export function HostLink({ url }: { url: string }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="relative z-1 inline-flex min-w-0 items-center gap-1 hover:underline"
    >
      <span className="truncate">{URL.canParse(url) ? new URL(url).host : url}</span>
      <ExternalLink aria-hidden className="size-3 shrink-0" />
      <span className="sr-only">새 탭에서 열기</span>
    </a>
  );
}
