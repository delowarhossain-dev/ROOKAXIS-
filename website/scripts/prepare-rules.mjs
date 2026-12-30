/** Keep the exact installed rules library's license and corresponding source with the website. */
import { copyFile, cp, mkdir, writeFile } from "node:fs/promises";

const vendor=new URL("../node_modules/chessops/",import.meta.url);
const output=new URL("../public/vendor/chessops/",import.meta.url);
await mkdir(output,{recursive:true});
await Promise.all([
  copyFile(new URL("LICENSE.txt",vendor),new URL("LICENSE.txt",output)),
  copyFile(new URL("README.md",vendor),new URL("README.md",output)),
  copyFile(new URL("package.json",vendor),new URL("package.json",output)),
  cp(new URL("src/",vendor),new URL("src/",output),{recursive:true}),
  copyFile(new URL("../node_modules/@badrap/result/LICENSE",import.meta.url),new URL("badrap-result-LICENSE.txt",output)),
  writeFile(new URL("NOTICE.txt",output),"chessops 0.15.0\nCopyright (C) Niklas Fiekas and contributors\nLicensed under GNU GPL version 3 or later.\nExact installed TypeScript source: ./src/\nUpstream: https://github.com/niklasf/chessops/tree/v0.15.0\n\nUsed by Rookaxis variant rules. No upstream modifications.\nThe dependency @badrap/result is MIT licensed; see badrap-result-LICENSE.txt.\n\nThe GPL applies to distribution of combined derivative works as described in LICENSE.txt, including the requirement to provide the complete corresponding source. Library source alone does not replace the corresponding application source obligation.\n")
]);
