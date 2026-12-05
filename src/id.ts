import { createHash } from "node:crypto";
import type { ShortPermalinksOptions } from "./types";

export const defaultOptions: ShortPermalinksOptions = {
  prefix: "s",
  hashLength: 8,
  frontmatterKey: "shortlink",
};

export const MIN_HASH_LENGTH = 4;
export const MAX_HASH_LENGTH = 32;

/** IDs set in frontmatter: letters, digits, `-` and `_`, starting with a letter or digit. */
const PINNED_ID = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;

/**
 * The ID of a source file: its path (relative to the content folder) hashed with SHA-256, in
 * lowercase base 36. The path is Unicode-normalized (NFC) and `/`-separated first, so a name
 * spelled with combining characters (macOS) or a Windows path gives the same ID.
 *
 * Lowercase only: an ID reads the same aloud, survives being typed, and can't clash with
 * another one on a case-insensitive file system or host.
 */
export function shortPermalinkId(sourcePath: string, length = defaultOptions.hashLength): string {
  checkHashLength(length);
  const path = sourcePath.replace(/\\/g, "/").replace(/^\/+/, "").normalize("NFC");
  const digest = BigInt(`0x${createHash("sha256").update(path).digest("hex")}`);
  // the low-order digits: every one is (nearly) uniform, unlike the leading digits of the
  // whole number
  return (digest % 36n ** BigInt(length)).toString(36).padStart(length, "0");
}

function checkHashLength(length: number) {
  if (!Number.isInteger(length) || length < MIN_HASH_LENGTH || length > MAX_HASH_LENGTH) {
    throw new Error(
      `short-permalinks: hashLength must be a whole number from ${MIN_HASH_LENGTH} to ${MAX_HASH_LENGTH}, not ${length}`,
    );
  }
}

/** The folder of the short links, without leading or trailing slashes (`/s/` → `s`). */
export function normalizePrefix(prefix: string): string {
  const segments = String(prefix)
    .replace(/\\/g, "/")
    .split("/")
    .filter((segment) => segment.length > 0);
  if (
    segments.length === 0 ||
    segments.some((segment) => segment === "." || segment === ".." || !/^[\w.-]+$/u.test(segment))
  ) {
    throw new Error(
      `short-permalinks: prefix must be a folder such as "s" or "go/to" (letters, digits, "-", "_", "."), not ${JSON.stringify(prefix)}`,
    );
  }
  return segments.join("/");
}

/** Options with defaults applied, checked. Throws on an invalid option. */
export function resolveOptions(
  userOptions: Partial<ShortPermalinksOptions> = {},
): ShortPermalinksOptions {
  const options = { ...defaultOptions, ...userOptions };
  checkHashLength(options.hashLength);
  // "" (what the option schema allows) or false: frontmatter doesn't set IDs
  const frontmatterKey = options.frontmatterKey === "" ? false : options.frontmatterKey;
  if (frontmatterKey !== false && typeof frontmatterKey !== "string") {
    throw new Error(
      'short-permalinks: frontmatterKey must be a frontmatter key, or "" to ignore IDs in frontmatter',
    );
  }
  return { ...options, frontmatterKey, prefix: normalizePrefix(options.prefix) };
}

/** A page's ID set in frontmatter, if it is a valid one; otherwise undefined and why. */
export function pinnedId(value: unknown): { id?: string; invalid?: string } {
  if (value === undefined || value === null || value === "") return {};
  const id = typeof value === "number" ? String(value) : value;
  if (typeof id !== "string" || !PINNED_ID.test(id)) {
    return { invalid: JSON.stringify(value) };
  }
  return { id };
}
