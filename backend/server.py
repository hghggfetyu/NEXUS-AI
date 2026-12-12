"""Development-only loopback API. No uploads or remote model loading."""
import json
import logging
from http.server import BaseHTTPRequestHandler, HTTPServer
from backend.model_manager import ModelManager


class Handler(BaseHTTPRequestHandler):
    manager = None

    def respond(self, status, data):
        body = json.dumps(data, allow_nan=False).encode()
        self.send_response(status)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        if self.path != '/api/predict':
            return self.respond(404, {'error': 'Rota inexistente.'})
        try:
            size = int(self.headers.get('Content-Length', '0'))
            if not 0 < size <= 8192:
                raise ValueError('Corpo inválido.')
            payload = json.loads(self.rfile.read(size))
            if not isinstance(payload, dict) or set(payload) != {'model', 'values'} or payload['model'] != 'kaggle':
                raise ValueError('Modelo ou requisição inválida.')
            if self.manager is None:
                return self.respond(503, {'error': 'Modelo Kaggle indisponível. Nenhuma previsão gerada.'})
            self.respond(200, self.manager.predict(payload['values']))
        except (ValueError, TypeError, OverflowError):
            self.respond(400, {'error': 'Entradas inválidas ou ausentes.'})
        except Exception:
            logging.exception('Falha de inferência')
            self.respond(503, {'error': 'Falha do modelo. Nenhuma previsão gerada.'})


if __name__ == '__main__':
    try:
        Handler.manager = ModelManager()
    except Exception:
        logging.exception('Modelo indisponível')
    HTTPServer(('127.0.0.1', 8765), Handler).serve_forever()
