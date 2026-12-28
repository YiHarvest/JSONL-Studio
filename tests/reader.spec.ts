import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto(
    process.env.PLAYWRIGHT_PAGES === "1" ? "/JSONL-Studio/" : "/",
  );
  await page.getByLabel("Language").selectOption("en");
});

test("loads from the configured deployment path", async ({ page }) => {
  await expect(page).toHaveTitle("JSONL Studio");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator(".drop-zone .primary")).toContainText("Open");
  await expect(page.locator(".desktop-command").first()).toBeHidden();
});

test("opens a multiline JSON file as one editable root with its original numeric tokens", async ({
  page,
}) => {
  const source = '[\n  {"id": 9007199254740993},\n  {"id": 1.2300e+02}\n]\n';
  const chooser = page.waitForEvent("filechooser");
  await page.locator(".drop-zone .primary").click();
  await (
    await chooser
  ).setFiles({
    name: "records.JSON",
    mimeType: "application/json",
    buffer: Buffer.from(source),
  });
  const cards = page.locator(".record-card");
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toContainText("9007199254740993");
  await expect(cards.first()).toContainText("1.2300e+02");
  const panel = await openFileDetails(page);
  await expect(panel).toContainText("records.JSON");
  await expect(panel).toContainText("1 JSON value");
  await expect(page.getByRole("button", { name: "Add record" })).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Duplicate record L1" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Edit record L1" }).click();
  await page
    .getByRole("textbox", { name: "Record JSON", exact: true })
    .fill('{\n  "changed": true\n}');
  await page
    .getByRole("button", { name: "Apply changes", exact: true })
    .click();
  await expect(cards.first()).toContainText("changed");
});

test("keeps NDJSON physical lines and rejects browser files larger than 8 MiB", async ({
  page,
}) => {
  const input = page.locator('input[type="file"]');
  await input.setInputFiles({
    name: "large.json",
    mimeType: "application/json",
    buffer: Buffer.alloc(8 * 1024 * 1024 + 1, 0x20),
  });
  await expect(page.getByRole("alert")).toContainText("exceeds 8 MiB");
  await input.setInputFiles({
    name: "stream.ndjson",
    mimeType: "application/x-ndjson",
    buffer: Buffer.from('{"first":1}\r\n\r\n{"last":3}\r\n'),
  });
  await expect(page.locator(".record-card")).toHaveCount(3);
  await expect(page.locator('[data-line="2"]')).toHaveClass(/invalid/);
  await expect(page.locator('[data-line="3"]')).toContainText("last");
});

test("opens JSON Lines stored as .json per physical line", async ({ page }) => {
  const chooser = page.waitForEvent("filechooser");
  await page.locator(".drop-zone .primary").click();
  await (
    await chooser
  ).setFiles({
    name: "records.json",
    mimeType: "application/json",
    buffer: Buffer.from('{"first":1}\r\n\r\nbad\r\n{"last":3}'),
  });
  await expect(page.locator(".record-card")).toHaveCount(4);
  await expect(page.locator('[data-line="2"]')).toHaveClass(/invalid/);
  await expect(page.locator('[data-line="3"]')).toHaveClass(/invalid/);
  await expect(page.locator('[data-line="4"]')).toContainText("last");
  await expect(page.getByRole("button", { name: "Add record" })).toHaveCount(1);
  await expect(await openFileDetails(page)).toContainText("4 lines");
});

test("web layout fits a mobile viewport", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator(".drop-zone .primary")).toBeVisible();
  expect(
    await page.evaluate(() => ({
      client: document.body.clientWidth,
      scroll: document.body.scrollWidth,
    })),
  ).toEqual({ client: 390, scroll: 390 });

  await page.getByText("Explore a sample").click();
  await expect(page.locator(".record-card").first()).toBeVisible();
  expect(
    await page.evaluate(() => ({
      client: document.body.clientWidth,
      scroll: document.body.scrollWidth,
    })),
  ).toEqual({ client: 390, scroll: 390 });
});

