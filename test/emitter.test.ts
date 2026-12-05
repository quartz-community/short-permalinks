import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs/promises";
import path from "node:path";
import { tmpdir } from "node:os";
import type { QuartzConfig } from "@quartz-community/types";
import { ShortPermalinksCheck, shortPermalinkOwners } from "../src/emitter";
import { createCtx, createProcessedContent } from "./helpers";

const page = (relativePath: string, shortPermalink?: string, aliases: string[] = []) =>
  createProcessedContent({
    relativePath,
    slug: relativePath.replace(/\.md$/, ""),
    ...(shortPermalink && { shortPermalink, aliases: [...aliases, shortPermalink] }),
    ...(!shortPermalink && aliases.length > 0 && { aliases }),
  } as never);

const withAliasRedirects = { plugins: { emitters: [{ name: "AliasRedirects" }] } };

let output: string;
let warn: ReturnType<typeof vi.spyOn>;
beforeEach(async () => {
  output = await fs.mkdtemp(path.join(tmpdir(), "short-permalinks-"));
  warn = vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(async () => {
  warn.mockRestore();
  await fs.rm(output, { recursive: true, force: true });
});

const ctxWith = (cfg: object = withAliasRedirects) =>
  createCtx({ argv: { output }, cfg: cfg as unknown as QuartzConfig });
const warnings = () => warn.mock.calls.map((call) => String(call[0]));

describe("shortPermalinkOwners", () => {
  it("lists the source files of every short link", () => {
    const owners = shortPermalinkOwners([page("b.md", "s/x"), page("a.md", "s/x"), page("c.md")]);
    expect([...owners]).toEqual([["s/x", ["a.md", "b.md"]]]);
  });
});

describe("ShortPermalinksCheck", () => {
  it("writes no files", async () => {
    expect(
      await ShortPermalinksCheck().emit(ctxWith(), [page("a.md", "s/x")], {} as never),
    ).toEqual([]);
  });

  it("warns when two notes have the same short link, once", async () => {
    const emitter = ShortPermalinksCheck();
    const content = [page("a.md", "s/same"), page("b.md", "s/same")];
    await emitter.emit(ctxWith(), content, {} as never);
    await emitter.partialEmit!(ctxWith(), content, {} as never, []);
    expect(warnings()).toEqual([
      expect.stringContaining("/s/same is the short link of a.md, b.md; only one redirect is kept"),
    ]);
  });

  it("warns when a short link is another page's address", async () => {
    await ShortPermalinksCheck().emit(
      ctxWith(),
      [page("a.md", "s/taken"), page("s/taken.md")],
      {} as never,
    );
    expect(warnings()).toEqual([expect.stringContaining("/s/taken (the short link of a.md)")]);
  });

  it("warns when alias-redirects isn't enabled", async () => {
    await ShortPermalinksCheck().emit(
      ctxWith({ plugins: { emitters: [{ name: "Other" }] } }),
      [page("a.md", "s/x")],
      {} as never,
    );
    expect(warnings()).toEqual([expect.stringContaining("alias-redirects isn't enabled")]);
  });

  it("while serving, removes the redirect of a short link no note has any more", async () => {
    const emitter = ShortPermalinksCheck();
    await fs.mkdir(path.join(output, "s"));
    for (const id of ["moved", "kept", "taken"]) {
      await fs.writeFile(path.join(output, "s", `${id}.html`), "redirect");
    }
    await emitter.emit(
      ctxWith(),
      [page("a.md", "s/moved"), page("b.md", "s/kept"), page("c.md", "s/taken")],
      {} as never,
    );

    // a.md moved (new ID); c.md got another ID, but another page now has s/taken as an alias
    await emitter.partialEmit!(
      ctxWith(),
      [
        page("new/a.md", "s/new"),
        page("b.md", "s/kept"),
        page("c.md", "s/c2"),
        page("d.md", undefined, ["s/taken"]),
      ],
      {} as never,
      [],
    );
    const left = (await fs.readdir(path.join(output, "s"))).sort();
    expect(left).toEqual(["kept.html", "taken.html"]);
  });

  it("while serving, removes the redirect alias-redirects wrote for a changed draft", async () => {
    const emitter = ShortPermalinksCheck();
    await fs.mkdir(path.join(output, "s"));
    await fs.writeFile(path.join(output, "s", "draft.html"), "redirect");
    await fs.writeFile(path.join(output, "s", "pub.html"), "redirect");
    const published = [page("pub.md", "s/pub")];
    await emitter.emit(ctxWith(), published, {} as never);
    const [, draftFile] = page("draft.md", "s/draft");
    const [, pubFile] = published[0]!;
    await emitter.partialEmit!(
      ctxWith(),
      published,
      {} as never,
      [
        { type: "change", path: "draft.md", file: draftFile },
        { type: "change", path: "pub.md", file: pubFile },
      ] as never,
    );
    expect(await fs.readdir(path.join(output, "s"))).toEqual(["pub.html"]);
  });
});
