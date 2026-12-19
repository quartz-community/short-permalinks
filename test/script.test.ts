/* eslint-disable no-restricted-syntax -- a fake element that counts its listeners, not page code */
import ts from "typescript";
import { afterEach, describe, expect, it, vi } from "vitest";
// @ts-expect-error - imported as text (vitest.config.ts), as the build does
import source from "../src/components/scripts/shortPermalink.inline.ts";

/** The script as a page gets it: TypeScript stripped. */
const script = ts.transpileModule(source as string, {
  compilerOptions: { target: ts.ScriptTarget.ES2020 },
}).outputText;

/** A copy button: an element that counts its click listeners. */
class Button extends EventTarget {
  listeners = 0;
  override addEventListener(...args: Parameters<EventTarget["addEventListener"]>) {
    this.listeners++;
    super.addEventListener(...args);
  }
  override removeEventListener(...args: Parameters<EventTarget["removeEventListener"]>) {
    this.listeners--;
    super.removeEventListener(...args);
  }
}
const button = () => new Button();

/** Something `querySelectorAll(".short-permalink-copy")` finds these buttons in. */
const container = (buttons: Button[]) => ({
  querySelectorAll: (selector: string) => (selector === ".short-permalink-copy" ? buttons : []),
});

function page(buttons: Button[]) {
  const cleanups: (() => void)[] = [];
  const document = Object.assign(new EventTarget(), container(buttons));
  vi.stubGlobal("document", document);
  vi.stubGlobal("window", { addCleanup: (fn: () => void) => cleanups.push(fn) });
  new Function(script)();
  return {
    nav: () => document.dispatchEvent(new CustomEvent("nav")),
    popover: (element: unknown) =>
      document.dispatchEvent(new CustomEvent("popover", { detail: { element } })),
    cleanup: () => cleanups.splice(0).forEach((fn) => fn()),
  };
}

describe("short permalink script", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("sets up the page's buttons on `nav` and removes them on cleanup", () => {
    const own = button();
    const p = page([own]);
    p.nav();
    expect(own.listeners).toBe(1);
    p.cleanup();
    expect(own.listeners).toBe(0);
  });

  it("sets up the button of a popover preview (Quartz 5.6+), and only that one", () => {
    const own = button();
    const p = page([own]);
    p.nav();
    const previewed = button();
    p.popover(container([previewed]));
    expect(previewed.listeners).toBe(1);
    expect(own.listeners).toBe(1);
    p.cleanup();
    expect(previewed.listeners).toBe(0);
  });

  it("ignores a popover event without an element", () => {
    const p = page([]);
    expect(() => p.popover(undefined)).not.toThrow();
  });
});
