import { usePreferences } from "./app-preferences";

function PlaceholderMetric({ label }: { label: string }) {
  return (
    <div className="metric-card placeholder-metric">
      <span className="metric-label">{label}</span>
      <strong>—</strong>
    </div>
  );
}

export function StudioPlaceholder() {
  const { t } = usePreferences();
  return (
    <section className="route-result studio-placeholder" aria-label="Попередній вигляд студії">
      <div className="route-result-heading">
        <div>
          <span className="result-eyebrow">{t("previewSettings")}</span>
          <h3>{t("importRoute")}</h3>
        </div>
        <span className="segment-count">очікується GPX</span>
      </div>
      <div className="preview-and-settings">
        <div className="preview-column">
          <div className="route-map-frame route-aspect-1-1 placeholder-map">
            <div className="placeholder-map-content">
              <span aria-hidden="true">⌖</span>
              <strong>{t("map2d")}</strong>
              <p>{t("gpxSupport")}</p>
            </div>
            <div className="route-map-badge">МАРШРУТ · 2D</div>
          </div>
          <div className="playback-panel placeholder-controls" aria-label="Керування анімацією недоступне">
            <button className="playback-main-button" type="button" disabled aria-label="Відтворити маршрут">▶</button>
            <button className="playback-restart-button" type="button" disabled aria-label="На початок">↺</button>
            <div className="timeline-control">
              <div className="timeline-meta"><span>ПОПЕРЕДНІЙ ПЕРЕГЛЯД</span><span>— <i>/</i> —</span></div>
              <div className="placeholder-timeline" />
            </div>
          </div>
          <div className="export-panel placeholder-export" aria-label="Експорт відео недоступний">
            <div className="export-copy"><strong>{t("localExport")}</strong><span>{t("mapMetrics")}</span></div>
            <button className="export-button" type="button" disabled>{t("export")}</button>
          </div>
        </div>
        <aside className="video-settings placeholder-settings" aria-label="Налаштування перегляду недоступні">
          <div className="video-settings-heading"><span>{t("previewSettings")}</span><small>{t("savedLocally")}</small></div>
          <div className="settings-field"><span>{t("videoTitle")}</span><div className="placeholder-input" /></div>
          <div className="settings-field"><span>{t("aspect")}</span><div className="settings-options"><button disabled>16:9</button><button disabled>9:16</button><button disabled>1:1</button></div></div>
          <div className="settings-field"><span>{t("camera")}</span><div className="settings-options"><button disabled>{t("follow")}</button><button disabled>{t("overview")}</button></div></div>
          <div className="settings-field"><span>{t("resolution")}</span><div className="settings-options"><button disabled>720p</button><button disabled>1080p</button></div></div>
          <div className="settings-field"><span>{t("duration")}</span><div className="settings-options"><button disabled>10 с</button><button disabled>20 с</button><button disabled>30 с</button></div></div>
          <div className="settings-field metric-settings"><span>{t("metrics")}</span>
            <label><input type="checkbox" disabled /> <span>{t("distance")}</span></label>
            <label><input type="checkbox" disabled /> <span>{t("activityTime")}</span></label>
            <label><input type="checkbox" disabled /> <span>{t("avgSpeed")}</span></label>
            <label><input type="checkbox" disabled /> <span>{t("gain")}</span></label>
            <label><input type="checkbox" disabled /> <span>{t("loss")}</span></label>
          </div>
        </aside>
      </div>
      <div className="metrics-grid">
        <PlaceholderMetric label="ПРОЙДЕНО" />
        <PlaceholderMetric label="ЧАС АКТИВНОСТІ" />
        <PlaceholderMetric label="СЕР. ШВИДКІСТЬ" />
        <PlaceholderMetric label="НАБІР ВИСОТИ" />
        <PlaceholderMetric label="СПУСК" />
      </div>
      <section className="elevation-profile placeholder-elevation" aria-label="Профіль висоти недоступний">
        <div className="elevation-profile-heading"><span>ПРОФІЛЬ ВИСОТИ</span><span>—</span></div>
        <div className="placeholder-elevation-line" />
        <div className="elevation-scale"><span>0 км</span><span>— км</span></div>
      </section>
    </section>
  );
}
