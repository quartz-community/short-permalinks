import { describe, expect, it, vi } from "vitest";
import { unified } from "unified";
import remarkParse from "remark-parse";
import { VFile } from "vfile";
import { render } from "preact-render-to-string";
import type { VNode } from "preact";
import type { QuartzConfig } from "@quartz-community/types";
import { ShortPermalinks, assignShortPermalink, shortPermalinkUrl } from "../src/transformer";
import { resolveOptions, shortPermalinkId } from "../src/id";
import { createCtx } from "./helpers";

const note = (relativePath: string, data: Record<string, unknown> = {}) => {
  const file = new VFile("");
  file.data = { relativePath, slug: relativePath.replace(/\.md$/, ""), ...data } as never;
  return file;
};

describe("assignShortPermalink", () => {
  const options = resolveOptions();

  it("gives a note its short link and adds it to its aliases", () => {
    const file = note("notes/page.md", { aliases: ["old-name"] });
    assignShortPermalink(file, options);
    const slug = `s/${shortPermalinkId("notes/page.md")}`;
    expect(file.data.shortPermalink).toBe(slug);
    expect(file.data.aliases).toEqual(["old-name", slug]);
  });

  it("creates the aliases when the note has none", () => {
    const file = note("a.md");
    assignShortPermalink(file, options);
    expect(file.data.aliases).toEqual([file.data.shortPermalink]);
  });

  it("doesn't add the alias twice (a note parsed again)", () => {
    const file = note("a.md");
    assignShortPermalink(file, options);
    assignShortPermalink(file, options);
    expect(file.data.aliases).toHaveLength(1);
  });

  it("uses the prefix and idLength", () => {
    const file = note("a.md");
    assignShortPermalink(file, resolveOptions({ prefix: "/go/", idLength: 5 }));
    expect(file.data.shortPermalink).toBe(`go/${shortPermalinkId("a.md", 5)}`);
  });

  it("uses an ID set in frontmatter, e.g. one kept from before the note moved", () => {
    const file = note("moved/page.md", { frontmatter: { shortlink: "k3x9a2bq" } });
    assignShortPermalink(file, options);
    expect(file.data.shortPermalink).toBe("s/k3x9a2bq");
  });

  it("warns about an invalid ID in frontmatter and uses the generated one", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const file = note("bad.md", { frontmatter: { shortlink: "../escape" } });
    assignShortPermalink(file, options);
    expect(file.data.shortPermalink).toBe(`s/${shortPermalinkId("bad.md")}`);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('bad.md: shortlink: "../escape"'));
    warn.mockRestore();
  });

  it("reads another frontmatter key, or none", () => {
    const file = note("a.md", { frontmatter: { short: "mine", shortlink: "other" } });
    assignShortPermalink(file, resolveOptions({ property: "short" }));
    expect(file.data.shortPermalink).toBe("s/mine");
    const ignored = note("a.md", { frontmatter: { shortlink: "other" } });
    assignShortPermalink(ignored, resolveOptions({ property: "" }));
    expect(ignored.data.shortPermalink).toBe(`s/${shortPermalinkId("a.md")}`);
  });

  it("still reads the 1.0/1.1 names hashLength and frontmatterKey", () => {
    const file = note("a.md", { frontmatter: { short: true } });
    assignShortPermalink(file, resolveOptions({ hashLength: 5, frontmatterKey: "short" }));
    expect(file.data.shortPermalink).toBe(`s/${shortPermalinkId("a.md", 5)}`);
    // the new names win when both are set
    const both = resolveOptions({ hashLength: 5, idLength: 6, frontmatterKey: "a", property: "b" });
    expect([both.idLength, both.property]).toEqual([6, "b"]);
    expect(resolveOptions({ frontmatterKey: "" }).property).toBe(false);
  });

  it("leaves out a note whose frontmatter says false", () => {
    const file = note("a.md", { frontmatter: { shortlink: false }, aliases: ["old"] });
    assignShortPermalink(file, options);
    expect(file.data.shortPermalink).toBeUndefined();
    expect(file.data.aliases).toEqual(["old"]);
  });

  it("with optIn, gives a short link only to notes that ask for one", () => {
    const optIn = resolveOptions({ optIn: true });
    const plain = note("plain.md", { frontmatter: { title: "x" } });
    const none = note("none.md");
    const yes = note("yes.md", { frontmatter: { shortlink: true } });
    const pinned = note("pinned.md", { frontmatter: { shortlink: "my-talk" } });
    const no = note("no.md", { frontmatter: { shortlink: false } });
    for (const file of [plain, none, yes, pinned, no]) assignShortPermalink(file, optIn);
    expect(plain.data.shortPermalink).toBeUndefined();
    expect(plain.data.aliases).toBeUndefined();
    expect(none.data.shortPermalink).toBeUndefined();
    expect(no.data.shortPermalink).toBeUndefined();
    expect(yes.data.shortPermalink).toBe(`s/${shortPermalinkId("yes.md")}`);
    expect(pinned.data.shortPermalink).toBe("s/my-talk");
  });

  it("with optIn, an invalid value doesn't opt in (e.g. a key used for something else)", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    for (const value of ["https://bit.ly/abc", "with space", ["a"]]) {
      const file = note(`other-${JSON.stringify(value)}.md`, { frontmatter: { shortlink: value } });
      assignShortPermalink(file, resolveOptions({ optIn: true }));
      expect(file.data.shortPermalink).toBeUndefined();
      expect(file.data.aliases).toBeUndefined();
    }
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("no short link"));
    warn.mockRestore();
  });

  it("with optIn, reads another frontmatter key", () => {
    const file = note("a.md", { frontmatter: { short: true, shortlink: false } });
    assignShortPermalink(file, resolveOptions({ optIn: true, property: "short" }));
    expect(file.data.shortPermalink).toBe(`s/${shortPermalinkId("a.md")}`);
  });

  it("skips a file without a source path", () => {
    const file = new VFile("");
    assignShortPermalink(file, options);
    expect(file.data.shortPermalink).toBeUndefined();
    expect(file.data.aliases).toBeUndefined();
  });
});

