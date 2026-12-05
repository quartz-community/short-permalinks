import type {
  QuartzComponent,
  QuartzComponentConstructor,
  QuartzComponentProps,
} from "@quartz-community/types";
import { i18n } from "../i18n";
import { shortPermalinkUrl } from "../transformer";
import { classNames } from "../util/lang";
import style from "./styles/shortPermalink.scss";
// @ts-expect-error - inline script import handled by Quartz bundler
import script from "./scripts/shortPermalink.inline.ts";

export interface ShortPermalinkOptions {
  /** Show the short link itself next to the button, instead of only the button. Default `false`. */
  showUrl?: boolean;
}

/**
 * A button that copies the page's short link. Renders nothing on a page without one (folder
 * and tag pages, or when the short-permalinks transformer isn't enabled).
 */
export default ((opts?: ShortPermalinkOptions) => {
  const showUrl = opts?.showUrl ?? false;

  const ShortPermalink: QuartzComponent = ({
    fileData,
    cfg,
    displayClass,
  }: QuartzComponentProps) => {
    const shortSlug = fileData.shortPermalink;
    if (typeof shortSlug !== "string") return null;
    const strings = i18n(cfg.locale).components.shortPermalink;
    // with a baseUrl, the address to share; without one, the page works it out from where it is
    const url = cfg.baseUrl ? shortPermalinkUrl(shortSlug, cfg.baseUrl) : undefined;
    const href = shortPermalinkUrl(shortSlug, undefined, fileData.slug);
    return (
      <p class={classNames(displayClass, "short-permalink")}>
        <button
          type="button"
          class="short-permalink-copy"
          data-url={url}
          data-href={href}
          data-copied={strings.copied}
          title={url ?? `/${shortSlug}`}
          aria-label={strings.copy}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            width="14"
            height="14"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
            <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
          </svg>
          <span class="short-permalink-label">{strings.copy}</span>
        </button>
        {showUrl && <code class="short-permalink-url">{url ?? `/${shortSlug}`}</code>}
      </p>
    );
  };

  ShortPermalink.css = style;
  ShortPermalink.afterDOMLoaded = script;

  return ShortPermalink;
}) satisfies QuartzComponentConstructor;
