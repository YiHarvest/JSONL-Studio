import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type RefObject,
} from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { open, save, confirm } from "@tauri-apps/plugin-dialog";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { useTranslation } from "react-i18next";
import {
  desktop,
  MAX_WEB_FILE,
  openBrowserFile,
  importText,
  validateDraft,
  readPage,
  validateFile,
  editRecord,
} from "../bridge";
import type { Edit, Info, Page } from "../model";

export function useDocument({
  count,
  scroll,
  resetView,
  setError,
  setDetailsOpen,
  pickBrowserFile,
  notify,
}: {
  count: number;
  scroll: RefObject<HTMLDivElement | null>;
  resetView: (full: boolean) => void;
  setError: (message: string) => void;
  setDetailsOpen: (open: boolean) => void;
  pickBrowserFile: () => void;
  notify: (message: string) => void;
}) {
  const { t } = useTranslation();
  const [info, setInfo] = useState<Info | null>(null);
  const [page, setPage] = useState<Page>({
    records: [],
    nextLine: 1,
    hasMore: false,
  });
  const [start, setStart] = useState(1);
  const [jump, setJump] = useState("1");
  const [busy, setBusy] = useState(false);
  const [validating, setValidating] = useState(false);
  const [stats, setStats] = useState<[number, number] | null>(null);
  const [changed, setChanged] = useState(false);
  const [documentDraftOpen, setDocumentDraftOpen] = useState(false);
  const [documentDraft, setDocumentDraft] = useState("");
  const [recoverable, setRecoverable] = useState(false);
  const countRef = useRef(count);
  countRef.current = count;
  const generation = useRef(0);
  const history = useRef<number[]>([]);
  const infoRef = useRef(info);
  infoRef.current = info;
  const documentDraftRef = useRef(documentDraft);
  documentDraftRef.current = documentDraft;
  const busyRef = useRef(busy);
  busyRef.current = busy;

  const load = useCallback(
    async (line: number, amount: number) => {
      const token = ++generation.current;
      setBusy(true);
      setError("");
      try {
        const data = await readPage(line, amount);
        if (token !== generation.current) return;
        setPage(data);
        setStart(line);
        setJump(String(line));
        scroll.current?.scrollTo({ top: 0 });
      } catch (e) {
        if (token === generation.current) setError(String(e));
      } finally {
        if (token === generation.current) setBusy(false);
      }
    },
    [scroll, setError],
  );
  const install = useCallback(
    async (next: Info) => {
      setInfo(next);
      setStats(null);
      setChanged(false);
      setDocumentDraftOpen(false);
      setDocumentDraft("");
      history.current = [];
      resetView(true);
      await load(1, countRef.current);
    },
    [load, resetView],
  );
  const allowReplace = useCallback(
    async () =>
      (!infoRef.current?.dirty && !documentDraftRef.current.trim()) ||
      (desktop
        ? confirm(t("replaced"), { title: "JSONL Studio", kind: "warning" })
        : window.confirm(t("replaced"))),
    [t],
  );
  const openPath = useCallback(
    async (path: string) => {
      if (busyRef.current || !(await allowReplace())) return;
      setBusy(true);
      setError("");
      try {
        await install(await invoke<Info>("open_file", { path }));
      } catch (e) {
        setError(String(e));
        setBusy(false);
      }
    },
    [install, allowReplace, setError],
  );
  const openWebFile = useCallback(
    async (file: File) => {
      if (busyRef.current) return;
      if (!/\.(?:json|jsonl|ndjson)$/i.test(file.name)) {
        setError(t("fileType"));
        return;
      }
      if (file.size > MAX_WEB_FILE) {
        setError(t("webFileLimit"));
        return;
      }
      if (!(await allowReplace())) return;
      setBusy(true);
      setError("");
      try {
        await install(await openBrowserFile(file));
      } catch (e) {
        setError(String(e));
        setBusy(false);
      }
    },
    [allowReplace, install, setError, t],
  );
  const openFile = useCallback(async () => {
    if (!desktop) {
      pickBrowserFile();
      return;
    }
    try {
      const path = await open({
        multiple: false,
        filters: [
          {
            name: "JSON / JSON Lines",
            extensions: ["json", "jsonl", "ndjson"],
          },
        ],
      });
      if (typeof path === "string") await openPath(path);
    } catch (e) {
      setError(String(e));
    }
  }, [openPath, pickBrowserFile, setError]);
  const importData = useCallback(
    async (text: string) => {
      if (busyRef.current || !(await allowReplace())) return;
      setBusy(true);
      setError("");
      try {
        await install(await importText(text));
        setDocumentDraftOpen(false);
        setDocumentDraft("");
      } catch (e) {
        setError(String(e));
        setBusy(false);
      }
    },
    [install, allowReplace, setError],
  );
  const createDocument = useCallback(async () => {
    if (busyRef.current || !(await allowReplace())) return;
    setBusy(true);
    setError("");
    try {
      setDocumentDraft("");
      await install(await importText(""));
      setDocumentDraftOpen(true);
      if (window.matchMedia("(max-width: 1050px)").matches)
        setDetailsOpen(false);
    } catch (e) {
      setError(String(e));
      setBusy(false);
    }
  }, [allowReplace, install, setDetailsOpen, setError]);
  const applyDocumentDraft = useCallback(async () => {
    if (busyRef.current) return;
    setBusy(true);
    setError("");
    try {
      const issue = await validateDraft(documentDraft);
      if (issue) {
        setError(
          t("draftInvalid", {
            line: issue.line,
            column: issue.column,
          }),
        );
        return;
      }
      await install(await importText(documentDraft));
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  }, [documentDraft, install, setError, t]);
  const applyEdit = async (edit: Edit) => {
    if (!info || busyRef.current) throw new Error("Document is busy");
    setBusy(true);
    try {
      const next = await editRecord(edit, info.revision);
      setInfo(next);
      setStats(null);
      history.current = [];
      resetView(false);
      const target =
        edit.kind === "duplicate"
          ? edit.line + 1
          : edit.kind === "delete"
            ? Math.min(edit.line, next.totalLines || 1)
            : edit.line;
      await load(Math.max(1, Math.min(target, next.totalLines || 1)), count);
      notify(t(desktop ? "appliedUnsaved" : "appliedWeb"));
    } finally {
      setBusy(false);
    }
  };
  const saveDocument = useCallback(
    async (saveAs = false) => {
      const current = infoRef.current;
      if (!current || busyRef.current) return;
      if (!desktop) {
        notify(t("browserSave"));
        return;
      }
      let path = current.path;
      if (saveAs || !path)
        path = await save({
          defaultPath: current.name,
          filters:
            current.format === "json"
              ? [{ name: "JSON", extensions: ["json"] }]
              : [{ name: "JSON Lines", extensions: ["jsonl", "ndjson"] }],
        });
      if (!path) return;
      setBusy(true);
      setError("");
      try {
        let next: Info;
        try {
          next = await invoke("save_document", {
            path,
            overwrite: false,
            revision: current.revision,
          });
        } catch (e) {
          if (!String(e).includes("Destination exists")) throw e;
          if (
            !(await confirm(t("overwrite"), {
              title: "JSONL Studio",
              kind: "warning",
            }))
          )
            return;
          next = await invoke("save_document", {
            path,
            overwrite: true,
            revision: current.revision,
          });
        }
        setInfo(next);
        setChanged(false);
        setRecoverable(false);
        notify(t("saved"));
        await load(start, countRef.current);
      } catch (e) {
        setError(String(e));
      } finally {
        setBusy(false);
      }
    },
    [load, notify, setError, t, start],
  );
  const validate = async () => {
    setValidating(true);
    setError("");
    const token = generation.current;
    try {
      const result = await validateFile();
      if (token === generation.current) setStats(result);
    } catch (e) {
      setError(String(e));
    } finally {
      setValidating(false);
    }
  };

  useEffect(() => {
    if (!desktop) return;
    let disposed = false;
    void invoke<boolean>("recovery_available").then((value) => {
      if (!disposed) setRecoverable(value);
    });
    const close = getCurrentWindow().onCloseRequested(async (event) => {
      event.preventDefault();
      if (
        !infoRef.current?.dirty ||
        (await confirm(t("closeUnsaved"), {
          title: "JSONL Studio",
          kind: "warning",
        }))
      )
        await getCurrentWindow().destroy();
    });
    return () => {
      disposed = true;
      void close.then((fn) => fn());
    };
  }, [t]);
  useEffect(() => {
    if (!desktop) return;
    let disposed = false;
    const cleanups: (() => void)[] = [];
    const pending = async () => {
      if (disposed || busyRef.current) return;
      if ((await invoke<boolean>("recovery_available")) && !infoRef.current)
        return;
      const paths = await invoke<string[]>("pending_files");
      if (paths.length) await openPath(paths[paths.length - 1]);
    };
    void listen("files-opened", () => {
      void pending().catch((e) => setError(String(e)));
    }).then((fn) => {
      if (disposed) fn();
      else cleanups.push(fn);
    });
    void getCurrentWebview()
      .onDragDropEvent((event) => {
        if (event.payload.type === "drop" && event.payload.paths.length)
          void openPath(event.payload.paths[0]);
      })
      .then((fn) => {
        if (disposed) fn();
        else cleanups.push(fn);
      });
    void pending().catch((e) => setError(String(e)));
    return () => {
      disposed = true;
      cleanups.forEach((fn) => fn());
    };
  }, [openPath, setError]);
  useEffect(() => {
    if (!desktop || !info?.path) return;
    const id = setInterval(() => {
      void invoke<boolean>("file_changed")
        .then(setChanged)
        .catch(() => setChanged(true));
    }, 2000);
    return () => clearInterval(id);
  }, [info]);

  return {
    info,
    page,
    start,
    jump,
    setJump,
    history,
    busy,
    validating,
    stats,
    changed,
    documentDraftOpen,
    documentDraft,
    setDocumentDraft,
    recoverable,
    setRecoverable,
    load,
    install,
    openPath,
    openWebFile,
    openFile,
    importData,
    createDocument,
    applyDocumentDraft,
    applyEdit,
    saveDocument,
    validate,
  };
}
