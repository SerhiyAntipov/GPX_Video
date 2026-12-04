# Browser video export proof of concept

## Architecture

The first local export path uses the browser's `MediaRecorder` API. MapLibre renders the existing OpenFreeMap street map and animated route in its browser canvas. A separate 30 FPS canvas copies that map frame and draws a title, OpenFreeMap/OpenStreetMap attribution, travelled distance, video time, and a progress strip. The output canvas is captured and encoded by `MediaRecorder`; the resulting Blob is downloaded locally. GPX data is not sent to an encoding service.

The output canvas is 1920×1080 for 1080p 16:9, 1080×1920 for 1080p 9:16, and 1080×1080 for 1080p 1:1. The optional 720p mode uses 1280×720, 720×1280, or 720×720. The route runs for the configured 10, 20, or 30 seconds, followed by a two-second hold on the finish point so the final location and metrics can be read. The render runs in real time for that total duration. Progress reflects elapsed recording time. The user can cancel and receive a browser error when recording or canvas capture is unavailable.

## Container selection

At runtime the exporter checks `MediaRecorder.isTypeSupported`. It requests MP4 when the browser reports MP4 support; otherwise it requests WebM (VP9, VP8, then the browser default). The filename extension follows the recorder's selected container. There is no transcoding step, so this proof of concept does not guarantee MP4 in every browser. FFmpeg/WASM remains an option to evaluate if cross-browser MP4 is required.

## Current limits

- The map is the existing OpenFreeMap vector street map, not satellite imagery. Do not describe this export as satellite video.
- MP4 availability depends on the browser and installed codecs. WebM is a supported fallback.
- MapLibre uses `preserveDrawingBuffer` so its canvas can be copied into the recording canvas; this may increase GPU memory use.
- The browser records in real time; a 30-second export takes at least 30 seconds. Background-tab throttling may affect smoothness.
- This is a local proof of concept, not yet verified for large routes, every browser, or end-to-end playback across players.

## Manual proof-of-concept check

1. Run `npm run dev`, open the Studio, and import a GPX file.
2. Wait for the map and route to finish loading, then choose a 10-second duration.
3. Start export. Confirm the progress advances while the route line and marker move, and that distance and video time change in the exported frames.
4. Confirm the downloaded file has the matching `.mp4` or `.webm` extension and plays in a browser media player.
5. Start another export and cancel it. Confirm the cancel state appears and no download starts.
6. Repeat in a browser that supports MP4 recording and one that only supports WebM to check both branches.

This checklist is a manual procedure; completion is not claimed until it has been run in a browser.
