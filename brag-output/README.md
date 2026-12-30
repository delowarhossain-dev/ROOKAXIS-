# ROOKAXIS website film

The editable, intentionally silent 20-second film is in `composition/`. Its source
adapter uses `website/components/ChessPieceSvg.tsx`; no stock footage, user data,
music, model inference or paid generation is used. Font licenses travel with the
local font files. Read the storyboard and composition brief before changing it.

Use **Render Website Launch Film** in GitHub Actions. The workflow checks the
composition in Chromium, saves snapshots, renders, replaces only frame zero with
the settled poster, and verifies 1920×1080 / 30fps / 600 frames / 20 seconds.
Artifacts contain the MP4, JPEG, share copy, source, check report and review frames.
The source SHA identifies the build. Artifacts expire after 30 days; download the
result for permanent retention. Re-rendering is manual to avoid spending runner
minutes on every platform commit.

To rebuild source after a piece or font change, install the website's locked
dependencies and run `python brag-output/build-composition.py`. To edit or check,
use the installed Hyperframes launcher's exact CLI version `0.10.82` from the
composition directory. The GitHub workflow demonstrates those commands.
