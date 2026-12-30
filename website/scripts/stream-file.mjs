import {createReadStream} from "node:fs";

// Serve the same single byte ranges in the local app and the Pages test server.
// A seek or a closed tab must not keep reading an entire movie into memory.
export function streamFile(req, res, target, size, type, status = 200) {
  const headers = {"Content-Type":type, "Content-Length":size, "Accept-Ranges":"bytes"};
  const range = req.headers.range;
  let stream;
  if (range && status === 200) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    const start = match?.[1] ? Number(match[1]) : Math.max(0, size - Number(match?.[2]));
    const end = match?.[2] && match[1] ? Math.min(size - 1, Number(match[2])) : size - 1;
    if (!match || !Number.isSafeInteger(start) || start >= size || start > end) {
      res.writeHead(416, {"Content-Range":"bytes */" + size});
      return res.end();
    }
    headers["Content-Range"] = "bytes " + start + "-" + end + "/" + size;
    headers["Content-Length"] = end - start + 1;
    stream = {start, end};
    status = 206;
  }
  res.writeHead(status, headers);
  if (req.method === "HEAD") return res.end();
  const input = createReadStream(target, stream);
  input.on("error", () => res.destroy());
  res.on("close", () => input.destroy());
  input.pipe(res);
}
