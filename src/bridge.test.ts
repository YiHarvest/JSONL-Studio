import { describe, expect, it } from "vitest";
import { editRecord, openBrowserFile, readPage } from "./bridge";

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
});
