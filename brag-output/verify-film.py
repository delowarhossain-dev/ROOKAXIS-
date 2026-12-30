"""Fail closed on skipped browser checks or malformed video delivery."""
import json
from pathlib import Path
import subprocess
import sys


def verify_check(report):
    assert report.get("ok") is True, "Hyperframes check failed"
    assert report.get("browserSkipped") is False, "Browser audits did not run"
    contrast = report.get("contrast", {})
    assert contrast.get("enabled") is True, "Contrast audit was disabled"
    checked = contrast.get("checked", 0)
    assert isinstance(checked, int) and not isinstance(checked, bool) and checked > 0, "No text was checked for contrast"
    print("Browser, layout, runtime and nonzero contrast checks passed.")


def verify_video(path):
    assert Path(path).stat().st_size > 100_000, "Video missing or unexpectedly empty"
    result = subprocess.run(["ffprobe", "-v", "error", "-count_frames", "-show_streams", "-show_format", "-of", "json", path], capture_output=True, text=True, check=True)
    report = json.loads(result.stdout)
    streams = [s for s in report["streams"] if s["codec_type"] == "video"]
    assert len(streams) == 1
    video = streams[0]
    assert (video["width"], video["height"]) == (1920, 1080)
    assert video["r_frame_rate"] == "30/1"
    assert int(video["nb_read_frames"]) == 600
    assert abs(float(report["format"]["duration"]) - 20) <= 1/30
    assert all(s["codec_type"] != "audio" for s in report["streams"]), "Film is intentionally silent"
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    if sys.argv[1] == "check":
        verify_check(json.loads(Path(sys.argv[2]).read_text()))
    elif sys.argv[1] == "video":
        verify_video(sys.argv[2])
    else:
        raise SystemExit("Expected check or video")
