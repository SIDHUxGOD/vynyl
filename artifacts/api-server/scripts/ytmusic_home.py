#!/usr/bin/env python3
"""
YT Music personalised home feed script.
Usage: python3 ytmusic_home.py "<genres>" <limit> "<artists>" "<languages>"
Returns JSON with { featured, trending, newReleases, genreMixes }

KEY LOGIC:
- Queries use dynamic current month/year — never stale
- newReleases strictly filtered: only songs with year >= current_year - 1
- trending uses live YTMusic charts first, search fallback second
- artist sections fill genreMixes with user's favourite artists
"""
import sys
import json
import re
import random
from datetime import datetime
import ytmusicapi

NOW = datetime.now()
YEAR = NOW.year
MONTH = NOW.strftime("%B")          # e.g. "July"
PREV_YEAR = YEAR - 1               # accept songs from last year too

# Language → trending search queries (use dynamic dates)
def trending_queries(lang: str, mood: str = "") -> list[str]:
    if mood:
        return [
            f"{mood} {lang} songs {YEAR}",
            f"top {mood} {lang} {YEAR}",
            f"best {lang} {mood} playlist {YEAR}",
            f"{lang} {mood} hits",
        ]

    tpl: dict[str, list[str]] = {
        "Punjabi": [
            f"Punjabi hits {MONTH} {YEAR}",
            f"top Punjabi songs {YEAR}",
            f"viral Punjabi songs {YEAR}",
            f"Punjabi chart toppers {YEAR}",
            f"best Punjabi music {YEAR}",
        ],
        "Hindi": [
            f"Bollywood hits {MONTH} {YEAR}",
            f"top Hindi songs {YEAR}",
            f"viral Bollywood {YEAR}",
            f"Hindi chart toppers {YEAR}",
            f"Bollywood trending {YEAR}",
        ],
        "English": [
            f"pop hits {MONTH} {YEAR}",
            f"top English songs {YEAR}",
            f"trending pop {YEAR}",
            f"viral English songs {YEAR}",
        ],
        "Spanish": [
            f"Latin hits {MONTH} {YEAR}",
            f"reggaeton {YEAR} hits",
            f"top Spanish songs {YEAR}",
        ],
        "Korean": [
            f"K-Pop {MONTH} {YEAR}",
            f"trending K-Pop {YEAR}",
            f"top K-Pop songs {YEAR}",
        ],
        "Arabic":     [f"Arabic pop {YEAR}", f"top Arabic songs {YEAR}"],
        "French":     [f"French pop {YEAR}", f"top French songs {YEAR}", f"chanson {YEAR}"],
        "Portuguese": [f"Brazilian hits {YEAR}", f"Sertanejo {YEAR}", f"top Portuguese songs {YEAR}"],
        "Japanese":   [f"J-Pop {YEAR} hits", f"top J-Pop songs {YEAR}"],
        "Turkish":    [f"Turkish pop {YEAR}", f"top Turkish songs {YEAR}"],
    }
    return tpl.get(lang, [f"{lang} popular songs {YEAR}"])


