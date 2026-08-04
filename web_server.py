from __future__ import annotations
import http.client
import mimetypes
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

ROOT=Path(__file__).resolve().parent
DIST=ROOT/"dist"

class Handler(SimpleHTTPRequestHandler):
    def __init__(self,*args,**kwargs): super().__init__(*args,directory=str(DIST),**kwargs)
    def _proxy(self):
        target=urlsplit(self.path); body=None
        if self.command in {"POST","PUT","PATCH"}:
            body=self.rfile.read(int(self.headers.get("Content-Length","0")))
        connection=http.client.HTTPConnection("127.0.0.1",8001,timeout=40)
        headers={k:v for k,v in self.headers.items() if k.lower() not in {"host","content-length"}}
        connection.request(self.command,target.path+(f"?{target.query}" if target.query else ""),body=body,headers=headers)
        response=connection.getresponse(); data=response.read(); self.send_response(response.status)
        for key,value in response.getheaders():
            if key.lower() in {"content-type","content-disposition","set-cookie","cache-control"}: self.send_header(key,value)
        self.send_header("Content-Length",str(len(data))); self.end_headers(); self.wfile.write(data); connection.close()
    def do_GET(self):
        if self.path.startswith("/api/"): return self._proxy()
        path=urlsplit(self.path).path
        candidate=DIST/path.lstrip("/")
        if path!="/" and candidate.exists(): return super().do_GET()
        self.path="/index.html"; return super().do_GET()
    def do_POST(self): return self._proxy() if self.path.startswith("/api/") else self.send_error(404)
    def do_PUT(self): return self._proxy() if self.path.startswith("/api/") else self.send_error(404)
    def log_message(self,format,*args): print("[WEB]",format%args)

if __name__=="__main__":
    if not (DIST/"index.html").exists(): raise SystemExit("Frontend build not found. Run npm.cmd run build first.")
    print("[WEB] http://127.0.0.1:5174")
    ThreadingHTTPServer(("0.0.0.0",5174),Handler).serve_forever()
