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
   * Frontmatter key that turns a note's short link on (`true`) or off (`false`), or sets its ID,
   * e.g. to keep its short link after the note moved. Default `"shortlink"`; `""` (or `false`)
   * ignores the frontmatter.
   */
  frontmatterKey: string | false;
  /**
   * Only notes that ask for one get a short link: `shortlink: true` (or an ID) in their
   * frontmatter. Default `false`: every note gets one, unless its frontmatter says
   * `shortlink: false`. With `optIn`, any other value (not `true` or a valid ID) gives no short
   * link. Needs a `frontmatterKey`.
   */
  optIn: boolean;
}

declare module "vfile" {
  interface DataMap {
    /** The page's short link, e.g. `s/k3x9a2bq` (a slug; the redirect is an alias of the page). */
    shortPermalink: string;
  }
}
