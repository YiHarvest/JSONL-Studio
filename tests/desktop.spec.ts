import { expect, test, type Page } from "@playwright/test";
import { installFakeTauri } from "./fake-tauri";

const INFO = {
  name: "records.jsonl",
  format: "jsonl",
  path: "D:\\data\\records.jsonl",
  size: 42,
  totalLines: 2,
  modified: 1700000000,
  newline: "LF",
  encoding: "UTF-8",
  scratch: false,
  dirty: false,
  revision: 3,
};
const OTHER = { ...INFO, name: "other.jsonl", path: "D:\\data\\other.jsonl" };
const PAGE = {
  records: [
    {
      line: 1,
      raw: '{"id":1}',
      source: '{"id":1}\n',
      json: '{"id":1}',
      error: null,
      column: null,
      truncated: false,
    },
    {
      line: 2,
      raw: '{"id":2}',
      source: '{"id":2}\n',
      json: '{"id":2}',
      error: null,
      column: null,
      truncated: false,
    },
  ],
  nextLine: 3,
  hasMore: false,
};
const CONFIRM = "plugin:dialog|message";
const OPEN_DIALOG = "plugin:dialog|open";
const SAVE_DIALOG = "plugin:dialog|save";

async function startDesktop(
  page: Page,
  {
    recovery = false,
    info = INFO,
  }: { recovery?: boolean; info?: typeof INFO } = {},
) {
  await page.addInitScript(installFakeTauri, {
    responses: {
      recovery_available: recovery,
      pending_files: [],
      file_changed: false,
      read_page: PAGE,
      open_file: info,
      discard_recovery: null,
    },
  });
  await page.goto(
    process.env.PLAYWRIGHT_PAGES === "1" ? "/JSONL-Studio/" : "/",
  );
  await page.getByLabel("Language").selectOption("en");
}
const calls = (page: Page) => page.evaluate(() => window.__fakeTauri.calls);
async function expectCalls(page: Page, command: string, count: number) {
  await expect
    .poll(
      async () =>
        (await calls(page)).filter((call) => call.cmd === command).length,
    )
    .toBe(count);
  return (await calls(page)).filter((call) => call.cmd === command);
}
const respond = (page: Page, command: string, value: unknown) =>
  page.evaluate(
    ([cmd, response]) => {
      window.__fakeTauri.responses[cmd] = response;
    },
    [command, value],
  );
const emit = (page: Page, event: string, payload: unknown) =>
  page.evaluate(
    ([name, data]) => {
      window.__fakeTauri.emit(name, data);
      // Let asynchronous handlers reach the confirm dialog or destroy call.
      return new Promise<void>((resolve) => setTimeout(resolve, 50));
    },
    [event, payload],
  );
const openButton = (page: Page) =>
  page
    .locator(".titlebar")
    .getByRole("button", { name: "Open file", exact: true });

test("the native picker opens the chosen path and a cancelled dialog does nothing", async ({
  page,
}) => {
  await startDesktop(page);
  await expect(page.locator("input[type=file]")).toHaveCount(0);
  await expect(
    page.locator(".titlebar .desktop-command").first(),
  ).toBeVisible();
  await respond(page, OPEN_DIALOG, null);
  await openButton(page).click();
  await expect(page.locator(".welcome")).toBeVisible();
  await respond(page, OPEN_DIALOG, INFO.path);
  await openButton(page).click();
  await expect(page.locator(".document-identity strong")).toHaveText(INFO.name);
  const [dialog] = await expectCalls(page, OPEN_DIALOG, 2);
  expect(dialog.args).toEqual({
    options: {
      multiple: false,
      filters: [
        {
          name: "JSON / JSON Lines",
          extensions: ["json", "jsonl", "ndjson"],
        },
      ],
    },
  });
  const [opened] = await expectCalls(page, "open_file", 1);
  expect(opened.args).toEqual({ path: INFO.path });
  const [read] = await expectCalls(page, "read_page", 1);
  expect(read.args).toEqual({ start: 1, count: 100 });
});

