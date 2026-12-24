import { copyFileSync, mkdirSync } from "node:fs";
mkdirSync("public/ocr", { recursive: true });
for (const file of [
  "tesseract.js/dist/worker.min.js",
  "tesseract.js-core/tesseract-core-lstm.wasm.js",
  ...["eng", "ara"].map(
    (l) =>
      "@tesseract.js-data/" + l + "/4.0.0_best_int/" + l + ".traineddata.gz",
  ),
]) {
  copyFileSync("node_modules/" + file, "public/ocr/" + file.split("/").pop());
}
