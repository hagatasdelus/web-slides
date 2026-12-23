import { describe, expect, test } from "vitest";

import { importSpecifiers } from "../../scripts/check-latex-math.ts";

describe("the math import checker", () => {
  test("finds static, side-effect, dynamic and CommonJS imports", () => {
    const source = `import "katex/dist/katex.min.css";
import { renderToString } from "katex";
export { default as katex } from "rehype-katex";
const dynamic = import("katex/dist/katex.mjs");
const commonjs = require("rehype-katex");`;

    expect(importSpecifiers(source)).toEqual([
      "katex/dist/katex.min.css",
      "katex",
      "rehype-katex",
      "katex/dist/katex.mjs",
      "rehype-katex",
    ]);
  });

  test("ignores import-like text in comments and string literals", () => {
    const source = `// import("katex")
/* require("rehype-katex") */
const text = "from 'katex'";
const template = \`import "katex"\`;`;

    expect(importSpecifiers(source)).toEqual([]);
  });

  test("finds imports inside template literal expressions", () => {
    const source = 'const value = `${import("katex")}`;';

    expect(importSpecifiers(source)).toEqual(["katex"]);
  });

  test("ignores import-like text in regex literals", () => {
    const source = `const pattern = /import("katex")/;
const other = /require("rehype-katex")/;`;

    expect(importSpecifiers(source)).toEqual([]);
  });

  test("finds a static template literal import", () => {
    expect(importSpecifiers("const value = import(`katex`);")).toEqual(["katex"]);
  });
});
