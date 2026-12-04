"use client";

import { memo, useEffect, useRef, useState } from "react";
import type { GeoJSONSource, Map as MapLibreMap } from "maplibre-gl";
import {
  getFullRouteGeoJSON,
  getProgressRouteGeoJSON,
  getRoutePointGeoJSON,
  getRoutePosition,
  type RouteTimeline,
} from "@/lib/animation/route-timeline";
import type { CameraMode, VideoAspectRatio } from "@/lib/video/settings";
import type { AppTheme } from "./app-preferences";
import { usePreferences } from "./app-preferences";

export type RouteMapController = {
  setProgress: (progress: number) => void;
  prepareForRecording: () => void;
  getCanvas: () => HTMLCanvasElement | null;
};
type RouteMapProps = {
  timeline: RouteTimeline;
  aspectRatio: VideoAspectRatio;
  cameraMode: CameraMode;
  appTheme: AppTheme;
  onReady: (controller: RouteMapController | null) => void;
};
type MapTheme = "dark" | "light";

// Percentage of each half of the viewport reserved as the follow dead zone.
// Increase this value to make the camera wait longer before moving.
const CAMERA_DEAD_ZONE_PERCENT = 10;

const styles: Record<MapTheme, string> = {
  dark: "https://tiles.openfreemap.org/styles/fiord",
  light: "https://tiles.openfreemap.org/styles/positron",
};

function makeDarkStyleFallback(id: string) {
  if (id === "circle-11") {
    const size = 22;
    const data = new Uint8Array(size * size * 4);
    const center = (size - 1) / 2;
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const distance = Math.hypot(x - center, y - center);
        if (distance > 9.5) continue;
        const offset = (y * size + x) * 4;
        const edge = distance > 7.5;
        data[offset] = edge ? 90 : 205;
        data[offset + 1] = edge ? 96 : 207;
        data[offset + 2] = edge ? 103 : 210;
        data[offset + 3] = 255;
      }
    }
    return { image: { width: size, height: size, data }, pixelRatio: 2 };
  }

  if (id === "wood-pattern") {
    const size = 16;
    const data = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        if ((x - y + size) % 6 > 1) continue;
        const offset = (y * size + x) * 4;
        data[offset] = 102;
        data[offset + 1] = 122;
        data[offset + 2] = 104;
        data[offset + 3] = 105;
      }
    }
    return { image: { width: size, height: size, data }, pixelRatio: 1 };
  }

  return undefined;
}

function addRouteLayers(map: MapLibreMap, timeline: RouteTimeline, progress: number, theme: MapTheme) {
  // style.load guarantees the style is ready for sources/layers, even when its tiles
  // are still loading. isStyleLoaded() is intentionally not checked here because
  // it can stay false during that interval and would skip the route permanently.
  if (map.getSource("activity-route-base")) return;

  map.addSource("activity-route-base", {
    type: "geojson",
    data: getFullRouteGeoJSON(timeline),
  });
  map.addLayer({
    id: "activity-route-base-line",
    type: "line",
    source: "activity-route-base",
    paint: {
      "line-color": theme === "light" ? "#174b45" : "#e1e8f7",
      "line-width": 3.5,
      "line-opacity": theme === "light" ? 0.9 : 0.88,
    },
    layout: { "line-cap": "round", "line-join": "round" },
  });

  map.addSource("activity-route-progress", {
    type: "geojson",
    data: getProgressRouteGeoJSON(timeline, progress),
  });
  map.addLayer({
    id: "activity-route-progress-line",
    type: "line",
    source: "activity-route-progress",
    paint: {
      "line-color": "#ff7547",
      "line-width": 4.5,
      "line-opacity": 0.95,
      "line-blur": 0.25,
    },
    layout: { "line-cap": "round", "line-join": "round" },
  });

  const routePoints = timeline.segments.flatMap((segment) => segment.points);
  const first = routePoints[0];
  const last = routePoints[routePoints.length - 1];
  const markerFeatures = [
    { type: "Feature" as const, properties: { kind: "start" }, geometry: { type: "Point" as const, coordinates: [first.longitude, first.latitude] } },
    { type: "Feature" as const, properties: { kind: "finish" }, geometry: { type: "Point" as const, coordinates: [last.longitude, last.latitude] } },
  ];
  map.addSource("activity-markers", {
    type: "geojson",
    data: { type: "FeatureCollection", features: markerFeatures },
  });
  map.addLayer({
    id: "activity-markers-layer",
    type: "circle",
    source: "activity-markers",
    paint: {
      "circle-radius": ["match", ["get", "kind"], "start", 7, 6],
      "circle-color": ["match", ["get", "kind"], "start", "#ff7547", "#f7f4eb"],
      "circle-stroke-color": "#18201f",
      "circle-stroke-width": 2,
    },
  });

  map.addSource("activity-current-position", {
    type: "geojson",
    data: getRoutePointGeoJSON(timeline, progress),
  });
  map.addLayer({
    id: "activity-current-position-layer",
    type: "circle",
    source: "activity-current-position",
    paint: {
      "circle-radius": 8,
      "circle-color": "#ff7547",
      "circle-stroke-color": "#fff4ed",
      "circle-stroke-width": 2.5,
      "circle-blur": 0.08,
    },
  });
}

