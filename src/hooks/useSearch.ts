import { useCallback, useEffect, useRef, useState } from "react";
import { searchDocument } from "../bridge";
import type { SearchHit } from "../model";

export function useSearch({
  info,
  setError,
  openResults,
}: {
  info: { totalLines: number } | null;
  setError: (message: string) => void;
  openResults: () => void;
}) {
  const [query, setQuery] = useState("");
  const [searchMode, setSearchMode] = useState("raw");
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchScanned, setSearchScanned] = useState(0);
  const [activeHit, setActiveHit] = useState(-1);
  const searchToken = useRef(0);
  const searchTimer = useRef<number | undefined>(undefined);
  const runSearch = useCallback(async () => {
    if (!query.trim() || !info) return;
    const token = ++searchToken.current;
    const text = query;
    setSearching(true);
    setHits([]);
    setActiveHit(-1);
    setSearchScanned(0);
    setError("");
    let line = 1;
    const found: SearchHit[] = [];
    try {
      while (token === searchToken.current && found.length < 500) {
        const result = await searchDocument(text, searchMode, line);
        if (token !== searchToken.current) break;
        found.push(...result.hits);
        setHits(found.slice(0, 500));
        setSearchScanned(result.nextLine - 1);
        if (!result.hasMore) break;
        line = result.nextLine;
      }
    } catch (e) {
      if (token === searchToken.current) setError(String(e));
    } finally {
      if (token === searchToken.current) setSearching(false);
    }
  }, [info, query, searchMode, setError]);
  useEffect(() => {
    searchToken.current++;
    window.clearTimeout(searchTimer.current);
    setActiveHit(-1);
    if (!query.trim() || !info) {
      setSearching(false);
      setHits([]);
      setSearchScanned(0);
      return;
    }
    openResults();
    searchTimer.current = window.setTimeout(() => void runSearch(), 250);
    return () => window.clearTimeout(searchTimer.current);
  }, [info, query, runSearch, searchMode, openResults]);
  const clear = useCallback(() => {
    searchToken.current++;
    window.clearTimeout(searchTimer.current);
    setActiveHit(-1);
    setSearching(false);
    setHits([]);
    setSearchScanned(0);
  }, []);
  return {
    query,
    setQuery,
    searchMode,
    setSearchMode,
    hits,
    searching,
    searchScanned,
    activeHit,
    setActiveHit,
    runSearch,
    searchTimer,
    clear,
  };
}
