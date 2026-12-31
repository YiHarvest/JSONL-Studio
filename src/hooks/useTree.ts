import { useCallback, useRef, useState } from "react";
import type { TreeState } from "../components/tree/JsonTree";

export function useTree() {
  const states = useRef(new Map<number, TreeState>());
  const [depth, setDepth] = useState(2);
  const [treeVersion, setTreeVersion] = useState(0);
  const stateFor = (line: number) => {
    if (!states.current.has(line))
      states.current.set(line, { open: new Map(), limits: new Map() });
    return states.current.get(line)!;
  };
  const setTreeDepth = (value: number) => {
    states.current.forEach((s) => s.open.clear());
    setDepth(value);
    setTreeVersion((v) => v + 1);
  };
  const clear = useCallback(() => {
    states.current.clear();
    setDepth(2);
    setTreeVersion((v) => v + 1);
  }, []);
  const refresh = useCallback(() => {
    states.current.clear();
    setTreeVersion((v) => v + 1);
  }, []);
  return {
    states,
    depth,
    treeVersion,
    setTreeVersion,
    stateFor,
    setTreeDepth,
    clear,
    refresh,
  };
}
