import { prepareZXingModule, readBarcodes } from "zxing-wasm/reader";

// Bundle the decoder with the site. Camera frames never leave this device.
const wasm = new URL("zxing-wasm/reader/zxing_reader.wasm", import.meta.url);
prepareZXingModule({
  overrides: { locateFile: () => wasm.href },
  fireImmediately: true,
}).then(
  () => self.postMessage({ ready: true }),
  () => self.postMessage({ unavailable: true }),
);

self.onmessage = async ({ data }: MessageEvent<ImageData>) => {
  try {
    const codes = await readBarcodes(data, {
      formats: ["QRCode"],
      textMode: "Plain",
      maxNumberOfSymbols: 2,
      tryHarder: true,
      tryInvert: true,
    });
    const code = codes.length === 1 ? codes[0] : undefined;
    self.postMessage({ text: code?.isValid ? code.text : null });
  } catch {
    self.postMessage({ unavailable: true });
  }
};
