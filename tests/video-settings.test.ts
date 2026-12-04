import { describe, expect, it } from "vitest";
import { DEFAULT_VIDEO_SETTINGS, normalizeVideoSettings } from "../lib/video/settings";
import { getVideoCanvasSize } from "../lib/video/browser-recorder";

describe("video settings", () => {
  it("uses defaults for missing or invalid values", () => {
    expect(normalizeVideoSettings(null)).toEqual(DEFAULT_VIDEO_SETTINGS);
    expect(normalizeVideoSettings({ aspectRatio: "4:3", durationSeconds: 90 })).toMatchObject({
      aspectRatio: "16:9",
      durationSeconds: 20,
    });
  });

  it("keeps supported settings and fills metric defaults", () => {
    expect(normalizeVideoSettings({
      title: "Вечірня пробіжка",
      aspectRatio: "9:16",
      resolution: "1080p",
      durationSeconds: 30,
      visibleMetrics: { distance: false },
    })).toEqual({
      title: "Вечірня пробіжка",
      aspectRatio: "9:16",
      durationSeconds: 30,
      resolution: "1080p",
      cameraMode: "follow",
      visibleMetrics: { distance: false, duration: true, speed: true, elevationGain: true, elevationLoss: true },
    });
  });

  it("maps export settings to real canvas dimensions", () => {
    expect(getVideoCanvasSize("16:9", "1080p")).toEqual([1920, 1080]);
    expect(getVideoCanvasSize("9:16", "1080p")).toEqual([1080, 1920]);
    expect(getVideoCanvasSize("1:1", "1080p")).toEqual([1080, 1080]);
    expect(getVideoCanvasSize("16:9", "720p")).toEqual([1280, 720]);
  });
});
