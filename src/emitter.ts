import fs from "node:fs/promises";
import path from "node:path";
import type { BuildCtx, ProcessedContent, QuartzEmitterPlugin } from "@quartz-community/types";
import { resolveOptions } from "./id";
import type { ShortPermalinksOptions } from "./types";

/** Short link → the source files that have it, in path order. */
export function shortPermalinkOwners(content: ProcessedContent[]): Map<string, string[]> {
  const owners = new Map<string, string[]>();
  for (const [, file] of content) {
    const slug = file.data.shortPermalink;
    if (typeof slug !== "string") continue;
    const source = String(file.data.relativePath ?? file.data.slug ?? "");
    owners.set(slug, [...(owners.get(slug) ?? []), source].sort());
  }
  return owners;
}

/** Every address a page is published at: its slug and its aliases (short links included). */
function publishedAddresses(content: ProcessedContent[]): Set<string> {
  const addresses = new Set<string>();
  for (const [, file] of content) {
    if (typeof file.data.slug === "string") addresses.add(file.data.slug);
    for (const alias of (file.data.aliases ?? []) as string[]) addresses.add(alias);
  }
  return addresses;
}

/**
 * The part of short-permalinks that sees the whole site (the transformer sees one note at a
 * time). It writes no files:
 *
 * - it warns when two notes have the same short link (alias-redirects then keeps one redirect),
 *   or when a note's short link is another page's address (alias-redirects skips it);
 * - it warns when alias-redirects isn't enabled, as nothing writes the redirects then;
 * - while serving, it removes the redirect of a short link no published note has any more: the
 *   note moved, was renamed or deleted, got another ID, or became a draft. alias-redirects writes
 *   redirects but never removes one, and (up to 1.0.5) writes them for every changed note while
 *   serving, drafts included. It runs after alias-redirects (order 70 > 50) for this.
 */
export const ShortPermalinksCheck: QuartzEmitterPlugin<Partial<ShortPermalinksOptions>> = (
  userOptions,
) => {
  // the same options as the transformer; checked here too, so a typo fails either way
  resolveOptions(userOptions);
  let previous = new Set<string>();
  const reported = new Set<string>();

  function check(ctx: BuildCtx, content: ProcessedContent[]) {
    const owners = shortPermalinkOwners(content);
    const pages = new Set(
      content
        .map(([, file]) => file.data.slug)
        .filter((slug): slug is NonNullable<typeof slug> => typeof slug === "string"),
    );
    for (const [slug, sources] of owners) {
      let message: string | undefined;
      if (sources.length > 1) {
        message =
          `/${slug} is the short link of ${sources.join(", ")}; only one redirect is kept. ` +
          `Set another ID in the frontmatter of all but one, or raise hashLength.`;
      } else if (pages.has(slug as never)) {
        message = `/${slug} (the short link of ${sources[0]}) is the address of a page; the page stays and there's no short link.`;
      }
      if (message && !reported.has(message)) {
        reported.add(message);
        console.warn(`[short-permalinks] ${message}`);
      }
    }
    const plugins = (ctx.cfg as { plugins?: { emitters?: { name: string }[] } } | undefined)
      ?.plugins;
    const names = new Set(plugins?.emitters?.map((emitter) => emitter.name));
    if (owners.size > 0 && plugins && !names.has("AliasRedirects")) {
      const message =
        "@quartz-community/alias-redirects isn't enabled, so no short link redirects anywhere. Enable it in quartz.config.yaml.";
      if (!reported.has(message)) {
        reported.add(message);
        console.warn(`[short-permalinks] ${message}`);
      }
    }
    return owners;
  }

  return {
    name: "ShortPermalinksCheck",
    async emit(ctx, content) {
      previous = new Set(check(ctx, content).keys());
      return [];
    },
    async partialEmit(ctx, content, _resources, changeEvents) {
      const current = new Set(check(ctx, content).keys());
      const addresses = publishedAddresses(content);
      const stale = new Set(previous);
      // changed notes the filters removed (drafts, …): their short link mustn't redirect
      for (const event of changeEvents) {
        const slug = event.file?.data.shortPermalink;
        if (typeof slug === "string") stale.add(slug);
      }
      for (const slug of stale) {
        if (current.has(slug) || addresses.has(slug)) continue;
        await fs.rm(path.join(ctx.argv.output, `${slug}.html`), { force: true });
      }
      previous = current;
      return [];
    },
  };
};