# Language → new release queries (current month + year)
def new_release_queries(lang: str, mood: str = "") -> list[str]:
    if mood:
        return [
            f"new {mood} {lang} songs {MONTH} {YEAR}",
            f"latest {mood} {lang} releases {YEAR}",
            f"fresh {lang} {mood} music {YEAR}",
        ]

    tpl: dict[str, list[str]] = {
        "Punjabi": [
            f"new Punjabi songs {MONTH} {YEAR}",
            f"latest Punjabi releases {YEAR}",
            f"fresh Punjabi music {YEAR}",
            f"new Punjabi {YEAR}",
            f"Punjabi new arrival {YEAR}",
        ],
        "Hindi": [
            f"new Bollywood {MONTH} {YEAR}",
            f"latest Hindi songs {YEAR}",
            f"fresh Bollywood {YEAR}",
            f"new Hindi releases {YEAR}",
        ],
        "English": [
            f"new pop songs {MONTH} {YEAR}",
            f"latest English releases {YEAR}",
            f"new music {MONTH} {YEAR}",
        ],
        "Spanish":    [f"new Latin songs {MONTH} {YEAR}", f"latest reggaeton {YEAR}"],
        "Korean":     [f"new K-Pop {MONTH} {YEAR}", f"latest K-Pop {YEAR}", f"fresh K-Pop {YEAR}"],
        "Arabic":     [f"new Arabic songs {YEAR}", f"latest Arabic music {YEAR}"],
        "French":     [f"new French songs {YEAR}", f"latest French music {YEAR}"],
        "Portuguese": [f"new Brazilian songs {YEAR}", f"latest Sertanejo {YEAR}"],
        "Japanese":   [f"new J-Pop {YEAR}", f"latest J-Pop songs {YEAR}"],
        "Turkish":    [f"new Turkish songs {YEAR}", f"latest Turkish music {YEAR}"],
    }
    return tpl.get(lang, [f"new {lang} songs {MONTH} {YEAR}", f"latest {lang} music {YEAR}"])


# Language → YTMusic charts country code
LANGUAGE_CHART_COUNTRY: dict[str, str] = {
    "Hindi": "IN", "English": "US",
    "Korean": "KR", "Spanish": "MX", "Portuguese": "BR",
    "Japanese": "JP", "French": "FR", "Arabic": "EG", "Turkish": "TR",
}


def upgrade_thumb(url: str) -> str:
    if not url:
        return url
    return re.sub(r'=w\d+-h\d+[^"\'&]*', '=w500-h500-l90-rj', url)


def parse_length_str(s) -> int:
    if not s: return 0
    try:
        return sum(int(p) * (60 ** i) for i, p in enumerate(reversed(str(s).split(':'))))
    except:
        return 0

def track_from_result(r: dict) -> dict | None:
    video_id = r.get("videoId")
    if not video_id:
        return None
    artists = r.get("artists") or []
    artist_name = artists[0]["name"] if artists else r.get("artistName", "Unknown")
    album = r.get("album") or {}
    thumbnails = r.get("thumbnails") or r.get("thumbnail") or []
    raw_art = thumbnails[-1]["url"] if thumbnails else None
    dur = r.get("duration_seconds") or parse_length_str(r.get("length"))
    return {
        "videoId": video_id,
        "title": r.get("title", "Unknown"),
        "artistName": artist_name,
        "albumTitle": album.get("name"),
        "artworkUrl": upgrade_thumb(raw_art) if raw_art else None,
        "durationMs": int(dur) * 1000,
        "year": r.get("year"),
    }


def is_recent(track: dict) -> bool:
    """True if the track is from current or previous year, or year is unknown."""
    y = track.get("year")
    if y is None:
        return True   # no date info → don't exclude, might be new
    try:
        return int(y) >= PREV_YEAR
    except (ValueError, TypeError):
        return True


def search_section(yt, query: str, limit: int = 12, seen: set | None = None) -> list[dict]:
    seen = seen or set()
    try:
        results = yt.search(query, filter="songs", limit=limit + 10)
    except Exception:
        return []
    tracks = []
    for r in results:
        t = track_from_result(r)
        if t and t["videoId"] not in seen:
            seen.add(t["videoId"])
            tracks.append(t)
    return tracks[:limit]