test("an unsaved document asks before it is replaced", async ({ page }) => {
  await startDesktop(page);
  await respond(page, OPEN_DIALOG, INFO.path);
  await respond(page, "open_file", { ...INFO, dirty: true });
  await openButton(page).click();
  await expect(page.locator(".document-identity strong")).toHaveText(INFO.name);
  await respond(page, OPEN_DIALOG, OTHER.path);
  await respond(page, "open_file", OTHER);
  await respond(page, CONFIRM, "Cancel");
  await openButton(page).click();
  const [confirm] = await expectCalls(page, CONFIRM, 1);
  expect(confirm.args).toEqual({
    message: "The current unsaved session will be replaced. Continue?",
    title: "JSONL Studio",
    kind: "warning",
    buttons: "OkCancel",
  });
  await expect(page.locator(".document-identity strong")).toHaveText(INFO.name);
  await expectCalls(page, "open_file", 1);
  await respond(page, CONFIRM, "Ok");
  await openButton(page).click();
  await expect(page.locator(".document-identity strong")).toHaveText(
    OTHER.name,
  );
  await expectCalls(page, "open_file", 2);
});

test("saving confirms an overwrite and Save as uses the save dialog", async ({
  page,
}) => {
  await startDesktop(page);
  await respond(page, OPEN_DIALOG, INFO.path);
  await openButton(page).click();
  await expect(page.locator(".document-identity strong")).toHaveText(INFO.name);
  await page.evaluate((info) => {
    window.__fakeTauri.responses.save_document = (args: {
      overwrite: boolean;
    }) => {
      if (!args.overwrite && args.path === info.path)
        throw new Error("Destination exists");
      return { ...info, revision: 4 };
    };
  }, INFO);
  await respond(page, CONFIRM, "Cancel");
  await page
    .locator(".titlebar")
    .getByRole("button", { name: "Save", exact: true })
    .click();
  const [first] = await expectCalls(page, "save_document", 1);
  expect(first.args).toEqual({
    path: INFO.path,
    overwrite: false,
    revision: 3,
  });
  const [confirm] = await expectCalls(page, CONFIRM, 1);
  expect(confirm.args).toEqual({
    message: "The destination already exists. Replace it?",
    title: "JSONL Studio",
    kind: "warning",
    buttons: "OkCancel",
  });
  await expect(page.locator(".toast")).toHaveCount(0);
  await expectCalls(page, "save_document", 1);

  await respond(page, CONFIRM, "Ok");
  await page
    .locator(".titlebar")
    .getByRole("button", { name: "Save", exact: true })
    .click();
  const [, , second] = await expectCalls(page, "save_document", 3);
  expect(second.args).toEqual({
    path: INFO.path,
    overwrite: true,
    revision: 3,
  });
  await expect(page.locator(".toast")).toContainText("Saved");

  await respond(page, SAVE_DIALOG, "D:\\out\\copy.jsonl");
  await page
    .locator(".titlebar")
    .getByRole("button", { name: "Save as", exact: true })
    .click();
  const [dialog] = await expectCalls(page, SAVE_DIALOG, 1);
  expect(dialog.args).toEqual({
    options: {
      defaultPath: INFO.name,
      filters: [{ name: "JSON Lines", extensions: ["jsonl", "ndjson"] }],
    },
  });
  const [, , , third] = await expectCalls(page, "save_document", 4);
  expect(third.args).toEqual({
    path: "D:\\out\\copy.jsonl",
    overwrite: false,
    revision: 4,
  });
});

test("deleting a record asks first and sends the edit with the revision", async ({
  page,
}) => {
  await startDesktop(page);
  await respond(page, OPEN_DIALOG, INFO.path);
  await openButton(page).click();
  await respond(page, "edit_record", { ...INFO, totalLines: 1 });
  await respond(page, CONFIRM, "Cancel");
  await page.getByRole("button", { name: "Delete record L1" }).click();
  const [confirm] = await expectCalls(page, CONFIRM, 1);
  expect(confirm.args).toMatchObject({
    message: "Delete this record? The source file changes only when you save.",
    kind: "warning",
  });
  await expect(page.locator(".record-card")).toHaveCount(2);
  await expectCalls(page, "edit_record", 0);
  await respond(page, CONFIRM, "Ok");
  await page.getByRole("button", { name: "Delete record L1" }).click();
  const [edit] = await expectCalls(page, "edit_record", 1);
  expect(edit.args).toEqual({
    edit: { kind: "delete", line: 1 },
    revision: 3,
  });
  await expect(page.locator(".toast")).toContainText("Changes applied");
});

