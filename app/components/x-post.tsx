import { EMBED_DEFAULT_SIZE, xPostEmbedUrl, xPostStatusId } from "../lib/x-post.ts";
import { renderScopeOrUndefined } from "../lib/render-scope.ts";

export type XPostProps = {
  url?: string;
};

export function XPost({ url = "" }: XPostProps) {
  const statusId = xPostStatusId(url);

  if (statusId === undefined) {
    return <></>;
  }

  const preview = renderScopeOrUndefined()?.mode === "preview";
  const embedUrl = xPostEmbedUrl(statusId);

  return (
    <figure
      class="embed-x"
      data-x-post={statusId}
      {...(preview ? { "data-embed-src": embedUrl } : {})}
      style={`--embed-width: ${EMBED_DEFAULT_SIZE.width}px; --embed-height: ${EMBED_DEFAULT_SIZE.height}px; --embed-scale: 1`}
    >
      {preview ? null : (
        <iframe
          src={embedUrl}
          title={`X のポスト ${statusId}`}
          loading="lazy"
          scrolling="no"
          allowfullscreen
          referrerpolicy="no-referrer"
        />
      )}
    </figure>
  );
}