def get_new_releases_from_playlists(yt, lang: str, mood: str, limit: int, seen: set) -> list[dict]:
    """Search for strictly New Release songs in the user's selected language using curated playlists."""
    seen = seen or set()
    tracks = []
    artist_count: dict[str, int] = {}
    MAX_PER_ARTIST = 2

    mood_str = f" {mood}" if mood else ""

    # Phase 1: fetch from curated playlists
    pl_queries = [
        f"New {lang}{mood_str} Songs {YEAR}",
        f"Latest {lang} Hits {YEAR}",
        f"Fresh {lang}{mood_str} {MONTH} {YEAR}",
    ]

    for query in pl_queries:
        if len(tracks) >= limit:
            break
        try:
            pls = yt.search(query, filter="playlists", limit=3)
            for p in pls:
                if len(tracks) >= limit:
                    break
                pid = p.get("browseId")
                if not pid: continue
                details = yt.get_playlist(pid)
                for r in details.get("tracks", []):
                    t = track_from_result(r)
                    if not t or t["videoId"] in seen:
                        continue
                    if not is_recent(t):
                        continue
                    artist = t["artistName"]
                    if artist_count.get(artist, 0) >= MAX_PER_ARTIST:
                        continue
                    seen.add(t["videoId"])
                    artist_count[artist] = artist_count.get(artist, 0) + 1
                    tracks.append(t)
                    if len(tracks) >= limit:
                        break
        except Exception:
            pass

    # Phase 2: fallback to song search if playlists didn't yield enough
    if len(tracks) < limit:
        song_queries = [
            f"{lang}{mood_str} new songs {YEAR}",
            f"{lang}{mood_str} latest {MONTH} {YEAR}",
        ]
        for q in song_queries:
            if len(tracks) >= limit:
                break
            try:
                results = yt.search(q, filter="songs", limit=limit + 10)
                for r in results:
                    t = track_from_result(r)
                    if not t or t["videoId"] in seen:
                        continue
                    if not is_recent(t):
                        continue
                    artist = t["artistName"]
                    if artist_count.get(artist, 0) >= MAX_PER_ARTIST:
                        continue
                    seen.add(t["videoId"])
                    artist_count[artist] = artist_count.get(artist, 0) + 1
                    tracks.append(t)
                    if len(tracks) >= limit:
                        break
            except Exception:
                pass

    return tracks


def get_charts_section(yt, country: str, lang: str, limit: int, seen: set) -> list[dict]:
    """Fetch live trending songs, prioritizing language-specific trending playlists."""
    tracks = []
    seen = seen or set()
    artist_count: dict[str, int] = {}
    MAX_PER_ARTIST = 2
    
    # For specific languages, global charts aren't accurate. Use curated trending playlists.
    if lang and lang.lower() not in ["english", "hindi"]:
        try:
            pls = yt.search(f"Top 50 {lang} Songs {YEAR} Trending", filter="playlists", limit=2)
            if not pls:
                pls = yt.search(f"Trending {lang} Songs {YEAR}", filter="playlists", limit=2)
                
            for p in pls:
                if len(tracks) >= limit: break
                pid = p.get("browseId")
                if not pid: continue
                details = yt.get_playlist(pid)
                for r in details.get("tracks", []):
                    t = track_from_result(r)
                    if not t or t["videoId"] in seen:
                        continue
                    artist = t["artistName"]
                    if artist_count.get(artist, 0) >= MAX_PER_ARTIST:
                        continue
                    seen.add(t["videoId"])
                    artist_count[artist] = artist_count.get(artist, 0) + 1
                    tracks.append(t)
                    if len(tracks) >= limit:
                        break
        except Exception:
            pass
            
        if len(tracks) >= limit // 2:
            return tracks
            
    # Fallback to official charts if not enough tracks found or language is global
    try:
        charts = yt.get_charts(country=country)
        chart_pls = charts.get("daily", []) or charts.get("weekly", [])
        if not chart_pls:
            return tracks
            
        pid = chart_pls[0].get("playlistId")
        if not pid:
            return tracks
            
        wpl = yt.get_watch_playlist(playlistId=pid)
        for r in wpl.get("tracks", []):
            t = track_from_result(r)
            if not t or t["videoId"] in seen:
                continue
            artist = t["artistName"]
            if artist_count.get(artist, 0) >= MAX_PER_ARTIST:
                continue
            seen.add(t["videoId"])
            artist_count[artist] = artist_count.get(artist, 0) + 1
            tracks.append(t)
            if len(tracks) >= limit:
                break
    except Exception:
        pass
        
    return tracks





