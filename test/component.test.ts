import { describe, expect, it } from "vitest";
import { render } from "preact-render-to-string";
import type { VNode } from "preact";
import ShortPermalinkConstructor from "../src/components/ShortPermalink";

const props = (fileData: Record<string, unknown>, cfg: Record<string, unknown> = {}) =>
  ({ fileData, cfg: { locale: "en-US", ...cfg }, displayClass: undefined }) as never;

describe("ShortPermalink component", () => {
  const Component = ShortPermalinkConstructor();

  it("renders a copy button with the absolute short link", () => {
    const html = render(
      Component(
        props({ slug: "notes/page", shortPermalink: "s/abcd1234" }, { baseUrl: "example.com" }),
      ) as VNode,
    );
    expect(html).toContain('class="short-permalink"');
    expect(html).toContain('data-url="https://example.com/s/abcd1234"');
    expect(html).toContain('data-href="../s/abcd1234"');
    expect(html).toContain(">Copy short link<");
    expect(html).not.toContain("short-permalink-url");
  });

  it("without a baseUrl, leaves the absolute URL to the browser", () => {
    const html = render(Component(props({ slug: "page", shortPermalink: "s/abcd1234" })) as VNode);
    expect(html).not.toContain("data-url");
    expect(html).toContain('data-href="./s/abcd1234"');
  });

  it("renders nothing on a page without a short link", () => {
    expect(Component(props({ slug: "tags/x" }))).toBeNull();
  });

  it("shows the link with showUrl", () => {
    const html = render(
      ShortPermalinkConstructor({ showUrl: true })(
        props({ slug: "a", shortPermalink: "s/abcd1234" }, { baseUrl: "example.com" }),
      ) as VNode,
    );
    expect(html).toContain(
      '<code class="short-permalink-url">https://example.com/s/abcd1234</code>',
    );
  });

  it("speaks the site's language, or a related one", () => {
    const ja = render(
      Component(props({ slug: "a", shortPermalink: "s/x" }, { locale: "ja-JP" })) as VNode,
    );
    expect(ja).toContain("短縮リンクをコピー");
    const frCA = render(
      Component(props({ slug: "a", shortPermalink: "s/x" }, { locale: "fr-CA" })) as VNode,
    );
    expect(frCA).toContain("Copier le lien court");
    const unknown = render(
      Component(props({ slug: "a", shortPermalink: "s/x" }, { locale: "xx-XX" })) as VNode,
    );
    expect(unknown).toContain("Copy short link");
  });
});
