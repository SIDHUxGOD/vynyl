#!/usr/bin/env python3
"""
YT Music radio / watch playlist - get truly similar songs for a given videoId.
Uses get_watch_playlist() which is YTM's own recommendation engine.
Usage: python3 ytmusic_radio.py <videoId> [exclude_ids] [limit]
Returns JSON array of tracks.
"""
import sys
import json
import re
import ytmusicapi


def upgrade_thumb(url: str) -> str:
    if not url:
        return url
    return re.sub(r'=w\d+-h\d+[^"\'&]*', '=w500-h500-l90-rj', url)


def parse_duration(val) -> int:
    """Convert seconds (int/float) or MM:SS or HH:MM:SS string to milliseconds."""
    if not val:
        return 0
    if isinstance(val, (int, float)):
        return int(val) * 1000
    if isinstance(val, str) and ":" in val:
        parts = val.split(":")
        try:
            if len(parts) == 2:
                return (int(parts[0]) * 60 + int(parts[1])) * 1000
            if len(parts) == 3:
                return (int(parts[0]) * 3600 + int(parts[1]) * 60 + int(parts[2])) * 1000
        except Exception:
            pass
    try:
        return int(float(str(val))) * 1000
    except Exception:
        return 0


def track_from_watch(r: dict) -> dict | None:
    """Parse a track from get_watch_playlist() response."""
    video_id = r.get("videoId")
    if not video_id:
        return None

    artists = r.get("artists") or []
    artist_name = artists[0].get("name", "Unknown") if artists else "Unknown"

    # Thumbnails key differs between watch and search results
    thumbs = r.get("thumbnail") or r.get("thumbnails") or []
    raw_art = thumbs[-1]["url"] if thumbs else None

    album = r.get("album") or {}
    album_title = album.get("name") if isinstance(album, dict) else None

    dur_ms = parse_duration(r.get("length") or r.get("duration_seconds") or 0)

    return {
        "videoId": video_id,
        "title": r.get("title", "Unknown"),
        "artistName": artist_name,
        "albumTitle": album_title,
        "artworkUrl": upgrade_thumb(raw_art) if raw_art else None,
        "durationMs": dur_ms,
        "year": r.get("year"),
    }


def get_radio(video_id: str, exclude: set[str], limit: int = 25) -> list[dict]:
    yt = ytmusicapi.YTMusic()
    tracks: list[dict] = []

    try:
        result = yt.get_watch_playlist(videoId=video_id, limit=limit + 10)
        items = result.get("tracks", [])
        # First item is the song itself — skip it
        for r in items[1:]:
            t = track_from_watch(r)
            if t and t["videoId"] not in exclude and t["videoId"] != video_id:
                exclude.add(t["videoId"])
                tracks.append(t)
                if len(tracks) >= limit:
                    break
    except Exception:
        pass  # Caller will fall back to discover

    return tracks


if __name__ == "__main__":
    video_id = sys.argv[1] if len(sys.argv) > 1 else ""
    exclude_raw = sys.argv[2] if len(sys.argv) > 2 else ""
    limit = int(sys.argv[3]) if len(sys.argv) > 3 else 25

    exclude = {v.strip() for v in exclude_raw.split(",") if v.strip()}

    if not video_id:
        print(json.dumps([]))
        sys.exit(0)

    try:
        result = get_radio(video_id, exclude, limit)
        print(json.dumps(result))
    except Exception as e:
        print(json.dumps({"error": str(e)}), file=sys.stderr)
        sys.exit(1)
