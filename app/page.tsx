"use client";

import { GpxUpload } from "./components/gpx-upload";
import { usePreferences } from "./components/app-preferences";

function RouteGlyph() {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" fill="none">
      <path d="M8 37c7-1 5-15 13-15 6 0 5 9 12 7 4-1 4-9 7-18" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeDasharray="1 1" />
      <circle cx="8" cy="37" r="4" fill="#ff7547" />
      <circle cx="40" cy="11" r="4" fill="#f6f4ef" />
    </svg>
  );
}

export default function Home() {
  const { language, theme, setLanguage, setTheme, t } = usePreferences();
  return (
    <main className="studio-shell">
      <header className="topbar">
        <a className="brand" href="#home" aria-label="GPX Video — головна">
          <span className="brand-mark"><RouteGlyph /></span>
          <span>gpx<span className="brand-light">video</span></span>
        </a>
        <div className="topbar-right">
          <span className="local-badge"><span className="status-dot" /> {t("beta")}</span>
          <div className="preference-switches" aria-label="Налаштування застосунку">
            <button type="button" aria-pressed={theme === "dark"} onClick={() => setTheme(theme === "dark" ? "light" : "dark")} title={t("theme")}>{theme === "dark" ? "☾" : "☀"}</button>
            <button type="button" aria-pressed={language === "en"} onClick={() => setLanguage(language === "uk" ? "en" : "uk")} title={t("language")}>{language.toUpperCase()}</button>
          </div>
          <button className="help-button" aria-label={t("help")}>?</button>
        </div>
      </header>

      <section className="welcome" id="home">
        <div className="eyebrow"><span className="eyebrow-line" /> {t("routeStudio")}</div>
        <h1>{t("hero")}<br /><span>{t("heroAccent")}</span></h1>
        <p className="intro">{t("intro")}<br className="desktop-break" /> {t("intro2")}</p>

        <div className="workspace-card">
          <div className="workspace-head">
            <div>
              <div className="workspace-label">{t("newProject")}</div>
              <h2>{t("importRoute")}</h2>
            </div>
            <span className="step-count"><span>01</span> / 03</span>
          </div>

          <GpxUpload />

          <div className="privacy-note"><span className="lock-icon" aria-hidden="true">◈</span> {t("privacy")}</div>
        </div>

        <div className="workflow" aria-label={t("workflowVideo")}>
          <div className="workflow-item active"><span className="workflow-number">1</span><span>{t("workflowImport")}</span></div>
          <span className="workflow-connector" />
          <div className="workflow-item"><span className="workflow-number">2</span><span>{t("workflowPreview")}</span></div>
          <span className="workflow-connector" />
          <div className="workflow-item"><span className="workflow-number">3</span><span>{t("workflowVideo")}</span></div>
        </div>
      </section>

      <footer className="footer"><span>YOUR ACTIVITY. YOUR MOVIE.</span><span>{t("footer")} <i>✳</i></span></footer>
    </main>
  );
}
