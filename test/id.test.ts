import { describe, expect, it } from "vitest";
import { frontmatterShortlink, normalizePrefix, resolveOptions, shortPermalinkId } from "../src/id";

describe("shortPermalinkId", () => {
  // Shared short links break if an ID ever changes: these values must stay the same in every
  // version of the plugin.
  it("gives the same IDs as every earlier version", () => {
    expect(shortPermalinkId("index.md")).toBe("5v4m3yzp");
    expect(shortPermalinkId("2024-07/week30/C言語を学びたての人のための電卓自作.md")).toBe(
      "za78wn39",
    );
    expect(shortPermalinkId("notes/My Note.md", 12)).toBe("xqjcb3fw822s");
  });

  it("uses lowercase letters and digits, as many as asked for", () => {
    for (const length of [4, 8, 13, 32]) {
      const id = shortPermalinkId("notes/a.md", length);
      expect(id).toMatch(new RegExp(`^[0-9a-z]{${length}}$`));
    }
  });

  it("is stable, and differs between paths", () => {
    expect(shortPermalinkId("notes/a.md", 8)).toBe(shortPermalinkId("notes/a.md", 8));
    expect(shortPermalinkId("notes/a.md", 8)).not.toBe(shortPermalinkId("notes/b.md", 8));
  });

  it("gives composed and decomposed spellings of a name the same ID (macOS file names)", () => {
    const composed = "café/résumé.md".normalize("NFC");
    const decomposed = composed.normalize("NFD");
    expect(decomposed).not.toBe(composed);
    expect(shortPermalinkId(decomposed)).toBe(shortPermalinkId(composed));
  });

  it("gives Windows and POSIX paths, with or without a leading slash, the same ID", () => {
    const id = shortPermalinkId("notes/sub/page.md");
    expect(shortPermalinkId("notes\\sub\\page.md")).toBe(id);
    expect(shortPermalinkId("/notes/sub/page.md")).toBe(id);
  });

  it("distinguishes paths that differ only in case or extension", () => {
    expect(shortPermalinkId("Notes/A.md")).not.toBe(shortPermalinkId("notes/a.md"));
    expect(shortPermalinkId("a.md")).not.toBe(shortPermalinkId("a.txt"));
  });

  it("spreads IDs evenly: every character occurs at every position", () => {
    const seen = Array.from({ length: 8 }, () => new Set<string>());
    for (let i = 0; i < 3000; i++) {
      const id = shortPermalinkId(`notes/${i}.md`);
      [...id].forEach((char, position) => seen[position]!.add(char));
    }
    for (const chars of seen) expect(chars.size).toBe(36);
  });

  it("rejects lengths outside 4–32", () => {
    for (const length of [3, 33, 8.5, Number.NaN]) {
      expect(() => shortPermalinkId("a.md", length)).toThrow(/hashLength/);
    }
  });
});

describe("options", () => {
  it("has defaults", () => {
    expect(resolveOptions()).toEqual({
      prefix: "s",
      hashLength: 8,
      frontmatterKey: "shortlink",
      optIn: false,
    });
  });

  it("normalizes the prefix and rejects one outside the site", () => {
    expect(normalizePrefix("/go/to/")).toBe("go/to");
    expect(normalizePrefix("s")).toBe("s");
    for (const bad of ["", "/", "..", "a/../b", "a b", "?"]) {
      expect(() => normalizePrefix(bad)).toThrow(/prefix/);
    }
  });

  it('turns off IDs in frontmatter with "" or false', () => {
    expect(resolveOptions({ frontmatterKey: "" }).frontmatterKey).toBe(false);
    expect(resolveOptions({ frontmatterKey: false }).frontmatterKey).toBe(false);
    expect(() => resolveOptions({ frontmatterKey: 3 as never })).toThrow(/frontmatterKey/);
  });

  it("needs a frontmatterKey for optIn", () => {
    expect(resolveOptions({ optIn: true }).optIn).toBe(true);
    expect(() => resolveOptions({ optIn: true, frontmatterKey: "" })).toThrow(/optIn/);
    expect(() => resolveOptions({ optIn: "yes" as never })).toThrow(/optIn/);
  });

  it("rejects an invalid hashLength", () => {
    expect(() => resolveOptions({ hashLength: 2 })).toThrow(/hashLength/);
  });
});

describe("frontmatterShortlink", () => {
  it("reads an ID: letters, digits, - and _", () => {
    expect(frontmatterShortlink("k3x9a2bq")).toEqual({ enabled: true, id: "k3x9a2bq" });
    expect(frontmatterShortlink("My-Talk_2024")).toEqual({ enabled: true, id: "My-Talk_2024" });
    expect(frontmatterShortlink(2024)).toEqual({ enabled: true, id: "2024" });
  });

  it("reads true and false, also as text", () => {
    expect(frontmatterShortlink(true)).toEqual({ enabled: true });
    expect(frontmatterShortlink("true")).toEqual({ enabled: true });
    expect(frontmatterShortlink(false)).toEqual({ enabled: false });
    expect(frontmatterShortlink("false")).toEqual({ enabled: false });
  });

  it("leaves an empty value to the options", () => {
    expect(frontmatterShortlink(undefined)).toEqual({});
    expect(frontmatterShortlink(null)).toEqual({});
    expect(frontmatterShortlink("")).toEqual({});
  });

  it("reports anything else, which still asks for a short link", () => {
    for (const bad of ["a/b", "../x", "-x", "with space", "日本", ["a"], { a: 1 }]) {
      const value = frontmatterShortlink(bad);
      expect(value.invalid).toBeDefined();
      expect(value.id).toBeUndefined();
      expect(value.enabled).toBe(true);
    }
  });
});
