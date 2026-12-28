"""Bounded localhost-only receiver for QA audio; accepts WAV/JSON, never credentials."""
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
import re
import os
import uuid
import json
from dotenv import load_dotenv
from livekit import api
BASE = Path(__file__).resolve().parents[2]
load_dotenv(BASE / 'agent/.env')
load_dotenv(BASE / '.env.local')
ROOT = Path(__file__).resolve().parents[2] / 'artifacts/recordings/simli-audio'
class Handler(BaseHTTPRequestHandler):
    def log_message(self,*a): pass
    def headers_ok(self):
        self.send_header('Access-Control-Allow-Origin','http://127.0.0.1:3000')
        self.send_header('Access-Control-Allow-Methods','POST,GET,OPTIONS')
        self.send_header('Access-Control-Allow-Headers','Content-Type')
    def do_OPTIONS(self):
        self.send_response(204); self.headers_ok(); self.end_headers()
    def do_POST(self):
        if not re.fullmatch(r'/[a-z0-9-]+\.(wav|json)',self.path):self.send_error(400);return
        n=int(self.headers.get('Content-Length','0'))
        if not 0<n<20_000_000:self.send_error(413);return
        ROOT.mkdir(parents=True,exist_ok=True)
        (ROOT/self.path[1:]).write_bytes(self.rfile.read(n))
        self.send_response(204);self.headers_ok();self.end_headers()
    def do_GET(self):
        if self.path.startswith('/session?case='):
            case=self.path.split('=',1)[1]
            if not re.fullmatch(r'[a-z0-9-]{1,60}',case):self.send_error(400);return
            name=case+'-room-'+uuid.uuid4().hex[:8]
            token=(api.AccessToken(os.environ['LIVEKIT_API_KEY'],os.environ['LIVEKIT_API_SECRET'])
                .with_identity('audio-qa-guest').with_name('Local Audio QA')
                .with_grants(api.VideoGrants(room_join=True,room=name,can_publish=True,can_subscribe=True,can_publish_data=True))
                .with_room_config(api.RoomConfiguration(agents=[api.RoomAgentDispatch(agent_name='easyrent-simli-audio-qa')]))
                .to_jwt())
            data={'provider':'simli','session':{'url':os.environ['LIVEKIT_URL'],'roomName':name,'roomToken':token,'participantIdentity':'audio-qa-guest','agentName':'easyrent-simli-audio-qa'}}
            self.send_response(200);self.headers_ok();self.send_header('Content-Type','application/json');self.end_headers();self.wfile.write(json.dumps(data).encode());return
        if not re.fullmatch(r'/[a-z0-9-]+\.wav',self.path):self.send_error(404);return
        p=ROOT/self.path[1:]
        if not p.exists():self.send_error(404);return
        self.send_response(200);self.headers_ok();self.send_header('Content-Type','audio/wav');self.end_headers();self.wfile.write(p.read_bytes())
HTTPServer(('127.0.0.1',3089),Handler).serve_forever()
