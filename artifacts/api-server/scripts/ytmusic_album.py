#!/usr/bin/env python3
"""
YT Music album/EP/single info script.
Usage: python3 ytmusic_album.py "<browseId>"
Returns JSON with album info and tracks.
"""
import sys
import json
import re
import ytmusicapi

def upgrade_thumbnail(url: str) -> str:
    if not url:
        return url
    url = re.sub(r'=w\d+-h\d+[^"]*$', '=w500-h500-l90-rj', url)
    return url

def parse_duration_ms(length_str: str) -> int:
    if not length_str:
        return 0
    parts = length_str.strip().split(":")
    try:
        if len(parts) == 3:
            return (int(parts[0]) * 3600 + int(parts[1]) * 60 + int(parts[2])) * 1000
        elif len(parts) == 2:
            return (int(parts[0]) * 60 + int(parts[1])) * 1000
        else:
            return int(parts[0]) * 1000
    except (ValueError, IndexError):
        return 0

def get_album(browse_id: str):
    yt = ytmusicapi.YTMusic()
    album = yt.get_album(browse_id)

    thumbnails = album.get("thumbnails", [])
    artwork = upgrade_thumbnail(thumbnails[-1]["url"]) if thumbnails else None

    artists_list = album.get("artists") or []
    artist_name = artists_list[0]["name"] if artists_list else "Unknown"
    artist_id = artists_list[0].get("id") if artists_list else None

    tracks = []
    for t in album.get("tracks", []):
        video_id = t.get("videoId")
        if not video_id:
            continue
        track_artists = t.get("artists") or []
        track_artist = track_artists[0]["name"] if track_artists else artist_name
        dur = t.get("duration_seconds")
        if dur is None:
            dur = parse_duration_ms(t.get("duration", ""))
        else:
            dur = int(dur) * 1000
        thumbs = t.get("thumbnails") or []
        raw_art = thumbs[-1]["url"] if thumbs else None
        art = upgrade_thumbnail(raw_art) if raw_art else artwork
        tracks.append({
            "videoId": video_id,
            "title": t.get("title", "Unknown"),
            "artistName": track_artist,
            "trackNumber": t.get("trackNumber", 0),
            "artworkUrl": art,
            "durationMs": dur,
            "isExplicit": t.get("isExplicit", False),
        })

    return {
        "title": album.get("title", "Unknown"),
        "type": album.get("type", "Album"),
        "description": album.get("description", ""),
        "year": album.get("year"),
        "artworkUrl": artwork,
        "artistName": artist_name,
        "artistBrowseId": artist_id,
        "trackCount": album.get("trackCount", len(tracks)),
        "duration": album.get("duration", ""),
        "durationSeconds": album.get("duration_seconds", 0),
        "tracks": tracks,
    }

if __name__ == "__main__":
    if len(sys.argv) < 2:
        print(json.dumps({}))
        sys.exit(0)
    browse_id = sys.argv[1]
    try:
        result = get_album(browse_id)
        print(json.dumps(result))
    except Exception as e:
        print(json.dumps({"error": str(e)}), file=sys.stderr)
        sys.exit(1)
