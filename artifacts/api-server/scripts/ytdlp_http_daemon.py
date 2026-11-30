#!/usr/bin/env python3
"""
HTTP wrapper for yt-dlp daemon - runs as a Render worker service
Accepts POST /resolve with {videoId, quality} and returns {url}
"""
import json
import sys
import os
import subprocess
import tempfile
from http.server import HTTPServer, BaseHTTPRequestHandler
from urllib.parse import urlparse, parse_qs

# yt-dlp format selection (same as before)
QUALITY_FORMATS = {
    "low": "bestaudio[ext=m4a][abr<=64]/bestaudio[abr<=64]/bestaudio",
    "medium": "bestaudio[ext=m4a][abr<=128]/bestaudio[abr<=128]/bestaudio",
    "high": "bestaudio[ext=m4a]/bestaudio",
    "lossless": "bestaudio[acodec!=none]",
}

class YTDLPHandler(BaseHTTPRequestHandler):
    def do_POST(self):
        if self.path != "/resolve":
            self.send_response(404)
            self.end_headers()
            return

        content_length = int(self.headers.get('Content-Length', 0))
        body = self.rfile.read(content_length).decode('utf-8')
        
        try:
            data = json.loads(body)
            video_id = data.get('videoId')
            quality = data.get('quality', 'high')
        except:
            self.send_response(400)
            self.end_headers()
            self.wfile.write(json.dumps({"error": "Invalid JSON"}).encode())
            return

        if not video_id:
            self.send_response(400)
            self.end_headers()
            self.wfile.write(json.dumps({"error": "videoId required"}).encode())
            return

        try:
            url = self.resolve_stream(video_id, quality)
            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self.end_headers()
            self.wfile.write(json.dumps({"url": url}).encode())
        except Exception as e:
            self.send_response(500)
            self.send_header('Content-Type', 'application/json')
            self.end_headers()
            self.wfile.write(json.dumps({"error": str(e)}).encode())

    def resolve_stream(self, video_id: str, quality: str) -> str:
        format_str = QUALITY_FORMATS.get(quality, QUALITY_FORMATS["high"])
        yt_url = f"https://www.youtube.com/watch?v={video_id}"
        
        # Use android_vr/ios player clients so cloud IPs don't fail player response extraction
        cmd = [
            "yt-dlp",
            "-f", format_str,
            "-g",  # Get URL only
            "--no-check-certificates",
            "--no-warnings",
            "--extractor-args", "youtube:player_client=android_vr,ios,web",
            yt_url
        ]
        
        result = subprocess.run(cmd, capture_output=True, text=True, timeout=20)
        
        if result.returncode != 0:
            raise Exception(f"yt-dlp failed: {result.stderr}")
        
        urls = result.stdout.strip().split('\n')
        if not urls or not urls[0]:
            raise Exception("No stream URL found")
        
        return urls[0]

    def log_message(self, format, *args):
        # Suppress default logging
        pass

def run_server(port=8080):
    host = os.environ.get("HOST", "127.0.0.1")
    server = HTTPServer((host, port), YTDLPHandler)
    print(f"yt-dlp HTTP daemon listening on {host}:{port}", flush=True)
    server.serve_forever()

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 8080))
    run_server(port)