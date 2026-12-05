"""Single-click lightweight launcher for RetailPOS India."""
import os
import sys
import socket
import threading
import time
import urllib.request
import webbrowser

ROOT_DIR = os.path.dirname(os.path.abspath(__file__))
BACKEND_DIR = os.path.join(ROOT_DIR, 'backend')
sys.path.insert(0, BACKEND_DIR)


def find_free_port(preferred: int = 5000) -> int:
    """Return preferred port if free, otherwise find an available local port."""
    for port in [preferred] + list(range(5001, 5050)):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            try:
                s.bind(('127.0.0.1', port))
                return port
            except OSError:
                continue
    return preferred


def open_browser_when_ready(url: str):
    """Poll health endpoint and open default browser once ready."""
    health_url = f'{url}/api/v1/health'
    for _ in range(30):
        try:
            with urllib.request.urlopen(health_url, timeout=1) as resp:
                if resp.status == 200:
                    webbrowser.open(url)
                    return
        except Exception:
            time.sleep(0.2)


def main():
    os.environ.setdefault('FLASK_CONFIG', 'development')
    from app import create_app

    app = create_app(os.environ['FLASK_CONFIG'])
    port = int(os.environ.get('PORT', find_free_port(5000)))
    url = f'http://127.0.0.1:{port}'

    lan_ip = '127.0.0.1'
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect(('8.8.8.8', 80))
            lan_ip = s.getsockname()[0]
    except Exception:
        pass

    print('=' * 58)
    print('  RetailPOS India — Lightweight Single-Click Server')
    print(f'  Local (Windows):   {url}')
    print(f'  Mobile (Android):  http://{lan_ip}:{port}')
    print('  Demo:              admin@demo.com / admin123')
    print('  Press Ctrl+C to stop')
    print('=' * 58)

    if os.environ.get('NO_BROWSER') != '1':
        threading.Thread(target=open_browser_when_ready, args=(url,), daemon=True).start()

    app.run(host='0.0.0.0', port=port, debug=False, use_reloader=False, threaded=True)


if __name__ == '__main__':
    main()
