// The preview decoder downsizes to CSS pixels. Retry misses from the original
// video so a dense pass isn't reduced to two or three pixels per QR module.
export function cameraReader(
  video: HTMLVideoElement,
  onCode: (text: string) => void,
  onUnavailable: () => void,
) {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx || typeof Worker === "undefined") return null;
  let worker: Worker;
  try {
    worker = new Worker(new URL("./qr.worker.ts", import.meta.url));
  } catch {
    return null;
  }

  let ready = false;
  let sent = -Infinity;
  const startup = setTimeout(unavailable, 12000);
  function stop() {
    clearTimeout(startup);
    ready = false;
    worker.onmessage = null;
    worker.onerror = null;
    worker.terminate();
  }
  function unavailable() {
    stop();
    onUnavailable();
  }
  worker.onerror = (event) => {
    event.preventDefault();
    unavailable();
  };
  worker.onmessage = ({ data }) => {
    if (data.unavailable) return unavailable();
    clearTimeout(startup);
    ready = true;
    if (data.text && performance.now() - sent < 900) onCode(data.text);
  };

  return {
    stop,
    // Only one frame in flight. Discard pending results when changing guests.
    reset() {
      sent = -Infinity;
    },
    retry() {
      if (!ready || performance.now() - sent < 180 || video.readyState < 2)
        return;
      const { videoWidth: w, videoHeight: h } = video;
      const side = Math.min(w, h);
      if (!side) return;
      const size = Math.min(side, 960);
      if (canvas.width !== size) canvas.width = canvas.height = size;
      try {
        ctx.drawImage(
          video,
          (w - side) / 2,
          (h - side) / 2,
          side,
          side,
          0,
          0,
          size,
          size,
        );
        const frame = ctx.getImageData(0, 0, size, size);
        sent = performance.now();
        ready = false;
        worker.postMessage(frame, [frame.data.buffer]);
      } catch {
        unavailable();
      }
    },
  };
}
