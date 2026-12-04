"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { createRouteTimeline, getRoutePosition } from "@/lib/animation/route-timeline";
import { RoutePlayerClock } from "@/lib/animation/route-player-clock";
import type { ActivityMetrics, TrackData } from "@/lib/gpx/types";
import { DEFAULT_VIDEO_SETTINGS, normalizeVideoSettings, VIDEO_END_HOLD_SECONDS, type VideoSettings } from "@/lib/video/settings";
import { recordBrowserVideo } from "@/lib/video/browser-recorder";
import { RouteMap, type RouteMapController } from "./route-map";
import { VideoSettingsPanel } from "./video-settings";
import { ElevationProfile } from "./elevation-profile";
import { usePreferences } from "./app-preferences";

function formatDistance(meters: number) {
  if (meters < 1000) return `${Math.round(meters)} м`;
  return `${(meters / 1000).toFixed(2)} км`;
}

function formatDuration(seconds?: number) {
  if (seconds === undefined) return "—";
  const totalSeconds = Math.round(seconds);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const remainder = totalSeconds % 60;
  if (hours > 0) return `${hours}:${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`;
  return `${minutes}:${String(remainder).padStart(2, "0")}`;
}

function MetricCard({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <div className="metric-card">
      <span className="metric-label">{label}</span>
      <strong>{value}<small>{unit ? ` ${unit}` : ""}</small></strong>
    </div>
  );
}

function PlayIcon() {
  return <svg aria-hidden="true" viewBox="0 0 20 20"><path d="M6 3.8c0-.6.7-.9 1.2-.6l9.1 5.8a1.2 1.2 0 0 1 0 2L7.2 16.8c-.5.3-1.2 0-1.2-.6V3.8Z" fill="currentColor" /></svg>;
}

function PauseIcon() {
  return <svg aria-hidden="true" viewBox="0 0 20 20"><path d="M5.5 4.2c0-.7.5-1.2 1.2-1.2h1.1C8.5 3 9 3.5 9 4.2v11.6c0 .7-.5 1.2-1.2 1.2H6.7c-.7 0-1.2-.5-1.2-1.2V4.2Zm6.5 0c0-.7.5-1.2 1.2-1.2h1.1c.7 0 1.2.5 1.2 1.2v11.6c0 .7-.5 1.2-1.2 1.2h-1.1c-.7 0-1.2-.5-1.2-1.2V4.2Z" fill="currentColor" /></svg>;
}

