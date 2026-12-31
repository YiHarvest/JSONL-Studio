import {
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { invoke } from "@tauri-apps/api/core";
import { confirm } from "@tauri-apps/plugin-dialog";
import { useTranslation } from "react-i18next";
import { AlertCircle, Check, X } from "lucide-react";
import { desktop } from "./bridge";
import type { Info, SearchHit, ViewMode } from "./model";
import { DocumentBar } from "./components/DocumentBar";
import { DocumentDraftPane } from "./components/DocumentDraftPane";
import { FileSidebar } from "./components/FileSidebar";
import { RecordList } from "./components/RecordList";
import { RecordEditor } from "./components/LazyRecordEditor";
import { SearchResults } from "./components/SearchResults";
import { TitleBar } from "./components/TitleBar";
import { Welcome } from "./components/Welcome";
import { useDocument } from "./hooks/useDocument";
import { useEditor } from "./hooks/useEditor";
import { usePreferences } from "./hooks/usePreferences";
import { useSearch } from "./hooks/useSearch";
import { useTree } from "./hooks/useTree";
import { sample } from "./sample";

export default function App() {
  const { t } = useTranslation();
  const {
    language,
    setLanguage,
    theme,
    setTheme,
    detailsOpen,
    setDetailsOpen,
    fontScale,
    setFontScale,
  } = usePreferences();
  const [quantity, setQuantity] = useState("100");
  const [customCount, setCustomCount] = useState(100);
  const [mode, setMode] = useState<ViewMode>("tree");
  const [searchOpen, setSearchOpen] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const scroll = useRef<HTMLDivElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const browserFileInput = useRef<HTMLInputElement>(null);
  const jumpInput = useRef<HTMLInputElement>(null);
  const openResults = useCallback(() => setSearchOpen(true), []);
  const pickBrowserFile = useCallback(
    () => browserFileInput.current?.click(),
    [],
  );
  const {
    editor,
    editorDrafts,
    startInsert,
    startEdit,
    closeEditor,
    clear: clearEditor,
  } = useEditor();
  const {
    states,
    depth,
    treeVersion,
    setTreeVersion,
    stateFor,
    setTreeDepth,
    clear: clearTree,
    refresh: refreshTree,
  } = useTree();
  // Assigned below, once the search hook exists.
  const resetViewRef = useRef<(full: boolean) => void>(() => {});
  const resetView = useCallback(
    (full: boolean) => resetViewRef.current(full),
    [],
  );
  const count =
    quantity === "all"
      ? 1000
      : quantity === "custom"
        ? Math.max(1, Math.min(1000, customCount))
        : Number(quantity);
  const {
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
  } = useDocument({
    count,
    scroll,
    resetView,
    setError,
    setDetailsOpen,
    pickBrowserFile,
    notify: setToast,
  });
  const {
    query,
    setQuery,
    searchMode,
    setSearchMode,
    hits,
    searching,
    searchScanned,
    activeHit,
    setActiveHit,
    runSearch,
    searchTimer,
    clear: clearSearch,
  } = useSearch({ info, setError, openResults });
  resetViewRef.current = (full) => {
    clearEditor();
    if (full) clearTree();
    else refreshTree();
    clearSearch();
    setQuery("");
    if (full) setSearchOpen(false);
  };
  const copy = useCallback(
    async (text: string) => {
      try {
        await navigator.clipboard.writeText(text);
        setToast(t("copied"));
      } catch (e) {
        setError(String(e));
      }
    },
    [t],
  );
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(""), 2200);
    return () => clearTimeout(id);
  }, [toast]);
  useEffect(() => {
    const handle = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey)) return;
      switch (e.key.toLowerCase()) {
        case "o":
          e.preventDefault();
          void openFile();
          break;
        case "n":
          e.preventDefault();
          void createDocument();
          break;
        case "f":
          e.preventDefault();
          searchInput.current?.focus();
          break;
        case "g":
          e.preventDefault();
          jumpInput.current?.focus();
          jumpInput.current?.select();
          break;
        case "s":
          e.preventDefault();
          void saveDocument(e.shiftKey);
          break;
        case "=":
        case "+":
          e.preventDefault();
          setFontScale((value) => Math.min(180, value + 10));
          break;
        case "-":
          e.preventDefault();
          setFontScale((value) => Math.max(80, value - 10));
          break;
        case "0":
          e.preventDefault();
          setFontScale(100);
          break;
      }
    };
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  }, [openFile, createDocument, saveDocument, setFontScale]);

  const records = page.records;
  const jumpHit = async (hit: SearchHit) => {
    if (searchMode === "raw") {
      setMode("wrap");
      await load(hit.line, count);
      return;
    }
    let state = states.current.get(hit.line);
    if (!state) {
      state = { open: new Map(), limits: new Map() };
      states.current.set(hit.line, state);
    }
    state.collapsed = false;
    state.hit = hit.pointer;
    const tokens = hit.pointer.split("/").slice(1);
    let parent = "";
    state.open.set("", true);
    for (const token of tokens) {
      state.open.set(parent, true);
      const index = Number(token);
      if (Number.isInteger(index) && index >= 0)
        state.limits.set(
          parent,
          Math.max(50, Math.ceil((index + 1) / 50) * 50),
        );
      parent += `/${token}`;
      state.open.set(parent, true);
    }
    setMode("tree");
    setTreeVersion((v) => v + 1);
    await load(hit.line, count);
  };
  const goTo = () => {
    if (!info) return;
    history.current = [];
    void load(
      Math.max(1, Math.min(info.totalLines || 1, Number(jump) || 1)),
      count,
    );
  };
  const changeCount = (value: string) => {
    setQuantity(value);
    history.current = [];
    if (info)
      void load(
        start,
        value === "all"
          ? 1000
          : value === "custom"
            ? customCount
            : Number(value),
      );
  };
  const visibleErrors = page.records.filter((r) => r.error).length;
  const visibleLimited = page.records.filter((r) => r.truncated).length;
  const visibleValid = page.records.length - visibleErrors - visibleLimited;
  const isMac = navigator.userAgent.includes("Mac");
  const insertRecord = async (text: string) => {
    if (!editor) return;
    await applyEdit({ kind: "insert", line: editor.line, text });
    editorDrafts.delete(editor.id);
  };
  const replaceRecord = async (text: string) => {
    if (!editor) return;
    await applyEdit({ kind: "replace", line: editor.line, text });
    editorDrafts.delete(editor.id);
  };
  return (
    <div
      className={`app ${desktop ? "" : "web"} ${isMac && desktop ? "mac" : ""}`}
      style={
        {
          "--reader-font-scale": fontScale / 100,
        } as CSSProperties
      }
    >
      {!desktop && (
        <input
          ref={browserFileInput}
          type="file"
          accept=".json,.jsonl,.ndjson"
          hidden
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = "";
            if (file) void openWebFile(file);
          }}
        />
      )}
      <TitleBar
        info={info}
        busy={busy}
        changed={changed}
        documentDraftOpen={documentDraftOpen}
        isMac={isMac}
        detailsOpen={detailsOpen}
        onToggleDetails={() => setDetailsOpen((value) => !value)}
        searchOpen={searchOpen}
        onToggleSearch={() => setSearchOpen((value) => !value)}
        onOpen={() => void openFile()}
        onNew={() => void createDocument()}
        onSave={(saveAs) => void saveDocument(saveAs)}
        search={{
          query,
          onQueryChange: (value) => {
            setQuery(value);
            setActiveHit(-1);
          },
          onSearchNow: () => {
            window.clearTimeout(searchTimer.current);
            void runSearch();
          },
          searching,
          hitCount: hits.length,
          onFindNext: () => {
            if (hits.length) {
              const next = (activeHit + 1) % hits.length;
              setActiveHit(next);
              void jumpHit(hits[next]);
            }
          },
          searchInput,
          mode: searchMode,
          onModeChange: setSearchMode,
        }}
        language={language}
        onLanguageChange={setLanguage}
        theme={theme}
        onThemeChange={setTheme}
        fontScale={fontScale}
        onFontScaleChange={setFontScale}
      />
      {info ? (
        <div
          className={`workspace ${detailsOpen ? "details-open" : ""} ${searchOpen ? "search-open" : ""}`}
        >
          {detailsOpen && (
            <FileSidebar
              info={info}
              mode={mode}
              onModeChange={setMode}
              busy={busy}
              changed={changed}
              editorOpen={Boolean(editor)}
              documentDraftOpen={documentDraftOpen}
              onAdd={() => startInsert(info.totalLines)}
              depth={depth}
              onDepth={setTreeDepth}
              isMac={isMac}
              stats={stats}
              valid={visibleValid}
              errors={visibleErrors}
              limited={visibleLimited}
              validating={validating}
              onValidate={() => void validate()}
              onClose={() => setDetailsOpen(false)}
            />
          )}
          <section className="editor-shell">
            <DocumentBar
              info={info}
              quantity={quantity}
              onQuantityChange={changeCount}
              customCount={customCount}
              onCustomCountChange={setCustomCount}
              onCustomCountCommit={() => void load(start, count)}
              jump={jump}
              onJumpChange={setJump}
              onGo={goTo}
              jumpInput={jumpInput}
              busy={busy}
              start={start}
              hasMore={page.hasMore}
              onPrevious={() =>
                void load(
                  history.current.pop() ?? Math.max(1, start - count),
                  count,
                )
              }
              onNext={() => {
                history.current.push(start);
                void load(page.nextLine, count);
              }}
            />
            {editor?.insert && (
              <div className="new-record-editor">
                <Suspense
                  fallback={<div className="loading">{t("loading")}</div>}
                >
                  <RecordEditor
                    inline
                    text={editorDrafts.get(editor.id) ?? editor.text}
                    title={`${t("add")} · L${editor.line}`}
                    onDraftChange={(text) => editorDrafts.set(editor.id, text)}
                    onClose={closeEditor}
                    onApply={insertRecord}
                  />
                </Suspense>
              </div>
            )}
            {changed && (
              <div className="notice">
                <AlertCircle size={15} />
                {t("changed")}
                <button onClick={() => info.path && void openPath(info.path)}>
                  {t("reload")}
                </button>
              </div>
            )}
            {error && (
              <div className="notice error-notice" role="alert">
                <AlertCircle size={15} />
                {error}
                <button aria-label={t("close")} onClick={() => setError("")}>
                  <X size={14} />
                </button>
              </div>
            )}
            {documentDraftOpen ? (
              <DocumentDraftPane
                draft={documentDraft}
                onDraftChange={setDocumentDraft}
                onError={setError}
                busy={busy}
                onApply={() => void applyDocumentDraft()}
                onCopy={() => void copy(documentDraft)}
              />
            ) : (
              <RecordList
                records={records}
                singleRoot={info.format === "json"}
                mode={mode}
                busy={busy}
                disabled={busy || changed || Boolean(editor)}
                editor={editor}
                editorDrafts={editorDrafts}
                closeEditor={closeEditor}
                onReplace={replaceRecord}
                query={query}
                stateFor={stateFor}
                depth={depth}
                treeVersion={treeVersion}
                fontScale={fontScale / 100}
                scroll={scroll}
                copy={(text) => void copy(text)}
                search={(text) => {
                  setQuery(text);
                  setSearchOpen(true);
                  searchInput.current?.focus();
                }}
                edit={(record) => startEdit(record.raw, record.line)}
                duplicate={(line) =>
                  void applyEdit({ kind: "duplicate", line }).catch((e) =>
                    setError(String(e)),
                  )
                }
                remove={(line) => {
                  void (
                    desktop
                      ? confirm(t("deleteConfirm"), {
                          title: "JSONL Studio",
                          kind: "warning",
                        })
                      : Promise.resolve(window.confirm(t("deleteConfirm")))
                  )
                    .then((ok) => {
                      if (ok) return applyEdit({ kind: "delete", line });
                    })
                    .catch((e) => setError(String(e)));
                }}
              />
            )}
            <footer className="statusbar">
              <span>
                <span className="status-dot" />
                {t("range")}{" "}
                {page.records.length
                  ? `${start.toLocaleString()}–${(page.nextLine - 1).toLocaleString()}`
                  : "0"}{" "}
                / {info.totalLines.toLocaleString()}
              </span>
              <span>
                {quantity === "all" ||
                quantity === "custom" ||
                (page.records.length < count && page.hasMore)
                  ? t("bounded")
                  : `${t("readOnly")} · ${info.encoding}`}
              </span>
            </footer>
          </section>
          {searchOpen && (
            <SearchResults
              query={query}
              searching={searching}
              hits={hits}
              activeHit={activeHit}
              scanned={searchScanned}
              totalLines={info.totalLines}
              onSelect={(index) => {
                setActiveHit(index);
                void jumpHit(hits[index]);
              }}
              onClose={() => setSearchOpen(false)}
            />
          )}
        </div>
      ) : (
        <Welcome
          error={error}
          busy={busy}
          isMac={isMac}
          onOpen={() => void openFile()}
          onNew={() => void createDocument()}
          onSample={() => void importData(sample)}
        />
      )}
      {recoverable && (
        <div className="notice recovery-notice">
          {t("recovery")}
          <button
            onClick={() =>
              void invoke<Info>("restore_document")
                .then(install)
                .then(() => setRecoverable(false))
                .catch((e) => setError(String(e)))
            }
          >
            {t("restore")}
          </button>
          <button
            onClick={() =>
              void invoke("discard_recovery")
                .then(() => setRecoverable(false))
                .catch((e) => setError(String(e)))
            }
          >
            {t("discard")}
          </button>
        </div>
      )}
      {toast && (
        <div className="toast" role="status">
          <Check size={15} />
          {toast}
        </div>
      )}
    </div>
  );
}
