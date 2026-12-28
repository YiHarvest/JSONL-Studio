import { describe, expect, it } from "vitest";
import {
  editRecord,
  importText,
  openBrowserFile,
  readPage,
  searchDocument,
} from "./bridge";

async function openBomFile(
  name = "records.jsonl",
  text = '\uFEFF{"a":1}\n{"b":2}\n',
) {
  const info = await openBrowserFile(
    new File([new TextEncoder().encode(text)], name),
  );
  expect(info.encoding).toBe("UTF-8 BOM");
  return info;
}

describe("browser document edits", () => {
  it("keeps the BOM on the first line when the first record is replaced", async () => {
    await openBomFile();
    const info = await editRecord(
      { kind: "replace", line: 1, text: '{ "a": 9 }' },
      0,
    );
    expect(info.encoding).toBe("UTF-8 BOM");
    const { records } = await readPage(1, 10);
    expect(records.map((record) => record.source)).toEqual([
      '\uFEFF{"a":9}\n',
      '{"b":2}\n',
    ]);
    expect(records.map((record) => record.error)).toEqual([null, null]);
  });

  it("keeps later records valid when a record is inserted before the BOM line", async () => {
    await openBomFile();
    await editRecord({ kind: "insert", line: 1, text: '{"c":3}' }, 0);
    const { records } = await readPage(1, 10);
    expect(records.map((record) => record.source)).toEqual([
      '\uFEFF{"c":3}\n',
      '{"a":1}\n',
      '{"b":2}\n',
    ]);
    expect(records.map((record) => record.json)).toEqual([
      '{"c":3}',
      '{"a":1}',
      '{"b":2}',
    ]);
  });

  it("keeps the BOM when the first record is deleted or duplicated", async () => {
    await openBomFile();
    await editRecord({ kind: "duplicate", line: 1 }, 0);
    expect((await readPage(1, 10)).records.map((r) => r.source)).toEqual([
      '\uFEFF{"a":1}\n',
      '{"a":1}\n',
      '{"b":2}\n',
    ]);
    await editRecord({ kind: "delete", line: 1 }, 1);
    const { records } = await readPage(1, 10);
    expect(records.map((record) => record.source)).toEqual([
      '\uFEFF{"a":1}\n',
      '{"b":2}\n',
    ]);
    expect(records.map((record) => record.error)).toEqual([null, null]);
  });

  it("keeps the BOM when a JSON root is replaced", async () => {
    await openBomFile("root.json", '\uFEFF{\n  "a": 1\n}\n');
    const info = await editRecord({ kind: "replace", line: 1, text: "[]" }, 0);
    expect(info.format).toBe("json");
    const { records } = await readPage(1, 10);
    expect(records.map((record) => record.source)).toEqual(["\uFEFF[]"]);
    expect(records[0].error).toBeNull();
  });

  it("rejects record edits above 2 MiB without changing the document", async () => {
    await importText('{"a":1}\n');
    const oversized = `{"pad":"${"x".repeat(2 * 1024 * 1024)}"}`;

    await expect(
      editRecord({ kind: "replace", line: 1, text: oversized }, 0),
    ).rejects.toThrow(/2 MiB/);
    await expect(
      editRecord({ kind: "insert", line: 2, text: oversized }, 0),
    ).rejects.toThrow(/2 MiB/);
    expect((await readPage(1, 10)).records.map((r) => r.json)).toEqual([
      '{"a":1}',
    ]);
    // The revision is untouched, so a valid edit still applies against 0.
    const info = await editRecord(
      { kind: "replace", line: 1, text: '{"a":2}' },
      0,
    );
    expect(info.revision).toBe(1);
  });
});

describe("browser structured search", () => {
  it("ignores malformed lines in key and value modes", async () => {
    await importText('{"bad":hihi}\n{"bad":"valid"}\n');

    expect(
      (await searchDocument("bad", "key", 1)).hits.map((hit) => hit.line),
    ).toEqual([2]);
    expect((await searchDocument("hihi", "value", 1)).hits).toEqual([]);
    // Malformed lines remain findable as raw text.
    expect(
      (await searchDocument("hihi", "raw", 1)).hits.map((hit) => hit.line),
    ).toEqual([1]);
  });

  it("stops at 100 hits on the matching line and resumes after it", async () => {
    const fields = Array.from(
      { length: 150 },
      (_, index) => `"needle_${index}":${index}`,
    ).join(",");
    await importText(`{${fields}}\n{"needle":"after"}\n`);

    const first = await searchDocument("needle", "key", 1);
    expect(first.hits).toHaveLength(100);
    expect(first.hits.at(-1)!.pointer).toBe("/needle_99");
    expect(first.nextLine).toBe(2);
    expect(first.hasMore).toBe(true);
    const second = await searchDocument("needle", "key", first.nextLine);
    expect(second.hits.map((hit) => [hit.line, hit.pointer])).toEqual([
      [2, "/needle"],
    ]);
    expect(second.hasMore).toBe(false);
  });
});

describe("browser draft import", () => {
  it("imports a pretty-printed array as one valid record per element", async () => {
    const info = await importText(
      '[\n  {\n    "id": 9007199254740993,\n    "score": 1.2300e+02,\n    "note": "two  words"\n  },\n  [\n    1,\n    "a b"\n  ],\n  null\n]\n',
    );

    expect(info.format).toBe("jsonl");
    expect(info.totalLines).toBe(3);
    const { records } = await readPage(1, 10);
    expect(records.map((record) => record.source.trim())).toEqual([
      '{"id":9007199254740993,"score":1.2300e+02,"note":"two  words"}',
      '[1,"a b"]',
      "null",
    ]);
    expect(records.map((record) => record.error)).toEqual([null, null, null]);
  });

  it("opens a BOM-prefixed multiline root as one JSON document", async () => {
    const info = await importText('\uFEFF{\n  "a": 1\n}\n');

    expect(info.format).toBe("json");
    expect(info.name).toBe("Untitled.json");
    expect(info.totalLines).toBe(1);
    const { records } = await readPage(1, 10);
    expect(records.map((record) => record.error)).toEqual([null]);
    expect(records[0].json).toBe('{\n  "a": 1\n}');
  });
});
