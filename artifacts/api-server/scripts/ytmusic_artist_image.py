#!/usr/bin/env python3
"""
Fetch artist image from YouTube Music.
Usage: python3 ytmusic_artist_image.py "<artist_name>"
Returns JSON with { name, imageUrl } or { error }.
"""
import sys
import json
import ytmusicapi

def get_artist_image(name: str) -> dict | None:
    yt = ytmusicapi.YTMusic()
    results = yt.search(name, filter="artists", limit=1)
    if not results:
        return None
    artist = results[0]
    thumbnails = artist.get("thumbnails") or []
    image_url = thumbnails[-1]["url"] if thumbnails else None
    if not image_url:
        return None
    import re
    image_url = re.sub(r'=w\d+-h\d+[^"\'&]*', '=w500-h500-l90-rj', image_url)
    return {
        "name": artist.get("artist", name),
        "imageUrl": image_url,
    }

if __name__ == "__main__":
    name = sys.argv[1] if len(sys.argv) > 1 else ""
    if not name:
        print(json.dumps({"error": "No artist name provided"}))
        sys.exit(1)
    try:
        result = get_artist_image(name)
        if result:
            print(json.dumps(result))
        else:
            print(json.dumps({"error": "Not found"}))
            sys.exit(1)
    except Exception as e:
        print(json.dumps({"error": str(e)}), file=sys.stderr)
        sys.exit(1)
