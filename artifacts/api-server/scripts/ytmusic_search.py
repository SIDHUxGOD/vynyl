#!/usr/bin/env python3
"""
YT Music search script.
Usage: python3 ytmusic_search.py "<query>" [limit]
Returns JSON object with { songs: [...], artists: [...], albums: [...] }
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

def search(query: str, limit: int = 20):
    yt = ytmusicapi.YTMusic()

    # Search songs
    song_results = yt.search(query, filter="songs", limit=limit)
    songs = []
    for r in song_results:
        video_id = r.get("videoId")
        if not video_id:
            continue
        artists = r.get("artists") or []
        artist_name = artists[0]["name"] if artists else "Unknown"
        artist_browse_id = artists[0].get("id") if artists else None
        album = r.get("album") or {}
        thumbnails = r.get("thumbnails") or []
        raw_artwork = thumbnails[-1]["url"] if thumbnails else None
        artwork = upgrade_thumbnail(raw_artwork) if raw_artwork else None
        duration_secs = r.get("duration_seconds") or 0
        songs.append({
            "videoId": video_id,
            "title": r.get("title", "Unknown"),
            "artistName": artist_name,
            "artistBrowseId": artist_browse_id,
            "albumTitle": album.get("name"),
            "artworkUrl": artwork,
            "durationMs": int(duration_secs) * 1000,
            "year": r.get("year"),
        })

    # Search artists
    artist_results = yt.search(query, filter="artists", limit=5)
    artists = []
    for r in artist_results:
        browse_id = r.get("browseId")
        if not browse_id:
            continue
        thumbnails = r.get("thumbnails") or []
        raw_artwork = thumbnails[-1]["url"] if thumbnails else None
        artwork = upgrade_thumbnail(raw_artwork) if raw_artwork else None
        artists.append({
            "browseId": browse_id,
            "name": r.get("artist", "Unknown"),
            "artworkUrl": artwork,
            "subscribers": r.get("subscribers", ""),
        })

    # Search albums
    album_results = yt.search(query, filter="albums", limit=10)
    albums = []
    for r in album_results:
        browse_id = r.get("browseId")
        if not browse_id:
            continue
        thumbnails = r.get("thumbnails") or []
        raw_artwork = thumbnails[-1]["url"] if thumbnails else None
        artwork = upgrade_thumbnail(raw_artwork) if raw_artwork else None
        artists_list = r.get("artists") or []
        artist_name = artists_list[0]["name"] if artists_list else "Unknown"
        albums.append({
            "browseId": browse_id,
            "title": r.get("title", "Unknown"),
            "artistName": artist_name,
            "artworkUrl": artwork,
            "year": r.get("year"),
            "type": r.get("type", "Album"),
        })

    return { "songs": songs, "artists": artists, "albums": albums }

if __name__ == "__main__":
    if len(sys.argv) < 2:
        print(json.dumps({ "songs": [], "artists": [], "albums": [] }))
        sys.exit(0)
    query = sys.argv[1]
    limit = int(sys.argv[2]) if len(sys.argv) > 2 else 20
    try:
        results = search(query, limit)
        print(json.dumps(results))
    except Exception as e:
        print(json.dumps({"error": str(e)}), file=sys.stderr)
        sys.exit(1)
