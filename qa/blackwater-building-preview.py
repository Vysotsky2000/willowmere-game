"""Run the Blackwater Row branch at a fresh loopback origin with a disposable hero.

From any directory: python3 qa/blackwater-building-preview.py
Open the printed URL and choose the bridge or the village entry.
"""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import json

ROOT = Path(__file__).resolve().parents[1]
STORY = ("healerRescued", "tavernQuestComplete", "libraryQuestComplete",
         "outfitterQuestComplete", "cottageComplete", "alchemistWorkshopComplete",
         "gardenRootsComplete", "sluiceWardenDefeated")
HERO = dict(started=True, className="Fighter", level=8, hp=20, maxHp=20, xp=17,
            gold=9, horrorQuiet=True, inventory=dict(gardenSurveySketch=True,
            millRootToken=True, sluiceSeal=True), story=dict.fromkeys(STORY, True),
            villagePosition=dict(x=1512, y=653, face="up"))
PAGE = """<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Blackwater Row playtest</title>
<style>body{margin:10vh auto;padding:0 24px;max-width:34rem;background:#162023;color:#eee4d2;font:18px/1.5 system-ui}h1{font:2.6rem Georgia}a{display:block;color:#efc88f;margin:1.2rem 0}</style>
<h1>Blackwater Row</h1><p>This local playtest starts a disposable hero at the east bridge.
Follow the lane to Brina’s bakery, then the blue-roof cottage uphill. Try both doorsteps and the lanes behind their roofs. At the uphill bend, walk through the purple verge beside the left cottage, then around its right roof edge.</p>
<a href="/east-village/">Walk from the west bridge</a>
<a href="/village-2d/">Enter through the village gate</a>
<script>if(!localStorage.getItem('math-quest-willowmere-v3')){
localStorage.setItem('math-quest-willowmere-v3',JSON.stringify(HERO_FIXTURE));
localStorage.setItem('willowmere-selected-character-v1','1');
}</script></html>""".replace("HERO_FIXTURE", json.dumps(HERO)).encode()


class Preview(SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path != "/":
            return super().do_GET()
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(PAGE)))
        self.end_headers()
        self.wfile.write(PAGE)


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(Preview, directory=str(ROOT))) as server:
        print(f"Blackwater Row playtest: http://127.0.0.1:{server.server_port}/", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
