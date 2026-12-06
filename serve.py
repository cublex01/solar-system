"""Small static server for the solar system.

    python solar-system/serve.py            # http://localhost:8766/
    python solar-system/serve.py 9000       # pick another port

Add --allow-save only when running tools/make-narration.html: it lets that page store the recorded narration clips
in solar-system/audio/ (nothing else can be written).
"""
import http.server
import os
import re
import socketserver
import sys

ROOT = os.path.dirname(os.path.abspath(__file__))
ALLOW_SAVE = "--allow-save" in sys.argv
CLIP = re.compile(r"^/save/([a-z0-9-]{1,40})\.mp3$")


class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def do_POST(self):
        m = CLIP.match(self.path)
        length = int(self.headers.get("Content-Length", 0))
        if not (ALLOW_SAVE and m) or length <= 0 or length > 8 * 1024 * 1024:
            self.send_error(403, "saving is not enabled")
            return
        data = self.rfile.read(length)
        os.makedirs(os.path.join(ROOT, "audio"), exist_ok=True)
        with open(os.path.join(ROOT, "audio", m.group(1) + ".mp3"), "wb") as f:
            f.write(data)
        self.send_response(200)
        self.end_headers()
        self.wfile.write(b"ok")

    def log_message(self, fmt, *args):  # keep the console quiet
        pass


if __name__ == "__main__":
    nums = [a for a in sys.argv[1:] if a.isdigit()]
    port = int(nums[0]) if nums else 8766
    os.chdir(ROOT)
    class Server(socketserver.ThreadingTCPServer):
        allow_reuse_address = True
        daemon_threads = True
        request_queue_size = 256  # the app loads about a hundred modules at once; the default queue of 5 refuses some

    with Server(("", port), Handler) as srv:
        print(f"Solar system on http://localhost:{port}/" + ("  (clip saving enabled)" if ALLOW_SAVE else ""))
        srv.serve_forever()
