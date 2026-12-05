export type {
  BuildCtx,
  ChangeEvent,
  FullSlug,
  ProcessedContent,
  QuartzEmitterPlugin,
  QuartzPluginData,
  QuartzTransformerPlugin,
  StaticResources,
} from "@quartz-community/types";

export interface ShortPermalinksOptions {
  /** Folder the short links live in: `s` gives `/s/<id>`. Default `"s"`. */
  prefix: string;
  /** Length of a page's ID (lowercase letters and digits). Default `8`; `4` to `32`. */
  hashLength: number;
  /**
   * Frontmatter key that sets a page's ID, e.g. to keep its short link after the note moved.
   * Default `"shortlink"`; `""` (or `false`) ignores IDs in frontmatter.
   */
  frontmatterKey: string | false;
}

declare module "vfile" {
  interface DataMap {
    /** The page's short link, e.g. `s/k3x9a2bq` (a slug; the redirect is an alias of the page). */
    shortPermalink: string;
  }
}
