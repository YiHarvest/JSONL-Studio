import type { RefObject } from "react";
import { useTranslation } from "react-i18next";
import { FileJson2, ChevronLeft, ChevronRight } from "lucide-react";
import type { Info } from "../model";

export function DocumentBar({
  info,
  quantity,
  onQuantityChange,
  customCount,
  onCustomCountChange,
  onCustomCountCommit,
  jump,
  onJumpChange,
  onGo,
  jumpInput,
  busy,
  start,
  hasMore,
  onPrevious,
  onNext,
}: {
  info: Info;
  quantity: string;
  onQuantityChange: (quantity: string) => void;
  customCount: number;
  onCustomCountChange: (count: number) => void;
  onCustomCountCommit: () => void;
  jump: string;
  onJumpChange: (jump: string) => void;
  onGo: () => void;
  jumpInput: RefObject<HTMLInputElement | null>;
  busy: boolean;
  start: number;
  hasMore: boolean;
  onPrevious: () => void;
  onNext: () => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="document-bar">
      <div className="document-identity">
        <FileJson2 size={15} />
        <strong>{info.name}</strong>
        {info.dirty && <span className="unsaved-label">{t("unsaved")}</span>}
      </div>
      <div className="range-controls">
        <label>
          {t("show")}{" "}
          <select
            aria-label={t("show")}
            value={quantity}
            disabled={busy}
            onChange={(e) => onQuantityChange(e.target.value)}
          >
            {[10, 50, 100, 500, 1000].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
            <option value="all">{t("all")}</option>
            <option value="custom">{t("custom")}</option>
          </select>
        </label>
        {quantity === "custom" && (
          <input
            type="number"
            aria-label={t("custom")}
            min="1"
            max="1000"
            value={customCount}
            onChange={(e) => onCustomCountChange(Number(e.target.value))}
            onBlur={onCustomCountCommit}
          />
        )}
        <label>
          {t("from")}{" "}
          <input
            ref={jumpInput}
            type="number"
            min="1"
            max={Math.max(1, info.totalLines)}
            value={jump}
            onChange={(e) => onJumpChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !busy) onGo();
            }}
          />
        </label>
        <button className="small-button" disabled={busy} onClick={onGo}>
          {t("go")}
        </button>
        <button
          className="icon-button"
          aria-label={t("previous")}
          disabled={busy || start <= 1}
          onClick={onPrevious}
        >
          <ChevronLeft size={16} />
        </button>
        <button
          className="icon-button"
          aria-label={t("next")}
          disabled={busy || !hasMore}
          onClick={onNext}
        >
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
}