function RestartIcon() {
  return <svg aria-hidden="true" viewBox="0 0 20 20"><path d="M4.1 7.2A6.6 6.6 0 1 1 3.5 11M4 3.8v3.8h3.8M10 6.2v4l2.8 1.7" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

const SETTINGS_STORAGE_KEY = "gpx-video.preview-settings.v1";

function readStoredSettings(): VideoSettings {
  if (typeof window === "undefined") return DEFAULT_VIDEO_SETTINGS;
  try {
    const stored = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    return stored ? normalizeVideoSettings(JSON.parse(stored)) : DEFAULT_VIDEO_SETTINGS;
  } catch {
    return DEFAULT_VIDEO_SETTINGS;
  }
}

export function RoutePreview({ track, metrics }: { track: TrackData; metrics: ActivityMetrics }) {
  const { t, language, theme } = usePreferences();
  const timeline = useMemo(() => createRouteTimeline(track), [track]);
  const playerRef = useRef<RoutePlayerClock | null>(null);
  const mapControllerRef = useRef<RouteMapController | null>(null);
  const currentProgressRef = useRef(0);
  const lastUiUpdateRef = useRef(0);
  const lastExportUiUpdateRef = useRef(0);
  const [progress, setProgress] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMapReady, setIsMapReady] = useState(false);
  const [settings, setSettings] = useState<VideoSettings>(readStoredSettings);
  const [exportStatus, setExportStatus] = useState<{ kind: "idle" | "recording" | "done" | "error"; progress: number; message?: string }>({ kind: "idle", progress: 0 });
  const exportAbortRef = useRef<AbortController | null>(null);

  function changeSettings(nextSettings: VideoSettings) {
    if (nextSettings.durationSeconds !== settings.durationSeconds) {
      playerRef.current?.pause();
      setIsPlaying(false);
    }
    setSettings(nextSettings);
    try {
      window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(nextSettings));
    } catch {
      // Settings are still applied in this browser session.
    }
  }

  const updateProgress = useCallback((nextProgress: number) => {
    currentProgressRef.current = nextProgress;
    mapControllerRef.current?.setProgress(nextProgress);
    const now = performance.now();
    if (now - lastUiUpdateRef.current >= 80 || nextProgress === 0 || nextProgress === 1) {
      lastUiUpdateRef.current = now;
      setProgress(nextProgress);
    }
  }, []);

  const handleMapReady = useCallback((controller: RouteMapController | null) => {
    mapControllerRef.current = controller;
    setIsMapReady(Boolean(controller));
    controller?.setProgress(currentProgressRef.current);
  }, []);

  useEffect(() => {
    const player = new RoutePlayerClock(updateProgress, () => setIsPlaying(false), settings.durationSeconds * 1000);
    player.seek(currentProgressRef.current);
    playerRef.current = player;
    return () => {
      player.destroy();
      if (playerRef.current === player) playerRef.current = null;
    };
  }, [settings.durationSeconds, updateProgress]);

  useEffect(() => () => {
    mapControllerRef.current = null;
  }, []);

  const currentPosition = getRoutePosition(timeline, progress);
  const isExporting = exportStatus.kind === "recording";
  function togglePlayback() {
    const player = playerRef.current;
    if (!player || isExporting) return;
    if (isPlaying) {
      player.pause();
      setIsPlaying(false);
    } else {
      player.play();
      setIsPlaying(true);
    }
  }

  function restartPlayback() {
    if (isExporting) return;
    playerRef.current?.restart();
    setIsPlaying(false);
    setProgress(0);
  }

  function seekPlayback(value: string) {
    seekToProgress(Number(value) / 1000);
  }

  function seekToProgress(nextProgress: number) {
    if (isExporting) return;
    const normalizedProgress = Math.max(0, Math.min(1, nextProgress));
    playerRef.current?.seek(normalizedProgress);
    currentProgressRef.current = normalizedProgress;
    mapControllerRef.current?.setProgress(normalizedProgress);
    setProgress(normalizedProgress);
    lastUiUpdateRef.current = performance.now();
  }

  async function exportVideo() {
    const source = mapControllerRef.current?.getCanvas();
    if (!source || exportAbortRef.current) return;
    const abortController = new AbortController();
    exportAbortRef.current = abortController;
    playerRef.current?.pause();
    setIsPlaying(false);
    mapControllerRef.current?.prepareForRecording();
    currentProgressRef.current = 0;
    setProgress(0);
    setExportStatus({ kind: "recording", progress: 0 });
    try {
      const totalExportDurationSeconds = settings.durationSeconds + VIDEO_END_HOLD_SECONDS;
      const { blob, format } = await recordBrowserVideo({
        source,
        durationSeconds: totalExportDurationSeconds,
        aspectRatio: settings.aspectRatio,
        resolution: settings.resolution,
        title: settings.title.trim() || track.name || track.sourceFileName,
        signal: abortController.signal,
        onFrame: (frameProgress) => {
          const routeProgress = Math.min(1, (frameProgress * totalExportDurationSeconds) / settings.durationSeconds);
          updateProgress(routeProgress);
          const position = getRoutePosition(timeline, routeProgress);
          return {
            distanceLabel: formatDistance(position?.distanceMeters ?? 0),
            elapsedLabel: formatDuration(Math.min(settings.durationSeconds, frameProgress * totalExportDurationSeconds)),
          };
        },
        onProgress: (nextProgress) => {
          const now = performance.now();
          if (now - lastExportUiUpdateRef.current >= 100 || nextProgress === 1) {
            lastExportUiUpdateRef.current = now;
            setExportStatus({ kind: "recording", progress: nextProgress });
          }
        },
      });
      const extension = format === "video/mp4" ? "mp4" : "webm";
      const fileName = (settings.title.trim() || track.name || "gpx-video")
        .normalize("NFKD")
        .replace(/[^\w-]+/g, "-")
        .replace(/^-+|-+$/g, "") || "gpx-video";
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${fileName}.${extension}`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
      setExportStatus({ kind: "done", progress: 1, message: `${t("downloaded")} ${extension.toUpperCase()}.` });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        setExportStatus({ kind: "idle", progress: 0, message: "Експорт скасовано." });
      } else {
        setExportStatus({ kind: "error", progress: 0, message: error instanceof Error ? error.message : "Не вдалося створити відео." });
      }
    } finally {
      exportAbortRef.current = null;
    }
  }

  return (
    <section className="route-result" aria-label={t("importRoute")}>
      <div className="route-result-heading">
        <div>
          <span className="result-eyebrow">GPX · {language === "uk" ? "ФАЙЛ ОБРОБЛЕНО ЛОКАЛЬНО" : "FILE PROCESSED LOCALLY"}</span>
          <h3>{settings.title.trim() || track.name || track.sourceFileName}</h3>
        </div>
        <span className="segment-count">{track.segments.length} {track.segments.length === 1 ? t("segments") : t("segmentsPlural")}</span>
      </div>
      <div className="preview-and-settings">
        <div className="preview-column">
            <RouteMap key={theme} timeline={timeline} aspectRatio={settings.aspectRatio} cameraMode={settings.cameraMode} appTheme={theme} onReady={handleMapReady} />
          <div className="export-panel" aria-label="Експорт відео">
            <div className="export-copy">
              <strong>{t("localExport")} · {settings.resolution} · 30 {language === "uk" ? "кадрів/с" : "fps"} · +{VIDEO_END_HOLD_SECONDS} {language === "uk" ? "с фіналу" : "s final hold"}</strong>
              <span>{exportStatus.kind === "recording" ? `${t("recording")} · ${Math.round(exportStatus.progress * 100)}%` : t("mapMetrics")}</span>
            </div>
            {exportStatus.kind === "recording" ? (
              <button className="export-button export-cancel" type="button" onClick={() => exportAbortRef.current?.abort()}>{t("cancel")}</button>
            ) : (
              <button className="export-button" type="button" onClick={() => void exportVideo()} disabled={!isMapReady}>
                {exportStatus.kind === "done" ? t("exportAgain") : t("export")}
              </button>
            )}
            {exportStatus.kind === "recording" && <progress className="export-progress" max="100" value={Math.round(exportStatus.progress * 100)} aria-label="Хід експорту" />}
            {exportStatus.message && <p className={`export-message ${exportStatus.kind === "error" ? "is-error" : ""}`} role="status">{exportStatus.message}</p>}
          </div>
      <div className="playback-panel" aria-label="Керування анімацією маршруту">
        <button className="playback-main-button" type="button" onClick={togglePlayback} disabled={isExporting} aria-label={isPlaying ? "Пауза" : "Відтворити маршрут"} title={isExporting ? t("recording") : (isPlaying ? "Пауза" : "Відтворити маршрут")}>
          {isPlaying ? <PauseIcon /> : <PlayIcon />}
        </button>
        <button className="playback-restart-button" type="button" onClick={restartPlayback} disabled={isExporting} aria-label="На початок" title="На початок">
          <RestartIcon />
        </button>
        <div className="timeline-control">
          <div className="timeline-meta">
            <span>ПОПЕРЕДНІЙ ПЕРЕГЛЯД</span>
            <span>{formatDuration(progress * settings.durationSeconds)} <i>/</i> {formatDuration(settings.durationSeconds)}</span>
          </div>
          <input
            type="range"
            min="0"
            max="1000"
            step="1"
            value={Math.round(progress * 1000)}
            onChange={(event) => seekPlayback(event.currentTarget.value)}
            disabled={isExporting}
            aria-label="Перемотати маршрут"
            style={{ "--timeline-progress": `${progress * 100}%` } as CSSProperties}
          />
        </div>
      </div>
        </div>
        <VideoSettingsPanel settings={settings} metrics={metrics} onChange={changeSettings} />
      </div>
      <div className="metrics-grid">
        {settings.visibleMetrics.distance && <MetricCard label={t("distance")} value={formatDistance(currentPosition?.distanceMeters ?? 0)} unit={`${language === "uk" ? "з" : "of"} ${formatDistance(metrics.totalDistanceMeters)}`} />}
        {settings.visibleMetrics.duration && metrics.durationSeconds !== undefined && <MetricCard label={t("activityTime")} value={formatDuration(currentPosition?.elapsedSeconds)} unit={`/ ${formatDuration(metrics.durationSeconds)}`} />}
        {settings.visibleMetrics.speed && metrics.averageSpeedMps !== undefined && <MetricCard label={t("avgSpeed")} value={(metrics.averageSpeedMps * 3.6).toFixed(1)} unit="км/год" />}
        {settings.visibleMetrics.elevationGain && metrics.elevationGainMeters !== undefined && <MetricCard label={t("gain")} value={`${Math.round(metrics.elevationGainMeters)}`} unit="м" />}
        {settings.visibleMetrics.elevationLoss && metrics.elevationLossMeters !== undefined && <MetricCard label={t("loss")} value={`${Math.round(metrics.elevationLossMeters)}`} unit="м" />}
      </div>
      {metrics.elevationProfile && (
        <ElevationProfile
          profile={metrics.elevationProfile}
          totalDistanceMeters={metrics.totalDistanceMeters}
          progress={progress}
          onSeek={seekToProgress}
        />
      )}
      <p className="metric-note">
        {timeline.durationSeconds === undefined ? t("unavailableTime") : t("routeSync")} {language === "uk" ? "Сегменти не з’єднуються; під час переходу між ними маркер перестрибує до наступного сегмента. Набір висоти рахується без згладжування." : "Segments stay separate; the marker jumps to the next segment between them. Elevation gain is calculated without smoothing."}
      </p>
    </section>
  );
}
