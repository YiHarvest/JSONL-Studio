import { useTranslation } from "react-i18next";
import { Search, X } from "lucide-react";
import { HighlightText } from "./HighlightText";
import type { SearchHit } from "../model";

export function SearchResults({
  query,
  searching,
  hits,
  activeHit,
  scanned,
  totalLines,
  onSelect,
  onClose,
}: {
  query: string;
  searching: boolean;
  hits: SearchHit[];
  activeHit: number;
  scanned: number;
  totalLines: number;
  onSelect: (index: number) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  return (
    <aside className="search-results" aria-label={t("searchResults")}>
      <header className="sidebar-header">
        <span>
          <Search size={15} />
          {t("searchResults")}
        </span>
        <button
          className="icon-button"
          aria-label={t("close")}
          onClick={onClose}
        >
          <X size={14} />
        </button>
      </header>
      <div className="search-summary">
        {query
          ? searching
            ? t("searching")
            : `${hits.length} ${t("matches")}`
          : t("searchHint")}
        {query && (
          <span>
            {scanned.toLocaleString()} / {totalLines.toLocaleString()} · max 500
          </span>
        )}
      </div>
      <div className="search-result-list">
        {!query ? (
          <div className="sidebar-empty">{t("searchHint")}</div>
        ) : !searching && !hits.length ? (
          <div className="sidebar-empty">{t("noMatches")}</div>
        ) : (
          hits.map((hit, index) => (
            <button
              className={activeHit === index ? "active" : ""}
              key={`${hit.line}:${hit.pointer}:${index}`}
              onClick={() => onSelect(index)}
            >
              <span className="search-result-meta">
                <strong>L{hit.line}</strong>
                <code>{hit.pointer || "$"}</code>
              </span>
              <span className="search-preview">
                <HighlightText text={hit.preview} query={query} />
              </span>
            </button>
          ))
        )}
      </div>
    </aside>
  );
}
