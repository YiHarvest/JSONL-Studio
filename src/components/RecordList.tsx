import { Suspense, useEffect, type RefObject } from "react";
import { useTranslation } from "react-i18next";
import { useVirtualizer } from "@tanstack/react-virtual";
import { AlertCircle, Copy, LoaderCircle } from "lucide-react";
import type { RecordData, ViewMode } from "../model";
import { RecordCard } from "./RecordCard";
import { HighlightText } from "./HighlightText";
import { LazyJsonTree } from "./tree/LazyJsonTree";
import type { TreeState } from "./tree/JsonTree";
import { RecordEditor } from "./LazyRecordEditor";
import type { EditorState } from "../hooks/useEditor";

export function RecordList({
  records,
  singleRoot,
  mode,
  busy,
  disabled,
  editor,
  editorDrafts,
  closeEditor,
  onReplace,
  query,
  stateFor,
  depth,
  treeVersion,
  fontScale,
  scroll,
  copy,
  search,
  edit,
  duplicate,
  remove,
}: {
  records: RecordData[];
  singleRoot: boolean;
  mode: ViewMode;
  busy: boolean;
  disabled: boolean;
  editor: EditorState | null;
  editorDrafts: Map<number, string>;
  closeEditor: () => void;
  onReplace: (text: string) => Promise<void>;
  query: string;
  stateFor: (line: number) => TreeState;
  depth: number;
  treeVersion: number;
  fontScale: number;
  scroll: RefObject<HTMLDivElement | null>;
  copy: (text: string) => void;
  search: (text: string) => void;
  edit: (record: RecordData) => void;
  duplicate: (line: number) => void;
  remove: (line: number) => void;
}) {
  const { t } = useTranslation();
  const virtual = useVirtualizer({
    count: records.length,
    getScrollElement: () => scroll.current,
    estimateSize: () => (mode === "tree" ? 240 : 160) * fontScale,
    overscan: 3,
    getItemKey: (index) => records[index].line,
  });
  useEffect(() => {
    virtual.measure();
  }, [mode, depth, treeVersion, fontScale, virtual]);
  const loading = <div className="loading">{t("loading")}</div>;
  return (
    <main className="reader" ref={scroll} aria-busy={busy}>
      {busy && !editor ? (
        <div className="loading">
          <LoaderCircle size={22} className="spin" />
          {t("loading")}
        </div>
      ) : !records.length ? (
        <div className="empty-records">{t("noRecords")}</div>
      ) : mode === "source" ? (
        <div className="source-panel">
          {records.some((record) => record.truncated) && (
            <div className="source-limit-notice">
              <AlertCircle size={14} />
              {t("sourcePreviewLimited")}
            </div>
          )}
          <button
            className="source-copy"
            onClick={() => copy(records.map((r) => r.source).join(""))}
          >
            <Copy size={14} />
            {t("copySource")}
          </button>
          <pre>
            <HighlightText
              text={records.map((r) => r.source).join("")}
              query={query}
            />
          </pre>
        </div>
      ) : (
        <div
          style={{
            height: virtual.getTotalSize(),
            position: "relative",
            width: "100%",
          }}
        >
          {virtual.getVirtualItems().map((item) => (
            <div
              key={`${item.key}:${treeVersion}`}
              data-index={item.index}
              ref={virtual.measureElement}
              className="virtual-record"
              style={{ transform: `translateY(${item.start}px)` }}
            >
              <RecordCard
                singleRoot={singleRoot}
                record={records[item.index]}
                mode={mode}
                treeState={stateFor(records[item.index].line)}
                depth={depth}
                copy={copy}
                disabled={disabled}
                query={query}
                fontScale={fontScale}
                inlineEditor={
                  editor &&
                  !editor.insert &&
                  editor.line === records[item.index].line ? (
                    <Suspense fallback={loading}>
                      <RecordEditor
                        inline
                        text={editorDrafts.get(editor.id) ?? editor.text}
                        title={`${t("edit")} · L${editor.line}`}
                        onDraftChange={(text) =>
                          editorDrafts.set(editor.id, text)
                        }
                        onClose={closeEditor}
                        onApply={(text) => onReplace(text)}
                      />
                    </Suspense>
                  ) : undefined
                }
                lazyTree={
                  records[item.index].truncated ? (
                    <LazyJsonTree
                      line={records[item.index].line}
                      state={stateFor(records[item.index].line)}
                      defaultDepth={depth}
                      copy={copy}
                      search={search}
                      query={query}
                      fontScale={fontScale}
                    />
                  ) : undefined
                }
                search={search}
                edit={() => edit(records[item.index])}
                duplicate={() => duplicate(records[item.index].line)}
                remove={() => remove(records[item.index].line)}
              />
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
