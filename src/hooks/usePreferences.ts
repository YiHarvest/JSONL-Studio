import { useEffect, useState } from "react";
import i18n from "../i18n";

export function usePreferences() {
  const [language, setLanguage] = useState(
    localStorage.getItem("language") ?? "system",
  );
  const [theme, setTheme] = useState(localStorage.getItem("theme") ?? "system");
  const [detailsOpen, setDetailsOpen] = useState(
    localStorage.getItem("detailsOpen") !== "false",
  );
  const [fontScale, setFontScale] = useState(() => {
    const stored = Number(localStorage.getItem("fontScale") ?? 100);
    return Number.isFinite(stored) ? Math.min(180, Math.max(80, stored)) : 100;
  });
  useEffect(() => {
    localStorage.setItem("theme", theme);
    const media = matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      document.documentElement.dataset.theme =
        theme === "system" ? (media.matches ? "dark" : "light") : theme;
    };
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [theme]);
  useEffect(() => {
    localStorage.setItem("detailsOpen", String(detailsOpen));
  }, [detailsOpen]);
  useEffect(() => {
    localStorage.setItem("fontScale", String(fontScale));
  }, [fontScale]);
  useEffect(() => {
    document.documentElement.lang = i18n.language;
  }, [language]);
  return {
    language,
    setLanguage,
    theme,
    setTheme,
    detailsOpen,
    setDetailsOpen,
    fontScale,
    setFontScale,
  };
}
