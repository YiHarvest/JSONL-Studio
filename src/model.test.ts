import { describe, expect, it, vi } from "vitest";
import { detectFormat, parseTree, pointer, pretty } from "./model";
import { renderToStaticMarkup } from "react-dom/server";
import { HighlightText } from "./components/HighlightText";
import en from "./locales/en.json";
import zh from "./locales/zh.json";

describe("content-based format detection", () => {
  it("keeps one root, including multiline and invalid pretty JSON", () => {
    expect(detectFormat("json", '{"a":\n  1\n}')).toBe("json");
    expect(detectFormat("json", '{\n  "a": 1,\n}')).toBe("json");
    expect(detectFormat("json", "")).toBe("json");
    expect(detectFormat("json", "[\n  1,\n  2\n")).toBe("json");
  });
  it("reads JSON Lines stored as .json per physical line", () => {
    expect(detectFormat("json", '{"a":1}\r\n\r\nbad\r\n{"a":2}\r\n')).toBe(
      "jsonl",
    );
    expect(detectFormat("json", "\uFEFF{}\n[]\n")).toBe("jsonl");
  });
  it("never changes the layout of .jsonl and .ndjson files", () => {
    expect(detectFormat("jsonl", '{\n  "a": 1\n}')).toBe("jsonl");
    expect(detectFormat("ndjson", "")).toBe("jsonl");
  });
});

describe("lossless visible tree", () => {
  it("retains integer and exponent spellings through Pretty", () => {
    const tree = parseTree(
      '{"id":9007199254740993,"cost":1e-9,"message":"a\\"b","nothing":null}',
    );
    expect(pretty(tree)).toContain("9007199254740993");
    expect(pretty(tree)).toContain("1e-9");
    expect(tree.children?.[2].node.text).toBe('"a\\"b"');
  });
  it("keeps nested arrays, duplicate keys and escaped pointer segments", () => {
    const tree = parseTree('{"a/b~":[[false],{}],"duplicate":1,"duplicate":2}');
    expect(tree.children).toHaveLength(3);
    expect(
      tree.children?.[0].node.children?.[0].node.children?.[0].node.type,
    ).toBe("boolean");
    expect(pointer("", "a/b~")).toBe("/a~1b~0");
  });
  it("guards excessive depth and malformed input", () => {
    expect(() => parseTree("[".repeat(130) + "0" + "]".repeat(130))).toThrow(
      "depth",
    );
    expect(() => parseTree('{"x":')).toThrow();
  });
  it("ships matching English and Chinese message keys", () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(zh).sort());
  });
  it("highlights every case-insensitive visible match", () => {
    const markup = renderToStaticMarkup(
      HighlightText({ text: "model MODEL remodel", query: "model" }),
    );
    expect(markup.match(/<mark/g)).toHaveLength(3);
    expect(markup).toContain("re<mark");
    expect(markup).toContain(">model</mark>");
  });
  it("keeps highlights aligned when case folding expands a character", () => {
    for (const [text, query, marks] of [
      ["\u0130stanbul model \u0130model", "model", ["model", "model"]],
      // A match ends right before an expanded character.
      ["\u0130a\u0130b", "a", ["a"]],
      // A match starts after two expanded characters.
      ["\u0130a\u0130b", "b", ["b"]],
      // A query matching the expanded character highlights it as a whole.
      ["\u0130stanbul", "\u0130", ["\u0130"]],
      ["\u0130stanbul", "i\u0307", ["\u0130"]],
    ] as const) {
      const markup = renderToStaticMarkup(HighlightText({ text, query }));
      expect(
        [...markup.matchAll(/<mark[^>]*>([^<]*)<\/mark>/g)].map((m) => m[1]),
      ).toEqual(marks);
      expect(markup.replace(/<\/?mark[^>]*>/g, "")).toBe(text);
    }
  });
  it("folds text without depending on the host locale", () => {
    // Turkish lowercases "I" to a dotless "i"; search does not follow the locale.
    const native = String.prototype.toLocaleLowerCase;
    const fold = vi
      .spyOn(String.prototype, "toLocaleLowerCase")
      .mockImplementation(function (this: string) {
        return native.call(this, "tr");
      });
    try {
      const markup = renderToStaticMarkup(
        HighlightText({ text: "Index INDEX model", query: "index" }),
      );
      expect(markup.match(/<mark[^>]*>[^<]*<\/mark>/g)).toEqual([
        '<mark class="search-mark">Index</mark>',
        '<mark class="search-mark">INDEX</mark>',
      ]);
    } finally {
      fold.mockRestore();
    }
  });
});