function RouteMapView({ timeline, aspectRatio, cameraMode, appTheme, onReady }: RouteMapProps) {
  const { t, language } = usePreferences();
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const initialThemeRef = useRef<MapTheme>(appTheme);
  const activeThemeRef = useRef<MapTheme>(appTheme);
  const progressRef = useRef(0);
  const cameraModeRef = useRef<CameraMode>(cameraMode);
  const lastCameraCoordinateRef = useRef<[number, number] | null>(null);
  const cameraTargetRef = useRef<[number, number] | null>(null);
  const cameraFrameRef = useRef<number | null>(null);
  const mapReadyRef = useRef(false);
  const [theme, setTheme] = useState<MapTheme>(appTheme);
  const [isLoading, setIsLoading] = useState(false);
  const [mapError, setMapError] = useState("");

  useEffect(() => {
    cameraModeRef.current = cameraMode;
    lastCameraCoordinateRef.current = null;
    cameraTargetRef.current = null;
    if (cameraMode === "overview" && mapRef.current) {
      const routePoints = timeline.segments.flatMap((segment) => segment.points);
      if (routePoints.length > 0) {
        mapRef.current.fitBounds([
          [Math.min(...routePoints.map((point) => point.longitude)), Math.min(...routePoints.map((point) => point.latitude))],
          [Math.max(...routePoints.map((point) => point.longitude)), Math.max(...routePoints.map((point) => point.latitude))],
        ], { padding: { top: 55, right: 55, bottom: 45, left: 55 }, maxZoom: 15, duration: 500 });
      }
    }
  }, [cameraMode, timeline]);

  useEffect(() => () => {
    if (cameraFrameRef.current !== null) cancelAnimationFrame(cameraFrameRef.current);
  }, []);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    let disposed = false;
    let map: MapLibreMap | undefined;
    setIsLoading(true);
    setMapError("");

    void import("maplibre-gl").then((maplibre) => {
      if (disposed || !containerRef.current) return;
      maplibre.setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).toString());

      map = new maplibre.Map({
        container: containerRef.current,
        style: styles[initialThemeRef.current],
        center: [0, 0],
        zoom: 2,
        attributionControl: { compact: true },
        canvasContextAttributes: { preserveDrawingBuffer: true },
        cooperativeGestures: true,
        maxPitch: 0,
        pitchWithRotate: false,
        dragRotate: false,
        touchPitch: false,
        locale: {
          "NavigationControl.ResetBearing": language === "uk" ? "Повернути карту на північ" : "Reset north",
          "NavigationControl.ZoomIn": language === "uk" ? "Збільшити масштаб" : "Zoom in",
          "NavigationControl.ZoomOut": language === "uk" ? "Зменшити масштаб" : "Zoom out",
          "AttributionControl.ToggleAttribution": language === "uk" ? "Показати або сховати атрибуцію карти" : "Show or hide map attribution",
        },
      });
      mapRef.current = map;
      const applyProgress = (progress: number) => {
        const normalizedProgress = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));
        progressRef.current = normalizedProgress;
        const routeSource = map?.getSource("activity-route-progress") as GeoJSONSource | undefined;
        const positionSource = map?.getSource("activity-current-position") as GeoJSONSource | undefined;
        routeSource?.setData(getProgressRouteGeoJSON(timeline, normalizedProgress));
        positionSource?.setData(getRoutePointGeoJSON(timeline, normalizedProgress));
        const position = getRoutePosition(timeline, normalizedProgress);
        if (cameraModeRef.current === "follow" && mapReadyRef.current && position && map) {
          const target: [number, number] = [position.coordinate.longitude, position.coordinate.latitude];
          const previous = lastCameraCoordinateRef.current;
          const markerPoint = map.project(target);
          const centerPoint = map.project(map.getCenter());
          // Keep the marker close to the center from the beginning. A small
          // dead zone still filters tiny GPS fluctuations without delaying follow.
          const deadZoneX = map.getCanvas().width * (CAMERA_DEAD_ZONE_PERCENT / 100);
          const deadZoneY = map.getCanvas().height * (CAMERA_DEAD_ZONE_PERCENT / 100);
          const offsetX = markerPoint.x - centerPoint.x;
          const offsetY = markerPoint.y - centerPoint.y;
          const outsideX = Math.max(0, Math.abs(offsetX) - deadZoneX) * Math.sign(offsetX);
          const outsideY = Math.max(0, Math.abs(offsetY) - deadZoneY) * Math.sign(offsetY);
          if (!previous || Math.hypot(target[0] - previous[0], target[1] - previous[1]) > 0.00001) {
            lastCameraCoordinateRef.current = target;
          }
          if (outsideX !== 0 || outsideY !== 0) {
            const desiredCenter = map.unproject([centerPoint.x + outsideX, centerPoint.y + outsideY]);
            cameraTargetRef.current = [desiredCenter.lng, desiredCenter.lat];
          }
          if (cameraFrameRef.current === null) {
            const animateCamera = () => {
              cameraFrameRef.current = null;
              if (!map || cameraModeRef.current !== "follow" || !cameraTargetRef.current) return;
              const center = map.getCenter();
              const targetCenter = cameraTargetRef.current;
              const nextCenter: [number, number] = [
                center.lng + (targetCenter[0] - center.lng) * 0.12,
                center.lat + (targetCenter[1] - center.lat) * 0.12,
              ];
              map.jumpTo({ center: nextCenter });
              if (Math.hypot(targetCenter[0] - nextCenter[0], targetCenter[1] - nextCenter[1]) > 0.00001) {
                cameraFrameRef.current = requestAnimationFrame(animateCamera);
              } else {
                cameraTargetRef.current = null;
              }
            };
            cameraFrameRef.current = requestAnimationFrame(animateCamera);
          }
        }
      };
      map.setMissingStyleImageResolver((id) => {
        if (map?.hasImage(id)) return;
        const fallback = makeDarkStyleFallback(id);
        if (fallback) map?.addImage(id, fallback.image, { pixelRatio: fallback.pixelRatio });
      });
      map.addControl(new maplibre.NavigationControl({ showCompass: false }), "top-right");

      map.on("style.load", () => {
        if (!map) return;
        addRouteLayers(map, timeline, progressRef.current, activeThemeRef.current);
        applyProgress(progressRef.current);
        const prepareForRecording = () => {
          if (!map) return;
          applyProgress(0);
          if (cameraModeRef.current !== "follow") return;
          const firstPosition = getRoutePosition(timeline, 0);
          if (!firstPosition) return;
          if (cameraFrameRef.current !== null) cancelAnimationFrame(cameraFrameRef.current);
          cameraFrameRef.current = null;
          cameraTargetRef.current = null;
          lastCameraCoordinateRef.current = [firstPosition.coordinate.longitude, firstPosition.coordinate.latitude];
          map.jumpTo({ center: lastCameraCoordinateRef.current });
        };
        onReady({ setProgress: applyProgress, prepareForRecording, getCanvas: () => map?.getCanvas() ?? null });
        setIsLoading(false);
        map?.once("idle", () => {
          const attribution = map?.getContainer().querySelector(".maplibregl-ctrl-attrib");
          attribution?.removeAttribute("open");
          attribution?.classList.remove("maplibregl-compact-show");
        });
      });

      map.on("load", () => {
        if (!map) return;
        if (cameraFrameRef.current !== null) cancelAnimationFrame(cameraFrameRef.current);
        cameraFrameRef.current = null;
        cameraTargetRef.current = null;
        lastCameraCoordinateRef.current = null;
        applyProgress(progressRef.current);
        const routePoints = timeline.segments.flatMap((segment) => segment.points);
        let minLongitude = Number.POSITIVE_INFINITY;
        let maxLongitude = Number.NEGATIVE_INFINITY;
        let minLatitude = Number.POSITIVE_INFINITY;
        let maxLatitude = Number.NEGATIVE_INFINITY;
        for (const point of routePoints) {
          minLongitude = Math.min(minLongitude, point.longitude);
          maxLongitude = Math.max(maxLongitude, point.longitude);
          minLatitude = Math.min(minLatitude, point.latitude);
          maxLatitude = Math.max(maxLatitude, point.latitude);
        }
        map.fitBounds([
          [minLongitude, minLatitude],
          [maxLongitude, maxLatitude],
        ], { padding: { top: 55, right: 55, bottom: 45, left: 55 }, maxZoom: 15, duration: 0 });
        mapReadyRef.current = true;
        const firstPoint = routePoints[0];
        if (cameraModeRef.current === "follow" && firstPoint) {
          const firstCenter: [number, number] = [firstPoint.longitude, firstPoint.latitude];
          map.jumpTo({ center: firstCenter });
          cameraTargetRef.current = null;
        }
        applyProgress(progressRef.current);
        setIsLoading(false);
      });

      map.on("error", (event) => {
        const message = event.error?.message ?? "";
        if (message) {
          setMapError(language === "uk" ? "Карта не завантажилася. Перевірте підключення до інтернету й спробуйте ще раз." : "The map could not load. Check your connection and try again.");
          setIsLoading(false);
        }
      });
    }).catch(() => {
      if (!disposed) {
        setMapError(language === "uk" ? "Не вдалося запустити мапу в цьому браузері." : "Could not start the map in this browser.");
        setIsLoading(false);
      }
    });

    return () => {
      disposed = true;
      mapReadyRef.current = false;
      cameraTargetRef.current = null;
      if (cameraFrameRef.current !== null) cancelAnimationFrame(cameraFrameRef.current);
      cameraFrameRef.current = null;
      map?.remove();
      mapRef.current = null;
      onReady(null);
    };
  }, [timeline, onReady, language]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    setMapError("");
    setIsLoading(true);
    map.setStyle(styles[theme], { diff: false });
  }, [theme]);

  useEffect(() => {
    mapRef.current?.resize();
  }, [aspectRatio]);

  function selectTheme(nextTheme: MapTheme) {
    initialThemeRef.current = nextTheme;
    activeThemeRef.current = nextTheme;
    setTheme(nextTheme);
  }

  return (
      <div className={`route-map-frame route-aspect-${aspectRatio.replace(":", "-")}`}>
      <div className="route-map-canvas" ref={containerRef} aria-label="Карта з маршрутом" />
      {isLoading && <div className="map-status">{t("mapLoading")}</div>}
      {mapError && <div className="map-status map-error">{mapError}</div>}
      <div className="route-map-badge">{t("map2d")}</div>
      <div className="map-theme-toggle" role="group" aria-label="Тема карти">
        <button type="button" aria-pressed={theme === "light"} onClick={() => selectTheme("light")}>{t("day")}</button>
        <button type="button" aria-pressed={theme === "dark"} onClick={() => selectTheme("dark")}>{t("night")}</button>
      </div>
    </div>
  );
}

export const RouteMap = memo(RouteMapView);
