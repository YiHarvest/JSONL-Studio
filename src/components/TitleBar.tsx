import type { RefObject } from "react";
import { useTranslation } from "react-i18next";
import {
  Braces,
  FilePlus2,
  FolderOpen,
  Search,
  ChevronRight,
  SunMoon,
  Languages,
  X,
  Save,
  PanelLeft,
  PanelRight,
  ZoomIn,
  ZoomOut,
  SaveAll,
} from "lucide-react";
import type { Info } from "../model";
import i18n, { systemLanguage } from "../i18n";

export function TitleBar({
  info,
  busy,
  changed,
  documentDraftOpen,
  isMac,
  detailsOpen,
  onToggleDetails,
  searchOpen,
  onToggleSearch,
  onOpen,
  onNew,
  onSave,
  search,
  language,
  onLanguageChange,
  theme,
  onThemeChange,
  fontScale,
  onFontScaleChange,
}: {
  info: Info | null;
  busy: boolean;
  changed: boolean;
  documentDraftOpen: boolean;
  isMac: boolean;
  detailsOpen: boolean;
  onToggleDetails: () => void;
  searchOpen: boolean;
  onToggleSearch: () => void;
  onOpen: () => void;
  onNew: () => void;
  onSave: (saveAs: boolean) => void;
  search: {
    query: string;
    onQueryChange: (query: string) => void;
    onSearchNow: () => void;
    searching: boolean;
    hitCount: number;
    onFindNext: () => void;
    searchInput: RefObject<HTMLInputElement | null>;
    mode: string;
    onModeChange: (mode: string) => void;
  };
  language: string;
  onLanguageChange: (language: string) => void;
  theme: string;
  onThemeChange: (theme: string) => void;
  fontScale: number;
  onFontScaleChange: (scale: number) => void;
}) {
  const { t } = useTranslation();
  return (
    <header className="titlebar" data-tauri-drag-region>
      <div className="titlebar-leading">
        <div className="brand" data-tauri-drag-region>
          <span className="brand-icon">
            <Braces size={18} strokeWidth={2.1} />
          </span>
          <span className="brand-name">JSONL Studio</span>
        </div>
        {info && (
          <button
            className={`icon-button titlebar-command panel-toggle ${detailsOpen ? "active" : ""}`}
            aria-label={t("navigator")}
            aria-pressed={detailsOpen}
            title={t("navigator")}
            onClick={onToggleDetails}
          >
            <PanelLeft size={17} />
          </button>
        )}
        <span className="titlebar-divider" />
        <button
          className="icon-button titlebar-command"
          disabled={busy}
          aria-label={t("open")}
          title={`${t("open")} · ${isMac ? "⌘" : "Ctrl+"}O`}
          onClick={onOpen}
        >
          <FolderOpen size={17} />
        </button>
        <button
          className="icon-button titlebar-command"
          disabled={busy}
          aria-label={t("new")}
          title={`${t("new")} · ${isMac ? "⌘" : "Ctrl+"}N`}
          onClick={onNew}
        >
          <FilePlus2 size={17} />
        </button>
        <button
          className="icon-button titlebar-command desktop-command"
          disabled={!info || busy || changed || documentDraftOpen}
          aria-label={t("save")}
          title={`${t("save")} · ${isMac ? "⌘" : "Ctrl+"}S`}
          onClick={() => onSave(false)}
        >
          <Save size={17} />
        </button>
        <button
          className="icon-button titlebar-command desktop-command"
          disabled={!info || busy || changed || documentDraftOpen}
          aria-label={t("saveAs")}
          title={t("saveAs")}
          onClick={() => onSave(true)}
        >
          <SaveAll size={17} />
        </button>
      </div>
      <div className="titlebar-search">
        <div className="search-box">
          <Search size={15} />
          <input
            ref={search.searchInput}
            aria-label={t("search")}
            placeholder={t("search")}
            value={search.query}
            onChange={(e) => search.onQueryChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") search.onSearchNow();
            }}
          />
          {search.query && (
            <>
              <span className="match-count">
                {search.searching ? "…" : search.hitCount}
              </span>
              <button
                className="icon-button"
                aria-label={t("findNext")}
                onClick={search.onFindNext}
              >
                <ChevronRight size={14} />
              </button>
              <button
                className="icon-button"
                aria-label={t("close")}
                onClick={() => search.onQueryChange("")}
              >
                <X size={13} />
              </button>
            </>
          )}
        </div>
        <select
          className="search-mode-select"
          aria-label={t("searchMode")}
          value={search.mode}
          onChange={(e) => search.onModeChange(e.target.value)}
        >
          <option value="raw">{t("rawSearch")}</option>
          <option value="key">{t("keySearch")}</option>
          <option value="value">{t("valueSearch")}</option>
        </select>
      </div>
      <div className="titlebar-trailing">
        <div className="zoom-controls" aria-label={t("fontSize")}>
          <button
            className="icon-button"
            aria-label={t("zoomOut")}
            disabled={fontScale <= 80}
            onClick={() => onFontScaleChange(Math.max(80, fontScale - 10))}
          >
            <ZoomOut size={16} />
          </button>
          <button
            className="zoom-value"
            title={`${isMac ? "⌘" : "Ctrl"}+0`}
            onClick={() => onFontScaleChange(100)}
          >
            {fontScale}%
          </button>
          <button
            className="icon-button"
            aria-label={t("zoomIn")}
            disabled={fontScale >= 180}
            onClick={() => onFontScaleChange(Math.min(180, fontScale + 10))}
          >
            <ZoomIn size={16} />
          </button>
        </div>
        {info && (
          <button
            className={`icon-button titlebar-command panel-toggle ${searchOpen ? "active" : ""}`}
            aria-label={t("searchResults")}
            aria-pressed={searchOpen}
            title={t("searchResults")}
            onClick={onToggleSearch}
          >
            <PanelRight size={17} />
          </button>
        )}
        <label
          className={`preference icon-select ${language !== "system" ? "active" : ""}`}
          title={t("language")}
        >
          <Languages size={16} aria-hidden="true" />
          <select
            aria-label={t("language")}
            value={language}
            onChange={(e) => {
              const value = e.target.value;
              onLanguageChange(value);
              localStorage.setItem("language", value);
              void i18n.changeLanguage(
                value === "system" ? systemLanguage() : value,
              );
            }}
          >
            <option value="system">{t("system")}</option>
            <option value="zh">简体中文</option>
            <option value="en">English</option>
          </select>
        </label>
        <label
          className={`preference icon-select ${theme !== "system" ? "active" : ""}`}
          title={t("theme")}
        >
          <SunMoon size={16} aria-hidden="true" />
          <select
            aria-label={t("theme")}
            value={theme}
            onChange={(e) => onThemeChange(e.target.value)}
          >
            <option value="system">{t("system")}</option>
            <option value="light">{t("light")}</option>
            <option value="dark">{t("dark")}</option>
          </select>
        </label>
      </div>
    </header>
  );
}
