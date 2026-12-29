import { ExternalLink } from 'lucide-react';
import type { ReactNode } from 'react';

import type { components } from '@/api/openapi.gen';
import { HostLink } from '@/shared/HostLink';

import type { CardBody } from './card-text';

const MEMBER_SITE_URL = 'https://linksphere.click';

type Target = components['schemas']['ModerationTargetResponse'];
type Content = components['schemas']['ModerationContentResponse'];

type ContentTextProps = CardBody & { target: Target };

/** 신고했거나 숨긴 글과 댓글의 글자. 신고한 뒤에 바뀌었으면 둘을 나란히 보인다. */
export function ContentText({ target, note, contents }: ContentTextProps) {
  const [first, second] = contents;
  const Text = target.type === 'POST' ? PostText : CommentText;
  const place = target.type === 'COMMENT' && target.post && <CommentPlace target={target} />;

  return (
    <>
      {note && <p className="text-xs text-fg-neutral-muted not-last:mb-2 only:text-sm">{note}</p>}
      {first && second ? (
        <>
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-3">
            <dt className="pt-1 text-xs text-fg-neutral-muted">신고할 때</dt>
            <dd>
              <Text content={first} />
            </dd>
            <dt className="pt-1 text-xs text-fg-neutral-muted">지금</dt>
            <dd>
              <Text content={second} />
            </dd>
          </dl>
          {place && <LinkRow>{place}</LinkRow>}
        </>
      ) : (
        first && <Text content={first}>{place}</Text>
      )}
    </>
  );
}

function PostText({ content: { title, text, url } }: { content: Content }) {
  return (
    <>
      {title && <p className="font-medium wrap-anywhere">{title}</p>}
      {text && <p className="mt-1 text-sm wrap-anywhere text-fg-neutral-muted">{text}</p>}
      {url && (
        <div className="flex text-xs text-fg-neutral-muted not-first:mt-1">
          <HostLink url={url} />
        </div>
      )}
    </>
  );
}

type CommentTextProps = { content: Content; children?: ReactNode };

function CommentText({ content: { text, imageUrls }, children }: CommentTextProps) {
  return (
    <>
      {text && <p className="font-medium wrap-anywhere whitespace-pre-wrap">{text}</p>}
      {(children || imageUrls.length > 0) && (
        <LinkRow>
          {children}
          {/* 불법촬영물일 수 있어 화면에 바로 띄우지 않고, 볼 사람이 눌러서 연다 */}
          {imageUrls.map((url, index) => (
            <TextLink key={url} href={url}>
              {imageUrls.length === 1 ? '사진 1장 보기' : `사진 ${index + 1} 보기`}
            </TextLink>
          ))}
        </LinkRow>
      )}
    </>
  );
}

/** 어느 글에 단 댓글인지. 회원 사이트에서 열리지 않는 글이면 서버가 글의 id를 주지 않는다. */
function CommentPlace({ target: { id, post } }: { target: Target }) {
  return (
    <>
      <span className="wrap-anywhere">‘{post?.title || '제목 없음'}’에 단 댓글</span>
      {post?.id && (
        <TextLink href={`${MEMBER_SITE_URL}/post/${post.id}#comment-${id}`}>
          앞뒤 댓글 보기
        </TextLink>
      )}
    </>
  );
}

const LinkRow = ({ children }: { children: ReactNode }) => (
  <p className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-fg-neutral-muted not-first:mt-1">
    {children}
  </p>
);

const TextLink = ({ href, children }: { href: string; children: ReactNode }) => (
  <a
    href={href}
    target="_blank"
    rel="noreferrer"
    className="inline-flex items-center gap-1 underline underline-offset-2"
  >
    {children}
    <ExternalLink aria-hidden className="size-3 shrink-0" />
    <span className="sr-only">새 탭에서 열기</span>
  </a>
);