test("the recovery notice restores or discards the saved draft", async ({
  page,
}) => {
  await startDesktop(page, { recovery: true });
  await expect(page.locator(".recovery-notice")).toContainText(
    "available to recover",
  );
  // A pending recovery takes precedence over files passed at launch.
  await expectCalls(page, "pending_files", 0);
  await respond(page, "restore_document", INFO);
  await page.getByRole("button", { name: "Restore" }).click();
  await expectCalls(page, "restore_document", 1);
  await expect(page.locator(".document-identity strong")).toHaveText(INFO.name);
  await expect(page.locator(".recovery-notice")).toHaveCount(0);
});

test("discarding a recovery clears the notice without restoring", async ({
  page,
}) => {
  await startDesktop(page, { recovery: true });
  await page.getByRole("button", { name: "Discard" }).click();
  await expectCalls(page, "discard_recovery", 1);
  await expectCalls(page, "restore_document", 0);
  await expect(page.locator(".recovery-notice")).toHaveCount(0);
  await expect(page.locator(".welcome")).toBeVisible();
});

test("launch files and the files-opened event open the last pending path", async ({
  page,
}) => {
  await startDesktop(page);
  await expect(page).toHaveTitle("JSONL Studio");
  await expect
    .poll(async () =>
      (await calls(page)).some((call) => call.cmd === "pending_files"),
    )
    .toBe(true);
  await respond(page, "pending_files", ["D:\\a.jsonl", "D:\\b.jsonl"]);
  await emit(page, "files-opened", null);
  const [opened] = await expectCalls(page, "open_file", 1);
  expect(opened.args).toEqual({ path: "D:\\b.jsonl" });
});

test("dropping a file opens its path while hover events do not", async ({
  page,
}) => {
  await startDesktop(page);
  await emit(page, "tauri://drag-enter", {
    paths: ["D:\\hover.jsonl"],
    position: { Physical: { x: 10, y: 10 } },
  });
  await emit(page, "tauri://drag-over", {
    position: { Physical: { x: 12, y: 12 } },
  });
  await expectCalls(page, "open_file", 0);
  await emit(page, "tauri://drag-drop", {
    paths: ["D:\\dropped.jsonl"],
    position: { Physical: { x: 12, y: 12 } },
  });
  const [opened] = await expectCalls(page, "open_file", 1);
  expect(opened.args).toEqual({ path: "D:\\dropped.jsonl" });
  await expect(page.locator(".document-identity strong")).toHaveText(INFO.name);
});

test("a close request destroys a clean window and asks first for an unsaved one", async ({
  page,
}) => {
  await startDesktop(page);
  await respond(page, CONFIRM, "Cancel");
  await emit(page, "tauri://close-requested", null);
  await expectCalls(page, CONFIRM, 0);
  await expectCalls(page, "plugin:window|destroy", 1);

  await respond(page, OPEN_DIALOG, INFO.path);
  await openButton(page).click();
  await expect(page.locator(".document-identity strong")).toHaveText(INFO.name);
  await respond(page, "open_file", { ...INFO, dirty: true });
  await openButton(page).click();
  await emit(page, "tauri://close-requested", null);
  const [confirm] = await expectCalls(page, CONFIRM, 1);
  expect(confirm.args).toMatchObject({
    message:
      "Close with unsaved changes? Your applied changes are kept for recovery.",
    kind: "warning",
  });
  await expectCalls(page, "plugin:window|destroy", 1);
  await respond(page, CONFIRM, "Ok");
  await emit(page, "tauri://close-requested", null);
  const [, destroy] = await expectCalls(page, "plugin:window|destroy", 2);
  expect(destroy.args).toEqual({ label: "main" });
});

test("an external change shows the reload notice and reloads the file", async ({
  page,
}) => {
  await startDesktop(page);
  await respond(page, OPEN_DIALOG, INFO.path);
  await openButton(page).click();
  await expect(page.locator(".document-identity strong")).toHaveText(INFO.name);
  await respond(page, "file_changed", true);
  await expect(page.locator(".notice")).toContainText(
    "This file changed outside JSONL Studio.",
  );
  await respond(page, "file_changed", false);
  await page.getByRole("button", { name: "Reload" }).click();
  await expectCalls(page, "open_file", 2);
});
