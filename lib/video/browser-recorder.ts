import type { VideoResolution } from "./settings";

export type BrowserVideoFormat = "video/mp4" | "video/webm";

export type BrowserVideoOptions = {
  source: HTMLCanvasElement;
  durationSeconds: number;
  aspectRatio: "16:9" | "9:16" | "1:1";
  resolution: VideoResolution;
  title: string;
  onFrame: (progress: number) => { distanceLabel: string; elapsedLabel: string };
  onProgress: (progress: number) => void;
  signal: AbortSignal;
};

export function getVideoCanvasSize(
  aspectRatio: BrowserVideoOptions["aspectRatio"],
  resolution: VideoResolution,
): [number, number] {
  if (resolution === "1080p") {
    return aspectRatio === "9:16" ? [1080, 1920] : aspectRatio === "1:1" ? [1080, 1080] : [1920, 1080];
  }
  return aspectRatio === "9:16" ? [720, 1280] : aspectRatio === "1:1" ? [720, 720] : [1280, 720];
}

function selectFormat(): BrowserVideoFormat {
  if (typeof MediaRecorder === "undefined") throw new Error("Цей браузер не підтримує запис відео.");
  if (MediaRecorder.isTypeSupported("video/mp4;codecs=avc1.42E01E")) return "video/mp4";
  if (MediaRecorder.isTypeSupported("video/mp4")) return "video/mp4";
  if (MediaRecorder.isTypeSupported("video/webm;codecs=vp9")) return "video/webm";
  if (MediaRecorder.isTypeSupported("video/webm;codecs=vp8")) return "video/webm";
  if (MediaRecorder.isTypeSupported("video/webm")) return "video/webm";
  throw new Error("Браузер не підтримує запис у MP4 або WebM.");
}

function drawFrame(
  context: CanvasRenderingContext2D,
  source: HTMLCanvasElement,
  width: number,
  height: number,
  title: string,
  progress: number,
  distanceLabel: string,
  elapsedLabel: string,
) {
  context.fillStyle = "#101511";
  context.fillRect(0, 0, width, height);

  const scale = Math.min(width / source.width, height / source.height);
  const drawWidth = source.width * scale;
  const drawHeight = source.height * scale;
  context.drawImage(source, (width - drawWidth) / 2, (height - drawHeight) / 2, drawWidth, drawHeight);

  const inset = Math.round(width * 0.045);
  const fontScale = width / 1280;
  context.fillStyle = "rgba(12, 16, 15, 0.78)";
  context.beginPath();
  context.roundRect(inset, inset, Math.min(width - inset * 2, 460 * fontScale), 66 * fontScale, 12 * fontScale);
  context.fill();
  context.fillStyle = "#f6f4ef";
  context.font = `600 ${Math.max(14, 21 * fontScale)}px system-ui, sans-serif`;
  context.fillText(title.slice(0, 52) || "Мій маршрут", inset + 18 * fontScale, inset + 28 * fontScale);
  context.fillStyle = "#b8c2bc";
  context.font = `500 ${Math.max(10, 12 * fontScale)}px system-ui, sans-serif`;
  context.fillText("OpenFreeMap © OpenMapTiles Data from OpenStreetMap", inset + 18 * fontScale, inset + 49 * fontScale);

  const cardY = height - inset - 78 * fontScale;
  const cardWidth = Math.min(290 * fontScale, (width - inset * 3) / 2);
  const cardHeight = 66 * fontScale;
  const cards = [
    { label: "ПРОЙДЕНО", value: distanceLabel },
    { label: "ЧАС ВІДЕО", value: elapsedLabel },
  ];
  cards.forEach((card, index) => {
    const x = inset + index * (cardWidth + 12 * fontScale);
    context.fillStyle = "rgba(12, 16, 15, 0.84)";
    context.beginPath();
    context.roundRect(x, cardY, cardWidth, cardHeight, 11 * fontScale);
    context.fill();
    context.fillStyle = "#b8c2bc";
    context.font = `700 ${Math.max(9, 10 * fontScale)}px system-ui, sans-serif`;
    context.fillText(card.label, x + 14 * fontScale, cardY + 23 * fontScale);
    context.fillStyle = "#fff";
    context.font = `650 ${Math.max(15, 20 * fontScale)}px system-ui, sans-serif`;
    context.fillText(card.value, x + 14 * fontScale, cardY + 49 * fontScale);
  });

  context.fillStyle = "#ff7547";
  context.fillRect(inset, height - 4, (width - inset * 2) * progress, 4);
}

export async function recordBrowserVideo(options: BrowserVideoOptions) {
  const format = selectFormat();
  if (typeof options.source.captureStream !== "function") throw new Error("Цей браузер не вміє передавати карту до запису відео.");
  if (!options.source.width || !options.source.height) throw new Error("Карта ще не готова до експорту.");

  const sizes = getVideoCanvasSize(options.aspectRatio, options.resolution);
  const canvas = document.createElement("canvas");
  canvas.width = sizes[0];
  canvas.height = sizes[1];
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Не вдалося створити полотно для відео.");

  const stream = canvas.captureStream(30);
  const mimeType = format === "video/mp4" && MediaRecorder.isTypeSupported("video/mp4;codecs=avc1.42E01E")
    ? "video/mp4;codecs=avc1.42E01E"
    : format;
  const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: options.resolution === "1080p" ? 8_000_000 : 5_000_000 });
  const chunks: BlobPart[] = [];

  return new Promise<{ blob: Blob; format: BrowserVideoFormat }>((resolve, reject) => {
    let animationFrame = 0;
    let settled = false;
    let startedAt = 0;
    const cleanUp = () => {
      cancelAnimationFrame(animationFrame);
      options.signal.removeEventListener("abort", cancel);
      stream.getTracks().forEach((track) => track.stop());
    };
    const fail = (error: Error) => {
      if (settled) return;
      settled = true;
      cleanUp();
      reject(error);
    };
    const cancel = () => {
      if (settled) return;
      settled = true;
      if (recorder.state !== "inactive") recorder.stop();
      cleanUp();
      reject(new DOMException("Експорт скасовано.", "AbortError"));
    };

    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunks.push(event.data);
    };
    recorder.onerror = () => fail(new Error("Під час кодування відео сталася помилка."));
    recorder.onstop = () => {
      if (settled) return;
      settled = true;
      cleanUp();
      if (chunks.length === 0) {
        reject(new Error("Браузер не створив відеофайл."));
        return;
      }
      resolve({ blob: new Blob(chunks, { type: mimeType }), format });
    };

    if (options.signal.aborted) {
      cancel();
      return;
    }
    options.signal.addEventListener("abort", cancel, { once: true });

    const draw = (timestamp: number) => {
      if (settled) return;
      if (startedAt === 0) startedAt = timestamp;
      const progress = Math.min(1, (timestamp - startedAt) / (options.durationSeconds * 1000));
      const metrics = options.onFrame(progress);
      drawFrame(context, options.source, canvas.width, canvas.height, options.title, progress, metrics.distanceLabel, metrics.elapsedLabel);
      options.onProgress(progress);
      if (progress >= 1) {
        recorder.stop();
        return;
      }
      animationFrame = requestAnimationFrame(draw);
    };

    try {
      recorder.start(500);
      animationFrame = requestAnimationFrame(draw);
    } catch (error) {
      fail(error instanceof Error ? error : new Error("Не вдалося почати запис відео."));
    }
  });
}
