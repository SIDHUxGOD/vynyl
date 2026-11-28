#!/usr/bin/env python3
"""
Persistent yt-dlp daemon for Vynyl.

Stays alive and imports yt_dlp ONCE. Reads video IDs from stdin
(one per line), prints a JSON line with the resolved stream URL to
stdout. Keeps the extractor warm so per-request latency is minimal.

Protocol (newline-delimited JSON on stdout):
    {"videoId": "...", "url": "...", "format_note": "..."}   success
    {"videoId": "...", "error": "..."}                        failure

Input (JSON on stdin):
    {"videoId": "...", "quality": "lossless|high|normal"}
"""
import sys
import json
import yt_dlp

# Quality presets: prefer higher bitrate audio
QUALITY_FORMATS = {
    "lossless": "bestaudio[acodec!=none][abr>=192]/bestaudio[acodec!=none]/bestaudio/best",
    "high":     "bestaudio[acodec!=none]/bestaudio/best",
    "normal":   "bestaudio[ext=m4a]/bestaudio[ext=webm]/bestaudio/best",
}

def make_ydl(quality: str = "high") -> yt_dlp.YoutubeDL:
    fmt = QUALITY_FORMATS.get(quality, QUALITY_FORMATS["high"])
    opts = {
        "format": fmt,
        "extractor_args": {"youtube": {"player_client": ["tv_embedded"]}},
        "noplaylist": True,
        "quiet": True,
        "no_warnings": True,
        "socket_timeout": 15,
        "retries": 2,
    }
    return yt_dlp.YoutubeDL(opts)


def resolve(ydl: yt_dlp.YoutubeDL, video_id: str, quality: str = "high") -> dict:
    url = f"https://www.youtube.com/watch?v={video_id}"
    info = ydl.extract_info(url, download=False)
    if not info:
        return {"videoId": video_id, "error": "no info"}

    url = info.get("url") or info.get("webpage_url") or info.get("original_url")
    format_note = info.get("format_note", "")
    abr = info.get("abr", 0)

    if not url:
        formats = info.get("formats") or []
        audio = [f for f in formats if f.get("acodec") and f.get("acodec") != "none"]
        # Sort by audio bitrate descending — highest quality first
        audio = sorted(audio, key=lambda f: (f.get("abr") or 0, f.get("tbr") or 0), reverse=True)
        if audio:
            best = audio[0]
            url = best.get("url")
            format_note = best.get("format_note", "")
            abr = best.get("abr", 0)

    if not url:
        return {"videoId": video_id, "error": "no stream url"}
    return {"videoId": video_id, "url": url, "format_note": format_note, "abr": abr}


def main():
    # Default ydl instance (high quality)
    current_quality = "high"
    ydl = make_ydl(current_quality)

    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        try:
            req = json.loads(line)
            video_id = req.get("videoId")
            quality = req.get("quality", "high")
        except Exception:
            continue
        if not video_id:
            continue

        # Recreate ydl if quality changed
        if quality != current_quality:
            current_quality = quality
            ydl = make_ydl(quality)

        try:
            result = resolve(ydl, video_id, quality)
            print(json.dumps(result), flush=True)
        except Exception as e:
            print(json.dumps({"videoId": video_id, "error": str(e)}), flush=True)


if __name__ == "__main__":
    main()
