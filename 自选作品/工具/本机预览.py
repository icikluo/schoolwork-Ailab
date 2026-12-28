from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from pathlib import Path
import os,webbrowser
os.chdir(Path(__file__).resolve().parents[1])
with ThreadingHTTPServer(('127.0.0.1', 18731),SimpleHTTPRequestHandler) as 服务:
    print('仅本机访问。关闭窗口即可结束预览。')
    webbrowser.open('http://127.0.0.1:18731/index.html')
    服务.serve_forever()
