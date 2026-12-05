import { h } from "preact";
import type { PluggableList } from "unified";
import type { VFile } from "vfile";
import type { BuildCtx, QuartzTransformerPlugin } from "@quartz-community/types";
import { resolveRelative } from "@quartz-community/utils";
import { frontmatterShortlink, resolveOptions, shortPermalinkId } from "./id";
import type { FullSlug, QuartzPluginData, ShortPermalinksOptions } from "./types";

const warned = new Set<string>();
function warnOnce(message: string) {
  if (warned.has(message)) return;
  warned.add(message);
  console.warn(`[short-permalinks] ${message}`);
}

/**
 * Gives `file` its short link: `file.data.shortPermalink`, and the same slug added to
 * `file.data.aliases`, so alias-redirects writes the redirect.
 */
export function assignShortPermalink(file: VFile, options: ShortPermalinksOptions): void {
  const relativePath = file.data.relativePath;
  if (typeof relativePath !== "string" || relativePath === "") return;

  let id: string | undefined;
  let enabled = !options.optIn;
  if (options.frontmatterKey !== false) {
    const frontmatter = file.data.frontmatter as Record<string, unknown> | undefined;
    const value = frontmatterShortlink(frontmatter?.[options.frontmatterKey]);
    if (value.invalid) {
      // with optIn, only `true` or a valid ID opts in: a key that holds something else (say a
      // URL, on a site that used `shortlink` for its own purpose) mustn't create short links
      warnOnce(
        `${relativePath}: ${options.frontmatterKey}: ${value.invalid} isn't a valid ID (letters, digits, "-" and "_"); ` +
          (options.optIn ? "no short link (use true or a valid ID)." : "using the generated one."),
      );
    }
    enabled = value.invalid && options.optIn ? false : (value.enabled ?? enabled);
    id = value.id;
  }
  if (!enabled) return;
  id ??= shortPermalinkId(relativePath, options.hashLength);

  const slug = `${options.prefix}/${id}` as FullSlug;
  file.data.shortPermalink = slug;
  const aliases = (file.data.aliases ?? []) as FullSlug[];
  if (!aliases.includes(slug)) file.data.aliases = [...aliases, slug];
}

/** The absolute URL of a short link, or a URL relative to `fromSlug` without a `baseUrl`. */
export function shortPermalinkUrl(
  shortSlug: string,
  baseUrl: string | undefined,
  fromSlug?: string,
): string {
  if (baseUrl) {
    const base = baseUrl.replace(/^https?:\/\//, "").replace(/\/+$/, "");
    return `https://${base}/${shortSlug}`;
  }
  return fromSlug ? resolveRelative(fromSlug as FullSlug, shortSlug as FullSlug) : `/${shortSlug}`;
}

/**
 * Short links for every note (or, with `optIn`, the notes that ask for one): `/s/<id>`, where the
 * ID is a hash of the note's source path (see {@link shortPermalinkId}) or set in its frontmatter. The redirects are written by
 * alias-redirects; the page gets `<link rel="shortlink">`, and its content-index entry a
 * `shortPermalink` field.
 */
export const ShortPermalinks: QuartzTransformerPlugin<Partial<ShortPermalinksOptions>> = (
  userOptions,
) => {
  const options = resolveOptions(userOptions);
  return {
    name: "ShortPermalinks",
    markdownPlugins(): PluggableList {
      return [() => (_tree: unknown, file: VFile) => assignShortPermalink(file, options)];
    },
    externalResources(ctx: BuildCtx) {
      const baseUrl = ctx.cfg?.configuration?.baseUrl;
      return {
        additionalHead: [
          (fileData: QuartzPluginData) =>
            typeof fileData.shortPermalink === "string"
              ? h("link", {
                  rel: "shortlink",
                  href: shortPermalinkUrl(fileData.shortPermalink, baseUrl, fileData.slug),
                })
              : null,
        ],
      };
    },
    extendContentIndex({ fileData }) {
      return typeof fileData.shortPermalink === "string"
        ? { shortPermalink: fileData.shortPermalink }
        : undefined;
    },
  };
};