def get_home_feed(genres: list[str], artists: list[str], languages: list[str], limit: int = 20, mood: str = "") -> dict:
    yt = ytmusicapi.YTMusic()

    trending: list[dict] = []
    featured: dict | None = None
    new_releases: list[dict] = []
    genre_mixes: dict[str, list] = {}
    seen_ids: set[str] = set()

    # ── 1) TRENDING — live charts first, search fallback ───────────────────
    if languages:
        primary_lang = languages[0]
        chart_country = LANGUAGE_CHART_COUNTRY.get(primary_lang)

        if chart_country and not mood:
            chart_tracks = get_charts_section(yt, chart_country, primary_lang, limit, seen_ids)
            trending.extend(chart_tracks)

        # Supplement with search if charts didn't give enough
        if len(trending) < limit:
            queries = trending_queries(primary_lang, mood)
            for q in random.sample(queries, min(2, len(queries))):
                if len(trending) >= limit:
                    break
                for t in search_section(yt, q, limit - len(trending), seen_ids):
                    trending.append(t)

        # Blend a few tracks from secondary languages
        for lang in languages[1:3]:
            c2 = LANGUAGE_CHART_COUNTRY.get(lang)
            if c2 and c2 != chart_country:
                for t in get_charts_section(yt, c2, lang, 6, seen_ids):
                    if len(trending) < limit + 6:
                        trending.append(t)

    if not trending:
        trending = get_charts_section(yt, "US", "English", limit, seen_ids)

    if not trending:
        trending = search_section(yt, f"top hits {YEAR}", limit, seen_ids)

    # ── 2) NEW RELEASES — Guaranteed by Playlists ───────────
    new_seen: set[str] = set(seen_ids)

    if languages:
        primary_lang = languages[0]
        
        # Use our strictly curated playlist-based new releases search
        # It's much more accurate than relying on generic song search
        pls_new = get_new_releases_from_playlists(yt, primary_lang, mood, limit, new_seen)
        new_releases.extend(pls_new)
    else:
        # No language — strict playlist fetching
        playlist_tracks = get_new_releases_from_playlists(yt, "Global", mood, 15, new_seen)
        new_releases.extend(playlist_tracks)

    # Truncate
    new_releases = new_releases[:15]

    # ── 3) ARTIST SECTIONS ─────────────────────────────────────────────────
    for artist in artists[:8]:
        artist_seen: set[str] = set(seen_ids)
        queries = [f"{artist} songs {YEAR}", f"best {artist}", f"{artist} new songs"]
        tracks: list[dict] = []
        for q in queries[:2]:
            for t in search_section(yt, q, 10, artist_seen):
                if t not in tracks:
                    tracks.append(t)
        if tracks:
            genre_mixes[artist] = tracks[:12]

    # ── 4) FEATURED TRACK ──────────────────────────────────────────────────
    for artist in artists[:1]:
        if genre_mixes.get(artist):
            featured = genre_mixes[artist][0]
            break

    if not featured and trending:
        featured = trending[0]

    return {
        "featured": featured,
        "trending": trending[:limit],
        "newReleases": new_releases[:12],
        "genreMixes": genre_mixes,
    }


if __name__ == "__main__":
    genres_raw   = sys.argv[1] if len(sys.argv) > 1 else ""
    limit        = int(sys.argv[2]) if len(sys.argv) > 2 else 20
    artists_raw  = sys.argv[3] if len(sys.argv) > 3 else ""
    languages_raw= sys.argv[4] if len(sys.argv) > 4 else ""

    mood         = sys.argv[5] if len(sys.argv) > 5 else ""

    genres    = [g.strip() for g in genres_raw.split(",")    if g.strip()]
    artists   = [a.strip() for a in artists_raw.split(",")   if a.strip()]
    languages = [l.strip() for l in languages_raw.split(",") if l.strip()]

    try:
        result = get_home_feed(genres, artists, languages, limit, mood)
        print(json.dumps(result))
    except Exception as e:
        print(json.dumps({"error": str(e)}), file=sys.stderr)
        sys.exit(1)
