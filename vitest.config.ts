import { readFileSync } from "node:fs";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // as in the build (tsup.config.ts): client scripts and styles are imported as text
  plugins: [
    {
      name: "inline-as-text",
      enforce: "pre",
      load(id) {
        if (id.endsWith(".inline.ts") || id.endsWith(".scss")) {
          return `export default ${JSON.stringify(readFileSync(id, "utf8"))};`;
        }
      },
    },
  ],
  test: {
    environment: "node",
    include: ["test/**/*.test.ts"],
    reporters: ["default"],
  },
});
