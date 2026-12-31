import { useTranslation } from "react-i18next";
import { FilePlus2, Check, Copy } from "lucide-react";
import { sizeLabel } from "../model";

const MAX_DOCUMENT_DRAFT = 8 * 1024 * 1024;

export function DocumentDraftPane({
  draft,
  onDraftChange,
  onError,
  busy,
  onApply,
  onCopy,
}: {
  draft: string;
  onDraftChange: (draft: string) => void;
  onError: (message: string) => void;
  busy: boolean;
  onApply: () => void;
  onCopy: () => void;
}) {
  const { t } = useTranslation();
  return (
    <main className="document-draft-pane">
      <section
        className="document-draft-card"
        aria-labelledby="document-draft-title"
      >
        <header>
          <div>
            <FilePlus2 size={19} />
            <div>
              <h2 id="document-draft-title">{t("newFileTitle")}</h2>
              <p>{t("newFileText")}</p>
            </div>
          </div>
          <button className="button" disabled={!draft} onClick={onCopy}>
            <Copy size={14} />
            {t("copyDraft")}
          </button>
        </header>
        <textarea
          autoFocus
          aria-label={t("documentJsonl")}
          spellCheck={false}
          value={draft}
          onChange={(e) => {
            const next = e.target.value;
            if (new TextEncoder().encode(next).length > MAX_DOCUMENT_DRAFT) {
              onError(t("draftTooLarge"));
              return;
            }
            onError("");
            onDraftChange(next);
          }}
          placeholder={
            '{"id": 1, "message": "Hello"}\n{"id": 2, "message": "你好"}'
          }
        />
        <footer>
          <span>
            {sizeLabel(new TextEncoder().encode(draft).length)} / 8 MiB ·{" "}
            {t("local")}
          </span>
          <button className="button primary" disabled={busy} onClick={onApply}>
            <Check size={14} />
            {busy ? t("loading") : t("apply")}
          </button>
        </footer>
      </section>
    </main>
  );
}
