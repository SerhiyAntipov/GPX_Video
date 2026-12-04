"use client";

import type { ActivityMetrics } from "@/lib/gpx/types";
import { usePreferences } from "./app-preferences";
import { CAMERA_MODES, METRIC_KEYS, VIDEO_ASPECT_RATIOS, VIDEO_DURATIONS, VIDEO_RESOLUTIONS, type MetricKey, type VideoResolution, type VideoSettings } from "@/lib/video/settings";

const resolutionLabels: Record<VideoResolution, string> = {
  "720p": "720p",
  "1080p": "1080p",
};

function isMetricAvailable(key: MetricKey, metrics: ActivityMetrics) {
  if (key === "distance") return true;
  if (key === "duration") return metrics.durationSeconds !== undefined;
  if (key === "speed") return metrics.averageSpeedMps !== undefined;
  return metrics.elevationGainMeters !== undefined && metrics.elevationLossMeters !== undefined;
}

type VideoSettingsProps = {
  settings: VideoSettings;
  metrics: ActivityMetrics;
  onChange: (settings: VideoSettings) => void;
};

export function VideoSettingsPanel({ settings, metrics, onChange }: VideoSettingsProps) {
  const { t } = usePreferences();
  function update(patch: Partial<VideoSettings>) {
    onChange({ ...settings, ...patch });
  }

  return (
    <aside className="video-settings" aria-label="Налаштування перегляду">
      <div className="video-settings-heading">
        <span>{t("previewSettings")}</span>
        <small>{t("savedLocally")}</small>
      </div>
      <label className="settings-field">
        <span>{t("videoTitle")}</span>
        <input value={settings.title} maxLength={80} onChange={(event) => update({ title: event.currentTarget.value })} placeholder={t("titlePlaceholder")} />
      </label>
      <fieldset className="settings-field">
        <legend>{t("aspect")}</legend>
        <div className="settings-options" role="radiogroup" aria-label="Формат кадру">
          {VIDEO_ASPECT_RATIOS.map((ratio) => (
            <button key={ratio} type="button" role="radio" aria-checked={settings.aspectRatio === ratio} onClick={() => update({ aspectRatio: ratio })}>{ratio}</button>
          ))}
        </div>
      </fieldset>
      <fieldset className="settings-field">
        <legend>{t("camera")}</legend>
        <div className="settings-options camera-options" role="radiogroup" aria-label="Режим камери">
          {CAMERA_MODES.map((mode) => (
            <button key={mode} type="button" role="radio" aria-checked={settings.cameraMode === mode} onClick={() => update({ cameraMode: mode })}>{mode === "follow" ? t("follow") : t("overview")}</button>
          ))}
        </div>
      </fieldset>
      <fieldset className="settings-field">
        <legend>{t("resolution")}</legend>
        <div className="settings-options" role="radiogroup" aria-label="Роздільна здатність відео">
          {VIDEO_RESOLUTIONS.map((resolution) => (
            <button key={resolution} type="button" role="radio" aria-checked={settings.resolution === resolution} onClick={() => update({ resolution })}>{resolutionLabels[resolution]}</button>
          ))}
        </div>
      </fieldset>
      <fieldset className="settings-field">
        <legend>{t("duration")}</legend>
        <div className="settings-options" role="radiogroup" aria-label="Тривалість перегляду">
          {VIDEO_DURATIONS.map((seconds) => (
            <button key={seconds} type="button" role="radio" aria-checked={settings.durationSeconds === seconds} onClick={() => update({ durationSeconds: seconds })}>{seconds} с</button>
          ))}
        </div>
      </fieldset>
      <fieldset className="settings-field metric-settings">
        <legend>{t("metrics")}</legend>
        {METRIC_KEYS.map((key) => {
          const available = isMetricAvailable(key, metrics);
          return (
            <label key={key} className={!available ? "is-unavailable" : ""}>
              <input
                type="checkbox"
                checked={settings.visibleMetrics[key] && available}
                disabled={!available}
                onChange={(event) => update({ visibleMetrics: { ...settings.visibleMetrics, [key]: event.currentTarget.checked } })}
              />
              <span>{t(key === "distance" ? "distance" : key === "duration" ? "activityTime" : key === "speed" ? "avgSpeed" : key === "elevationGain" ? "gain" : "loss")}</span>
              {!available && <small>{t("unavailable")}</small>}
            </label>
          );
        })}
      </fieldset>
    </aside>
  );
}
