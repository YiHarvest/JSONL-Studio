import { useTranslation } from "react-i18next";
import {
  Braces,
  X,
  Plus,
  AlignLeft,
  WrapText,
  Rows3,
  FileCode2,
  SlidersHorizontal,
} from "lucide-react";
import { desktop } from "../bridge";
import { sizeLabel, type Info, type ViewMode } from "../model";

export function FileSidebar({
  info,
  mode,
  onModeChange,
  busy,
  changed,
  editorOpen,
  documentDraftOpen,
  onAdd,
  depth,
  onDepth,
  isMac,
  stats,
  valid,
  errors,
  limited,
  validating,
  onValidate,
  onClose,
}: {
  info: Info;
  mode: ViewMode;
  onModeChange: (mode: ViewMode) => void;
  busy: boolean;
  changed: boolean;
  editorOpen: boolean;
  documentDraftOpen: boolean;
  onAdd: () => void;
  depth: number;
  onDepth: (depth: number) => void;
  isMac: boolean;
  stats: [number, number] | null;
  valid: number;
  errors: number;
  limited: number;
  validating: boolean;
  onValidate: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  return (
    <aside className="file-sidebar" aria-label={t("navigator")}>
      <header className="sidebar-header">
        <span>
          <SlidersHorizontal size={15} />
          {t("navigator")}
        </span>
        <button
          className="icon-button"
          aria-label={t("close")}
          onClick={onClose}
        >
          <X size={14} />
        </button>
      </header>
      <nav className="sidebar-section" aria-label={t("viewMode")}>
        <span className="sidebar-section-title">{t("views")}</span>
        <div className="view-list">
          {(["tree", "pretty", "wrap", "raw", "source"] as ViewMode[]).map(
            (value) => (
              <button
                key={value}
                aria-pressed={mode === value}
                className={mode === value ? "active" : ""}
                onClick={() => onModeChange(value)}
              >
                {value === "tree" && <Braces size={15} />}
                {value === "pretty" && <AlignLeft size={15} />}
                {value === "wrap" && <WrapText size={15} />}
                {value === "raw" && <Rows3 size={15} />}
                {value === "source" && <FileCode2 size={15} />}
                <span>{t(value)}</span>
              </button>
            ),
          )}
        </div>
      </nav>
      {info.format !== "json" && (
        <section className="sidebar-section">
          <span className="sidebar-section-title">{t("documentActions")}</span>
          <button
            className="sidebar-primary-action"
            disabled={busy || changed || editorOpen || documentDraftOpen}
            onClick={onAdd}
          >
            <Plus size={15} />
            {t("add")}
          </button>
        </section>
      )}
      {mode === "tree" && (
        <section className="sidebar-section">
          <span className="sidebar-section-title">{t("treeOptions")}</span>
          <div className="tree-sidebar-actions">
            <button onClick={() => onDepth(129)}>{t("expand")}</button>
            <button onClick={() => onDepth(0)}>{t("collapse")}</button>
          </div>
          <div className="depth-selector">
            {[1, 2, 3].map((value) => (
              <button
                className={depth === value ? "active" : ""}
                key={value}
                onClick={() => onDepth(value)}
              >
                {t("depth")} {value}
              </button>
            ))}
          </div>
          <span className="sidebar-hint">
            {isMac ? "Option" : "Alt"} + click
          </span>
        </section>
      )}
      <section className="file-info">
        <span className="sidebar-section-title">{t("fileDetails")}</span>
        <div className="file-heading">
          <div>
            <h1>
              {info.name}
              {info.dirty && (
                <span className="unsaved-label">{t("unsaved")}</span>
              )}
            </h1>
            <p title={info.path ?? ""}>
              {info.path ??
                t(
                  desktop
                    ? "scratchNotice"
                    : info.scratch
                      ? "scratchNoticeWeb"
                      : "webFileNotice",
                )}
            </p>
          </div>
        </div>
        <div className="file-facts">
          <div>
            <span>{t("fileSize")}</span>
            <strong>{sizeLabel(info.size)}</strong>
            <span>
              {info.encoding} · {info.newline}
            </span>
          </div>
          <div>
            <span>{t("recordCount")}</span>
            <strong>
              {info.totalLines.toLocaleString()}{" "}
              <small>{t(info.format === "json" ? "jsonValue" : "lines")}</small>
            </strong>
            <span>
              {info.modified
                ? `${t("modified")} ${new Date(info.modified * 1000).toLocaleString()}`
                : info.format === "json"
                  ? "JSON"
                  : "JSONL / NDJSON"}
            </span>
          </div>
          <div className="validation-fact">
            <span>{t("validation")}</span>
            <strong>
              <span className="valid-color">
                {stats ? stats[0].toLocaleString() : valid.toLocaleString()}
              </span>
              <small> {t("valid")}</small>
              <span className={errors || stats?.[1] ? "error-color" : ""}>
                {" "}
                · {stats ? stats[1].toLocaleString() : errors}
              </span>
              <small> {t("errors")}</small>
              {!stats && limited > 0 && (
                <>
                  <span className="limited-color">
                    {" "}
                    · {limited.toLocaleString()}
                  </span>
                  <small> {t("limited")}</small>
                </>
              )}
            </strong>
            <button
              disabled={validating || busy || changed}
              onClick={onValidate}
            >
              {validating ? t("validating") : t("validate")}
            </button>
          </div>
        </div>
      </section>
    </aside>
  );
}
