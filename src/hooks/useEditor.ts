import { useCallback, useEffect, useRef, useState } from "react";
import { parseTree, pretty } from "../model";

export interface EditorState {
  id: number;
  line: number;
  text: string;
  insert: boolean;
}

export function useEditor() {
  const [editor, setEditor] = useState<EditorState | null>(null);
  const editorId = useRef(0);
  const editorDrafts = useRef(new Map<number, string>());
  const closeEditor = useCallback(() => {
    setEditor(null);
  }, []);
  useEffect(() => {
    if (!editor) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [editor]);
  const startInsert = useCallback((totalLines: number) => {
    const id = ++editorId.current;
    editorDrafts.current.set(id, "{}");
    setEditor({ id, line: totalLines + 1, text: "{}", insert: true });
  }, []);
  const startEdit = useCallback((raw: string, line: number) => {
    let text = raw;
    try {
      text = pretty(parseTree(text));
    } catch {
      /* repair malformed record */
    }
    const id = ++editorId.current;
    editorDrafts.current.set(id, text);
    setEditor({ id, line, text, insert: false });
  }, []);
  const clear = useCallback(() => {
    editorDrafts.current.clear();
    setEditor(null);
  }, []);
  return {
    editor,
    editorDrafts: editorDrafts.current,
    startInsert,
    startEdit,
    closeEditor,
    clear,
  };
}
