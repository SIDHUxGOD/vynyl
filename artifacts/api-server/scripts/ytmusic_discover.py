#!/usr/bin/env python3
"""
YT Music personalised discover/infinite-scroll script.
Usage: python3 ytmusic_discover.py <seed_artist> <languages> <exclude_ids> <limit>

Returns JSON array of tracks personalised to the seed artist and language.
Mixes: more by seed artist, similar-vibe artists, new tracks in same language.
"""
import sys
import json
import re
import random
import ytmusicapi
import concurrent.futures

# Artist → similar artists (for Punjabi/Hindi music ecosystem)
SIMILAR_ARTISTS: dict[str, list[str]] = {
    "Sidhu Moosewala": ["Shubh", "Karan Aujla", "AP Dhillon", "Tarsem Jassar", "Diljit Dosanjh"],
    "Karan Aujla": ["Sidhu Moosewala", "AP Dhillon", "Shubh", "Diljit Dosanjh", "Harnoor"],
    "Diljit Dosanjh": ["Karan Aujla", "Babbal Rai", "Gippy Grewal", "Amrinder Gill", "Sharry Maan"],
    "AP Dhillon": ["Gurinder Gill", "Shubh", "The PropheC", "Karan Aujla", "Arjan Dhillon"],
    "Shubh": ["AP Dhillon", "Sidhu Moosewala", "Karan Aujla", "The PropheC", "Arjan Dhillon"],
    "Arjan Dhillon": ["AP Dhillon", "Karan Aujla", "Harnoor", "Tarsem Jassar"],
    "Harnoor": ["Arjan Dhillon", "Karan Aujla", "Tarsem Jassar", "Wazir Patar"],
    "Wazir Patar": ["Harnoor", "Arjan Dhillon", "Tarsem Jassar", "Amrinder Gill"],
    "Tarsem Jassar": ["Wazir Patar", "Diljit Dosanjh", "Amrinder Gill", "Gurshabad"],
    "Amrinder Gill": ["Tarsem Jassar", "Diljit Dosanjh", "Harbhajan Mann", "Surjit Bindrakhia"],
    "The PropheC": ["AP Dhillon", "Shubh", "Arjan Dhillon"],
    "Badshah": ["Yo Yo Honey Singh", "Guru Randhawa", "Diljit Dosanjh", "Raftaar"],
    "Arijit Singh": ["Jubin Nautiyal", "Armaan Malik", "KK", "Mohit Chauhan"],
    "Jubin Nautiyal": ["Arijit Singh", "Armaan Malik", "Mohit Chauhan"],
    "Guru Randhawa": ["Badshah", "Tony Kakkar", "Neha Kakkar", "Yo Yo Honey Singh"],
    "Yo Yo Honey Singh": ["Badshah", "Guru Randhawa", "Raftaar", "Ikka"],
}

# Language → search queries for discovering fresh tracks
LANGUAGE_DISCOVER: dict[str, list[str]] = {
    "Punjabi": [
        "latest Punjabi hits 2025",
        "new Punjabi songs June 2025",
        "Punjabi trending 2025",
        "best Punjabi songs 2025",
        "viral Punjabi songs 2025",
    ],
    "Hindi": [
        "latest Bollywood hits 2025",
        "new Hindi songs June 2025",
        "Bollywood trending 2025",
        "best Hindi songs 2025",
    ],
    "English": ["pop hits 2025", "new English songs 2025", "trending pop 2025"],
    "Korean": ["K-Pop hits 2025", "new K-Pop 2025", "trending K-Pop 2025"],
    "Spanish": ["Latin hits 2025", "reggaeton 2025", "new Latin songs 2025"],
}


def upgrade_thumb(url: str) -> str:
    if not url:
        return url
    return re.sub(r'=w\d+-h\d+[^"\'&]*', '=w500-h500-l90-rj', url)


