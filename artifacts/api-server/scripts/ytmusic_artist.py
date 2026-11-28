#!/usr/bin/env python3
"""
YT Music artist info script.
Usage: python3 ytmusic_artist.py "<browseId>"
Returns JSON with artist info, all songs, albums, singles, EPs, related artists.
"""
import sys
import json
import re
import ytmusicapi
from concurrent.futures import ThreadPoolExecutor, as_completed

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

def get_video_duration(yt, video_id: str) -> int:
    try:
        s = yt.get_song(video_id)
        ls = s.get("videoDetails", {}).get("lengthSeconds")
        if ls:
            return int(ls) * 1000
    except Exception:
        pass
    return 0

def get_artist(browse_id: str):
    yt = ytmusicapi.YTMusic()
    artist = yt.get_artist(browse_id)

    thumbnails = artist.get("thumbnails", [])
    artwork = upgrade_thumbnail(thumbnails[-1]["url"]) if thumbnails else None

    artist_name = artist.get("name", "Unknown")

    # Top songs from artist page
    raw_songs = artist.get("songs", {}).get("results", [])
    songs = []
    seen_ids = set()
    for r in raw_songs:
        video_id = r.get("videoId")
        if not video_id:
            continue
        seen_ids.add(video_id)
        artists = r.get("artists") or []
        a_name = artists[0]["name"] if artists else artist_name
        album = r.get("album") or {}
        thumbs = r.get("thumbnails") or []
        raw_art = thumbs[-1]["url"] if thumbs else None
        art = upgrade_thumbnail(raw_art) if raw_art else None
        songs.append({
            "videoId": video_id,
            "title": r.get("title", "Unknown"),
            "artistName": a_name,
            "albumTitle": album.get("name"),
            "albumId": album.get("id"),
            "artworkUrl": art,
            "durationMs": 0,
            "year": r.get("year"),
        })

    # Fetch durations via watch playlist
    duration_map = {}
    try:
        wp = yt.get_watch_playlist(browse_id)
        for t in wp.get("tracks", []):
            vid = t.get("videoId")
            length_str = t.get("length", "")
            if vid and length_str:
                duration_map[vid] = parse_duration_ms(length_str)
    except Exception:
        pass

    # Fill durations from watch playlist
    for s in songs:
        s["durationMs"] = duration_map.get(s["videoId"], 0)

    # Fetch remaining durations individually in parallel
    missing = [s["videoId"] for s in songs if s["durationMs"] == 0]
    if missing:
        def fetch_dur(vid):
            return vid, get_video_duration(yt, vid)
        with ThreadPoolExecutor(max_workers=8) as ex:
            futures = {ex.submit(fetch_dur, vid): vid for vid in missing}
            for f in as_completed(futures):
                vid, dur = f.result()
                if dur > 0:
                    duration_map[vid] = dur
    for s in songs:
        if s["durationMs"] == 0:
            s["durationMs"] = duration_map.get(s["videoId"], 0)

    # Fetch more songs via search (all songs by this artist)
    try:
        search_results = yt.search(artist_name, filter="songs", limit=50)
        for r in search_results:
            vid = r.get("videoId")
            if not vid or vid in seen_ids:
                continue
            # Only include songs by this artist
            r_artists = r.get("artists") or []
            r_artist_names = [a.get("name", "") for a in r_artists]
            if not any(artist_name.lower() in n.lower() for n in r_artist_names):
                continue
            seen_ids.add(vid)
            a_name = r_artists[0]["name"] if r_artists else artist_name
            album_info = r.get("album") or {}
            thumbs = r.get("thumbnails") or []
            raw_art = thumbs[-1]["url"] if thumbs else None
            art = upgrade_thumbnail(raw_art) if raw_art else None
            dur = r.get("duration_seconds")
            if dur is None:
                dur = parse_duration_ms(r.get("duration", ""))
            else:
                dur = int(dur) * 1000
            songs.append({
                "videoId": vid,
                "title": r.get("title", "Unknown"),
                "artistName": a_name,
                "albumTitle": album_info.get("name"),
                "albumId": album_info.get("id"),
                "artworkUrl": art,
                "durationMs": dur,
                "year": r.get("year"),
            })
    except Exception:
        pass

    # Albums
    raw_albums = artist.get("albums", {}).get("results", [])
    albums = []
    for r in raw_albums:
        browse = r.get("browseId")
        if not browse:
            continue
        thumbs = r.get("thumbnails") or []
        raw_art = thumbs[-1]["url"] if thumbs else None
        art = upgrade_thumbnail(raw_art) if raw_art else None
        albums.append({
            "browseId": browse,
            "title": r.get("title", "Unknown"),
            "year": r.get("year"),
            "artworkUrl": art,
        })

    # Singles + EPs (check type in parallel)
    raw_singles = artist.get("singles", {}).get("results", [])
    singles = []
    eps = []

    def check_type(r):
        browse = r.get("browseId")
        if not browse:
            return None
        thumbs = r.get("thumbnails") or []
        raw_art = thumbs[-1]["url"] if thumbs else None
        art = upgrade_thumbnail(raw_art) if raw_art else None
        item = {
            "browseId": browse,
            "title": r.get("title", "Unknown"),
            "year": r.get("year"),
            "artworkUrl": art,
        }
        try:
            detail = yt.get_album(browse)
            item_type = (detail.get("type") or "Single").lower()
            item["trackCount"] = detail.get("trackCount", 0)
        except Exception:
            item_type = "single"
            item["trackCount"] = 0
        return (item_type, item)

    with ThreadPoolExecutor(max_workers=6) as ex:
        futures = [ex.submit(check_type, r) for r in raw_singles]
        for f in as_completed(futures):
            result = f.result()
            if result is None:
                continue
            item_type, item = result
            if item_type == "ep":
                eps.append(item)
            else:
                singles.append(item)

    # Related / similar artists
    raw_related = artist.get("related", {}).get("results", [])
    related = []
    for r in raw_related:
        browse = r.get("browseId")
        if not browse:
            continue
        thumbs = r.get("thumbnails") or []
        raw_art = thumbs[-1]["url"] if thumbs else None
        art = upgrade_thumbnail(raw_art) if raw_art else None
        related.append({
            "browseId": browse,
            "name": r.get("title", "Unknown"),
            "subscribers": r.get("subscribers", ""),
            "artworkUrl": art,
        })

    return {
        "name": artist_name,
        "description": artist.get("description", "") or "",
        "artworkUrl": artwork,
        "subscribers": artist.get("subscribers", ""),
        "monthlyListeners": artist.get("monthlyListeners", ""),
        "songs": songs,
        "albums": albums,
        "singles": singles,
        "eps": eps,
        "relatedArtists": related,
    }

if __name__ == "__main__":
    if len(sys.argv) < 2:
        print(json.dumps({}))
        sys.exit(0)
    browse_id = sys.argv[1]
    try:
        result = get_artist(browse_id)
        print(json.dumps(result))
    except Exception as e:
        print(json.dumps({"error": str(e)}), file=sys.stderr)
        sys.exit(1)
