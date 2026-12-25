import { useEffect, useRef, useState } from "react";
import { Compartment, EditorState } from "@codemirror/state";
import {
  EditorView,
  keymap,
  lineNumbers,
  highlightActiveLine,
} from "@codemirror/view";
import { defaultKeymap, history, historyKeymap } from "@codemirror/commands";
import { json } from "@codemirror/lang-json";
import { useTranslation } from "react-i18next";
import { X, Check, Pencil } from "lucide-react";
import { desktop } from "../bridge";

export function RecordEditor({
  text,
  title,
  onApply,
  onClose,
  onDraftChange,
  inline = false,
}: {
  text: string;
  title: string;
  onApply: (text: string) => Promise<void>;
  onClose: () => void;
  onDraftChange?: (text: string) => void;
  inline?: boolean;
}) {
  const { t } = useTranslation();
  const initialText = useRef(text).current;
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const contentAttributes = useRef(new Compartment());
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!host.current) return;
    const editor = new EditorView({
      parent: host.current,
      state: EditorState.create({
        doc: initialText,
        extensions: [
          lineNumbers(),
          highlightActiveLine(),
          history(),
          json(),
          keymap.of([...defaultKeymap, ...historyKeymap]),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) onDraftChange?.(update.state.doc.toString());
          }),
          contentAttributes.current.of(
            EditorView.contentAttributes.of({
              "aria-label": t("recordJson"),
            }),
          ),
          EditorView.lineWrapping,
          EditorView.theme({
            "&": {
              height: inline ? "300px" : "350px",
              fontSize: "calc(12px * var(--reader-font-scale, 1))",
            },
            ".cm-scroller": { overflow: "auto", fontFamily: "var(--code)" },
            ".cm-gutters": {
              background: "var(--chrome)",
              color: "var(--muted)",
              borderRight: "1px solid var(--border)",
            },
            ".cm-content": { caretColor: "var(--accent)" },
          }),
        ],
      }),
    });
    view.current = editor;
    editor.focus();
    return () => {
      editor.destroy();
      view.current = null;
    };
    // The editor owns its document instance. Later translation changes only
    // reconfigure the accessible label and must not reset the user's draft.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inline]);
  const draftCallback = useRef(onDraftChange);
  draftCallback.current = onDraftChange;
  useEffect(() => {
    return () => {
      const editor = view.current;
      if (editor) draftCallback.current?.(editor.state.doc.toString());
    };
  }, []);
  useEffect(() => {
    view.current?.dispatch({
      effects: contentAttributes.current.reconfigure(
        EditorView.contentAttributes.of({ "aria-label": t("recordJson") }),
      ),
    });
  }, [t]);
  const apply = async () => {
    setBusy(true);
    setError("");
    try {
      await onApply(view.current?.state.doc.toString() ?? text);
      onClose();
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  };
  const content = (
    <section
      className={inline ? "inline-record-editor" : "paste-modal editor-modal"}
      role={inline ? "region" : "dialog"}
      aria-modal={inline ? undefined : "true"}
      aria-labelledby="editor-title"
    >
      <header>
        <Pencil size={20} />
        <h2 id="editor-title">{title}</h2>
        <button
          className="icon-button"
          aria-label={t("close")}
          disabled={busy}
          onClick={onClose}
        >
          <X size={18} />
        </button>
      </header>
      <p>{t(desktop ? "editHint" : "editHintWeb")}</p>
      <div ref={host} className="code-editor" />
      {error && (
        <p className="error-color" role="alert">
          {error}
        </p>
      )}
      <footer>
        <span>JSON · 2 MiB max</span>
        <button className="button" disabled={busy} onClick={onClose}>
          {t("cancel")}
        </button>
        <button
          className="button primary"
          disabled={busy}
          onClick={() => void apply()}
        >
          <Check size={14} />
          {busy ? t("loading") : t("apply")}
        </button>
      </footer>
    </section>
  );
  return inline ? content : <div className="modal-backdrop">{content}</div>;
}