def track_from_result(r: dict) -> dict | None:
    video_id = r.get("videoId")
    if not video_id:
        return None
    artists = r.get("artists") or []
    artist_name = artists[0]["name"] if artists else "Unknown"
    album = r.get("album") or {}
    thumbnails = r.get("thumbnails") or []
    raw_art = thumbnails[-1]["url"] if thumbnails else None
    dur = r.get("duration_seconds") or 0
    return {
        "videoId": video_id,
        "title": r.get("title", "Unknown"),
        "artistName": artist_name,
        "albumTitle": album.get("name"),
        "artworkUrl": upgrade_thumb(raw_art) if raw_art else None,
        "durationMs": int(dur) * 1000,
        "year": r.get("year"),
    }


def search_section(yt, query: str, limit: int = 12, exclude: set[str] | None = None) -> list[dict]:
    exclude = exclude or set()
    results = yt.search(query, filter="songs", limit=limit + 6)
    tracks = []
    seen = set()
    for r in results:
        t = track_from_result(r)
        if t and t["videoId"] not in seen and t["videoId"] not in exclude:
            seen.add(t["videoId"])
            tracks.append(t)
    return tracks[:limit]


def discover(seed_artist: str, languages: list[str], exclude: set[str], limit: int = 20) -> list[dict]:
    yt = ytmusicapi.YTMusic()
    all_tracks: list[dict] = []
    
    # We will collect search tasks to run concurrently
    tasks = []

    # 1) More by the seed artist (different queries for variety)
    if seed_artist:
        queries = [
            f"{seed_artist} best songs",
            f"{seed_artist} new 2025",
            f"{seed_artist} hits",
            f"top {seed_artist} songs",
        ]
        for q in queries[:2]:
            tasks.append((q, 8))

    # 2) Similar artists
    similar = SIMILAR_ARTISTS.get(seed_artist, [])
    if not similar and seed_artist:
        # Generic fallback
        tasks.append((f"songs like {seed_artist}", 8))
    else:
        random.shuffle(similar)
        for artist in similar[:3]:
            tasks.append((f"{artist} songs", 6))

    # 3) Language-based fresh tracks
    for lang in languages[:2]:
        queries = LANGUAGE_DISCOVER.get(lang, [f"popular {lang} songs 2025"])
        q = random.choice(queries)
        tasks.append((q, 8))

    # 4) General popular tracks if needed
    if languages:
        tasks.append((f"popular {languages[0]} music", 10))
        
    def fetch_task(query, lim):
        try:
            return search_section(yt, query, lim, exclude)
        except Exception:
            return []

    # Run tasks concurrently
    with concurrent.futures.ThreadPoolExecutor(max_workers=5) as executor:
        futures = [executor.submit(fetch_task, t[0], t[1]) for t in tasks]
        for future in concurrent.futures.as_completed(futures):
            res = future.result()
            for t in res:
                if t["videoId"] not in exclude and not any(x["videoId"] == t["videoId"] for x in all_tracks):
                    all_tracks.append(t)
                    exclude.add(t["videoId"])
                if len(all_tracks) >= limit * 1.5:  # Over-fetch slightly to guarantee limit
                    break

    random.shuffle(all_tracks)
    return all_tracks[:limit]


if __name__ == "__main__":
    seed_artist = sys.argv[1] if len(sys.argv) > 1 else ""
    languages_raw = sys.argv[2] if len(sys.argv) > 2 else ""
    exclude_raw = sys.argv[3] if len(sys.argv) > 3 else ""
    limit = int(sys.argv[4]) if len(sys.argv) > 4 else 20

    languages = [l.strip() for l in languages_raw.split(",") if l.strip()]
    exclude = {v.strip() for v in exclude_raw.split(",") if v.strip()}

    try:
        result = discover(seed_artist, languages, exclude, limit)
        print(json.dumps(result))
    except Exception as e:
        print(json.dumps({"error": str(e)}), file=sys.stderr)
        sys.exit(1)
