import { useTranslation } from "react-i18next";
import {
  Braces,
  FolderOpen,
  ChevronRight,
  FileJson2,
  FilePlus2,
  ShieldCheck,
} from "lucide-react";
import { desktop } from "../bridge";
import packageInfo from "../../package.json";

export function Welcome({
  error,
  busy,
  isMac,
  onOpen,
  onNew,
  onSample,
}: {
  error: string;
  busy: boolean;
  isMac: boolean;
  onOpen: () => void;
  onNew: () => void;
  onSample: () => void;
}) {
  const { t } = useTranslation();
  return (
    <>
      {error && (
        <div className="notice error-notice" role="alert">
          {error}
        </div>
      )}
      <main className="welcome">
        <div className="welcome-mark">
          <Braces size={46} strokeWidth={1.4} />
          <span className="mark-line" />
        </div>
        <span className="eyebrow">
          {desktop ? "YOUR DATA. YOUR DESKTOP." : "YOUR DATA. YOUR BROWSER."}
        </span>
        <h1>{t("emptyTitle")}</h1>
        <p className="welcome-description">{t("emptyText")}</p>
        <div className="drop-zone">
          <FileJson2 size={27} strokeWidth={1.4} />
          <strong>{t(desktop ? "drop" : "webStart")}</strong>
          <span>
            .json <span className="dot-separator">·</span> .jsonl{" "}
            <span className="dot-separator">·</span> .ndjson
          </span>
          <button className="button primary" disabled={busy} onClick={onOpen}>
            <FolderOpen size={16} />
            {t("open")}
            <kbd>{isMac ? "⌘" : "Ctrl+"}O</kbd>
          </button>
        </div>
        <div className="welcome-actions">
          <button onClick={onNew}>
            <FilePlus2 size={15} />
            {t("new")}
          </button>
          <span>·</span>
          <button onClick={onSample}>
            {t("sample")}
            <ChevronRight size={13} />
          </button>
        </div>
        <div className="welcome-footer">
          <ShieldCheck size={14} />
          {t("local")}
          <span>UTF-8</span>
          <span>JSONL / NDJSON</span>
        </div>
      </main>
      <footer className="statusbar">
        <span>{t("readOnly")}</span>
        <span>JSONL Studio {packageInfo.version}</span>
      </footer>
    </>
  );
}