describe("ShortPermalinks transformer", () => {
  it("assigns the short link while the markdown is processed", async () => {
    const plugins = ShortPermalinks().markdownPlugins?.(createCtx()) ?? [];
    const file = note("notes/page.md");
    const processor = unified().use(remarkParse).use(plugins);
    await processor.run(processor.parse(file), file);
    expect(file.data.shortPermalink).toBe(`s/${shortPermalinkId("notes/page.md")}`);
  });

  it("throws on an invalid option when the config loads", () => {
    expect(() => ShortPermalinks({ idLength: 100 })).toThrow(/idLength/);
    expect(() => ShortPermalinks({ prefix: "../out" })).toThrow(/prefix/);
  });

  it("adds <link rel=shortlink> to pages that have a short link", () => {
    const ctx = createCtx({
      cfg: { configuration: { baseUrl: "example.com/docs" } } as unknown as QuartzConfig,
    });
    const [head] = ShortPermalinks().externalResources?.(ctx)?.additionalHead ?? [];
    expect(render(head({ slug: "notes/page", shortPermalink: "s/abcd1234" }) as VNode)).toBe(
      '<link rel="shortlink" href="https://example.com/docs/s/abcd1234"/>',
    );
    expect(head({ slug: "tags/x" })).toBeNull();
  });

  it("adds the short link to the page's content-index entry", () => {
    const extend = ShortPermalinks().extendContentIndex!;
    const ctx = createCtx();
    expect(extend({ ctx, fileData: { shortPermalink: "s/abcd1234" }, entry: {} as never })).toEqual(
      { shortPermalink: "s/abcd1234" },
    );
    expect(extend({ ctx, fileData: {}, entry: {} as never })).toBeUndefined();
  });
});

describe("shortPermalinkUrl", () => {
  it("is absolute with a baseUrl, with or without a scheme or trailing slash", () => {
    expect(shortPermalinkUrl("s/abcd1234", "example.com")).toBe("https://example.com/s/abcd1234");
    expect(shortPermalinkUrl("s/abcd1234", "https://example.com/sub/")).toBe(
      "https://example.com/sub/s/abcd1234",
    );
  });

  it("is relative to the page without one", () => {
    expect(shortPermalinkUrl("s/abcd1234", undefined, "notes/sub/page")).toBe("../../s/abcd1234");
    expect(shortPermalinkUrl("s/abcd1234", undefined, "index")).toBe("./s/abcd1234");
    expect(shortPermalinkUrl("s/abcd1234", undefined)).toBe("/s/abcd1234");
  });
});