async function openFileDetails(page: import("@playwright/test").Page) {
  const panel = page.getByRole("complementary", { name: "Navigator" });
  if (!(await panel.isVisible()))
    await page.getByRole("button", { name: "Navigator" }).click();
  return panel;
}

test("edit, reject invalid JSON, add duplicate delete and search outside visible range", async ({
  page,
}) => {
  await page.getByText("Explore a sample").click();
  await page
    .getByRole("button", { name: "Edit record L1", exact: true })
    .click();
  const editor = page.getByRole("textbox", {
    name: "Record JSON",
    exact: true,
  });
  await editor.fill("{bad}");
  await page
    .getByRole("button", { name: "Apply changes", exact: true })
    .click();
  await expect(
    page.locator('[data-line="1"] .inline-record-editor'),
  ).toBeVisible();
  await expect(
    page.locator('[data-line="1"] .inline-record-editor').getByRole("alert"),
  ).toBeVisible();
  await editor.fill('{"changed":9007199254740993}');
  await page
    .getByRole("button", { name: "Apply changes", exact: true })
    .click();
  await expect(page.locator(".inline-record-editor")).toHaveCount(0);
  await expect(page.locator('[data-line="1"]')).toContainText(
    "9007199254740993",
  );
  await page
    .getByRole("button", { name: "Duplicate record L1", exact: true })
    .click();
  await expect(await openFileDetails(page)).toContainText("6 lines");
  page.once("dialog", (dialog) => void dialog.accept());
  await page
    .getByRole("button", { name: "Delete record L2", exact: true })
    .click();
  await expect(await openFileDetails(page)).toContainText("5 lines");
  await page.getByLabel("Show").selectOption("custom");
  await page.getByLabel("Custom").fill("1");
  await page.getByLabel("Custom").blur();
  await page.getByRole("button", { name: "Add record", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Record JSON", exact: true })
    .fill('{"deep":{"arr":[{"target":"needle"}]}}');
  await page
    .getByRole("button", { name: "Apply changes", exact: true })
    .click();
  await expect(page.locator('[data-line="6"]')).toContainText("needle");
  await expect(page.locator(".statusbar")).toContainText("6–6 / 6");
  await page.getByLabel("From line").fill("1");
  await page.getByRole("button", { name: "Go", exact: true }).click();
  await page.getByLabel("Search current file").fill("needle");
  await page.getByLabel("Search mode").selectOption("value");
  await expect(page.locator(".search-results")).toContainText(
    "/deep/arr/0/target",
  );
  await page
    .locator(".search-results")
    .getByRole("button")
    .filter({ hasText: "needle" })
    .click();
  await expect(page.locator('[data-line="6"]')).toContainText('"needle"');
});

test("sample, error isolation, views and range navigation", async ({
  page,
}) => {
  await page.getByText("Explore a sample").click();
  await expect((await openFileDetails(page)).locator("h1")).toContainText(
    "Untitled.jsonl",
  );
  await page
    .getByRole("button", { name: "Validate file", exact: false })
    .click();
  await expect(page.locator(".validation-fact strong")).toContainText("1");
  await page.getByRole("button", { name: "Raw line", exact: true }).click();
  await page.getByLabel("Search current file").fill("trace_04");
  await expect(page.locator(".record-error")).toContainText("incomplete");
  await page.getByLabel("Search current file").fill("trace_05");
  await expect(page.locator('[data-line="5"] .record-raw')).toContainText(
    "9007199254740993",
  );
  await page.getByLabel("Search current file").fill("");
  await page.getByRole("button", { name: "Pretty", exact: true }).click();
  await page.locator(".reader").evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  await expect(page.locator('[data-line="5"] .record-raw')).toContainText(
    "9007199254740993",
  );
  await page.getByLabel("From line").fill("3");
  await page.getByRole("button", { name: "Go", exact: true }).click();
  await expect(page.locator(".statusbar")).toContainText("3–5");
});

test("oversized records use a lazy tree and remain bounded in raw views", async ({
  page,
}) => {
  test.slow();
  await page
    .locator(".titlebar")
    .getByRole("button", { name: "New", exact: true })
    .click();
  const editor = page.getByRole("textbox", {
    name: "Document JSONL",
    exact: true,
  });
  await editor.fill(
    `{"payload":"${"x".repeat(2 * 1024 * 1024)}","items":[${Array.from({ length: 120 }, (_, index) => index).join(",")}]}`,
  );
  await page
    .getByRole("button", { name: "Apply changes", exact: true })
    .click();

  const record = page.locator('[data-line="1"]');
  await expect(record).toHaveClass(/limited/);
  await expect(record).not.toHaveClass(/invalid/);
  await expect(record.locator(".record-description")).toHaveText(
    "Record preview limited",
  );
  await expect(record.locator(".tree-scroll")).toContainText("payload");
  await expect(record.locator(".tree-scroll")).toContainText("items");
  await record.locator(".tree-scroll").evaluate((element) => {
    element.scrollTop = element.scrollHeight;
  });
  await expect(record.locator(".tree-scroll")).toContainText("49");
  await record.getByRole("button", { name: /Load 50 more/ }).click();
  await record.locator(".tree-scroll").evaluate((element) => {
    element.scrollTop = element.scrollHeight;
  });
  await expect(record.locator(".tree-scroll")).toContainText("99");

  await page.getByRole("button", { name: "Raw line", exact: true }).click();
  await expect(record.locator(".record-limit")).toContainText(
    "switch to Tree to expand the complete structure on demand",
  );
  await page.getByRole("button", { name: "Tree", exact: true }).click();
  await expect(record.locator(".tree-scroll")).toContainText("items");
  await expect(page.locator(".validation-fact strong")).toContainText(
    "0 valid · 0 errors · 1 preview limited",
  );

  await page
    .getByRole("button", { name: "Validate file", exact: false })
    .click();
  await expect(page.locator(".validation-fact strong")).toContainText(
    "1 valid · 0 errors",
  );
  await expect(page.locator(".validation-fact strong")).not.toContainText(
    "preview limited",
  );
});

test("new file editor copies and imports arrays with lazy tree", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page
    .locator(".titlebar")
    .getByRole("button", { name: "New", exact: true })
    .click();
  const draft = JSON.stringify([
    { items: Array.from({ length: 120 }, (_, i) => i) },
    false,
  ]);
  const editor = page.getByRole("textbox", {
    name: "Document JSONL",
    exact: true,
  });
  await editor.fill('{"stale":true}');
  page.once("dialog", (dialog) => void dialog.accept());
  await page
    .locator(".titlebar")
    .getByRole("button", { name: "New", exact: true })
    .click();
  await expect(editor).toHaveValue("");
  await editor.fill("{hihi}");
  await page
    .getByRole("button", { name: "Apply changes", exact: true })
    .click();
  await expect(editor).toBeVisible();
  await expect(editor).toHaveValue("{hihi}");
  await expect(page.getByRole("alert")).toContainText(
    "Cannot apply: line 1, column 2 is not valid JSON.",
  );
  await expect(page.locator(".record-card")).toHaveCount(0);
  await expect(page.locator(".unsaved-label")).toHaveCount(0);

  await editor.fill(draft);
  await page.getByRole("button", { name: "Copy all", exact: true }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe(draft);
  await expect(page.locator(".modal-backdrop")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Apply changes", exact: true })
    .click();
  await expect(await openFileDetails(page)).toContainText("2 lines");
  await expect(
    page.getByRole("button", { name: "Load 50 more", exact: false }),
  ).toHaveCount(0);
  await page
    .locator(".tree-scroll")
    .first()
    .evaluate((el) => {
      el.scrollTop = el.scrollHeight;
    });
  await page
    .getByRole("button", { name: "Load 50 more", exact: false })
    .click();
  await page.getByLabel("Theme", { exact: true }).selectOption("dark");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator(".icon-select")).toHaveCount(2);
  await expect(page.locator(".icon-select select").first()).toHaveCSS(
    "opacity",
    "0",
  );
  await page.getByLabel("Language").selectOption("zh");
  await expect(
    page.getByRole("button", { name: "新建", exact: true }),
  ).toBeVisible();
});

test("a pretty-printed array is imported as one valid record per element", async ({
  page,
}) => {
  await page
    .locator(".titlebar")
    .getByRole("button", { name: "New", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "Document JSONL", exact: true })
    .fill(
      '[\n  {\n    "id": 9007199254740993,\n    "score": 1.2300e+02\n  },\n  null\n]\n',
    );
  await page
    .getByRole("button", { name: "Apply changes", exact: true })
    .click();
  await expect(await openFileDetails(page)).toContainText("2 lines");
  await expect(page.locator(".record-card")).toHaveCount(2);
  await expect(page.locator(".record-card.invalid")).toHaveCount(0);
  await expect(page.locator('[data-line="1"]')).toContainText(
    "9007199254740993",
  );
  await expect(page.locator('[data-line="1"]')).toContainText("1.2300e+02");
  await expect(page.locator('[data-line="2"]')).toContainText("null");
});

test("a drafted multiline JSON root opens as one editable JSON value", async ({
  page,
}) => {
  await page
    .locator(".titlebar")
    .getByRole("button", { name: "New", exact: true })
    .click();
  const editor = page.getByRole("textbox", {
    name: "Document JSONL",
    exact: true,
  });
  await editor.fill('{\n  "id": 9007199254740993,\n  "n": 1.2300e+02\n}\n');
  await page
    .getByRole("button", { name: "Apply changes", exact: true })
    .click();
  const cards = page.locator(".record-card");
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toContainText("9007199254740993");
  await expect(cards.first()).toContainText("1.2300e+02");
  const panel = await openFileDetails(page);
  await expect(panel).toContainText("Untitled.json");
  await expect(panel).toContainText("1 JSON value");
  await expect(page.getByRole("button", { name: "Add record" })).toHaveCount(0);
});

test("changing language preserves an unapplied record edit", async ({
  page,
}) => {
  await page.getByText("Explore a sample").click();
  await page
    .getByRole("button", { name: "Edit record L1", exact: true })
    .click();
  const editor = page.getByRole("textbox", {
    name: "Record JSON",
    exact: true,
  });
  const draft = '{"preserved":"unsaved draft"}';
  await editor.fill(draft);

  await page.getByLabel("Language", { exact: true }).selectOption("zh");
  const chineseApply = page.getByRole("button", {
    name: "应用修改",
    exact: true,
  });
  await expect(chineseApply).toBeVisible();
  await expect(page.locator(".inline-record-editor .cm-content")).toContainText(
    "unsaved draft",
  );
  await chineseApply.click();

  await expect(page.locator(".inline-record-editor")).toHaveCount(0);
  await expect(page.locator('[data-line="1"]')).toContainText("unsaved draft");
});

test("record draft survives tree rebuilds, virtualization and page navigation", async ({
  page,
}) => {
  const source = Array.from(
    { length: 120 },
    (_, index) => `{"line":${index + 1},"value":"record"}`,
  ).join("\n");
  await page.locator('input[type="file"]').setInputFiles({
    name: "records.jsonl",
    mimeType: "application/x-ndjson",
    buffer: Buffer.from(source),
  });
  await page
    .getByRole("button", { name: "Edit record L1", exact: true })
    .click();
  const editor = page.getByRole("textbox", {
    name: "Record JSON",
    exact: true,
  });
  await editor.fill('{"preserved":"navigation draft"}');

  await page.getByRole("button", { name: "Depth 3", exact: true }).click();
  await expect(page.locator(".inline-record-editor .cm-content")).toContainText(
    "navigation draft",
  );

  await page.locator(".reader").evaluate((element) => {
    element.scrollTop = element.scrollHeight;
  });
  await expect(page.locator('[data-line="1"]')).toHaveCount(0);
  await page.locator(".reader").evaluate((element) => {
    element.scrollTop = 0;
  });
  await expect(page.locator('[data-line="1"]')).toHaveCount(1);
  await expect(page.locator(".inline-record-editor .cm-content")).toContainText(
    "navigation draft",
  );

  await page.getByRole("button", { name: "Next page", exact: true }).click();
  await expect(page.locator(".inline-record-editor")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Previous page", exact: true })
    .click();
  await expect(page.locator('[data-line="1"]')).toHaveCount(1);
  await expect(page.locator(".inline-record-editor .cm-content")).toContainText(
    "navigation draft",
  );
  await page
    .getByRole("button", { name: "Apply changes", exact: true })
    .click();

  await expect(page.locator(".inline-record-editor")).toHaveCount(0);
  await expect(page.locator('[data-line="1"]')).toContainText(
    "navigation draft",
  );
});

test("record fold, recursive node fold and copy menu", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByText("Explore a sample").click();
  const card = page.locator('[data-line="1"]');
  await card
    .getByRole("button", { name: "Collapse messages", exact: true })
    .click({ modifiers: ["Alt"] });
  await expect(
    card.getByRole("button", { name: "Expand messages", exact: true }),
  ).toBeVisible();
  await card
    .getByRole("button", { name: "Expand messages", exact: true })
    .click({ modifiers: ["Alt"] });
  await card.getByRole("button", { name: "Copy id", exact: true }).click();
  await card.getByRole("menuitem", { name: "Copy JSONPath" }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe('$["id"]');
  await card
    .locator(".record-header")
    .getByRole("button", { name: "Collapse 1", exact: true })
    .click();
  await expect(card.locator(".tree-scroll")).toHaveCount(0);
});

test("search highlights every visible match and content font can zoom", async ({
  page,
}) => {
  await page.getByText("Explore a sample").click();
  await page.getByLabel("Search current file").fill("trace");
  await expect(
    page.getByRole("complementary", { name: "Search results" }),
  ).toBeVisible();
  await expect(
    page.locator(".search-result-list .search-mark").first(),
  ).toBeVisible();
  await expect(page.locator(".reader .search-mark").first()).toHaveText(
    /trace/i,
  );

  const before = await page
    .locator(".tree-scroll")
    .first()
    .evaluate((element) =>
      Number.parseFloat(getComputedStyle(element).fontSize),
    );
  await page.getByRole("button", { name: "Increase font size" }).click();
  const after = await page
    .locator(".tree-scroll")
    .first()
    .evaluate((element) =>
      Number.parseFloat(getComputedStyle(element).fontSize),
    );
  expect(after).toBeGreaterThan(before);
  await expect(page.locator(".zoom-value")).toHaveText("110%");
});

test("structured search skips malformed lines that raw search still finds", async ({
  page,
}) => {
  await page.locator('input[type="file"]').setInputFiles({
    name: "records.jsonl",
    mimeType: "application/x-ndjson",
    buffer: Buffer.from('{"bad":hihi}\n{"bad":"valid"}\n'),
  });
  await expect(page.locator(".record-card")).toHaveCount(2);
  await page.getByLabel("Search current file").fill("bad");
  await page.getByLabel("Search mode").selectOption("key");
  const results = page.locator(".search-result-list button");
  await expect(results).toHaveCount(1);
  await expect(results).toContainText("L2");

  await page.getByLabel("Search mode").selectOption("raw");
  await expect(results).toHaveCount(2);
});
