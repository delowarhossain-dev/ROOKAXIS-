/** Website-only assets. Use the pinned npm distribution, never the extension's engine. */
import { copyFile, mkdir } from "node:fs/promises";

const output = new URL("../public/engine/", import.meta.url);
const vendor = new URL("../node_modules/stockfish/", import.meta.url);
await mkdir(output, { recursive: true });
await Promise.all(["bin/stockfish-19-lite-single.js", "bin/stockfish-19-lite-single.wasm", "Copying.txt"]
  .map(file => copyFile(new URL(file, vendor), new URL(file.split("/").pop(), output))));
