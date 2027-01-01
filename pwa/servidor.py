#!/usr/bin/env python3
"""
Serve o IA Off Celular no navegador do PC.

POR QUE NAO DA PARA ABRIR O index.html DIRETO
Duas razoes.

1. CABECALHOS. O llama.cpp em WebAssembly so usa varias threads se o
   navegador liberar o SharedArrayBuffer, e o navegador so libera com dois
   cabecalhos: Cross-Origin-Opener-Policy e Cross-Origin-Embedder-Policy.
   Um arquivo aberto com file:// nao tem cabecalho nenhum. A diferenca nao
   e pequena: medida publicamente num Qwen2.5 0.5B, 0,9 contra 9,6 tokens
   por segundo.

   E por isso, tambem, que este app nao ficaria bom no GitHub Pages: o
   Pages nao envia esses cabecalhos, e o jeito conhecido de contornar e um
   service worker que os injeta. Aqui, servindo do seu proprio PC, da para
   manda-los de verdade -- mais simples e mais rapido.

2. MODULOS. O PDF.js e o wllama sao modulos ES, e o navegador recusa
   carregar modulo de file:// por politica de origem.

USO:   python servidor.py [porta]      (padrao 8765)
"""
import functools
import http.server
import os
import socketserver
import sys
import webbrowser

PORTA = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
PASTA = os.path.dirname(os.path.abspath(__file__))


class Entrega(http.server.SimpleHTTPRequestHandler):
    # O .mjs nao esta na tabela do Python, e servido como texto o navegador
    # recusa o modulo. O .wasm idem.
    extensions_map = dict(http.server.SimpleHTTPRequestHandler.extensions_map)
    extensions_map.update({
        '.mjs': 'text/javascript',
        '.js': 'text/javascript',
        '.wasm': 'application/wasm',
        '.json': 'application/json',
    })

    def end_headers(self):
        # Os dois que liberam o SharedArrayBuffer, e portanto as threads.
        self.send_header('Cross-Origin-Opener-Policy', 'same-origin')
        self.send_header('Cross-Origin-Embedder-Policy', 'require-corp')
        # Trocar o index.html e recarregar tem que bastar.
        self.send_header('Cache-Control', 'no-cache, no-store, must-revalidate')
        self.send_header('Pragma', 'no-cache')
        self.send_header('Expires', '0')
        super().end_headers()

    def log_message(self, fmt, *args):
        # O favicon pedido e negado a cada carga nao e novidade para ninguem.
        if '/favicon.ico' in getattr(self, 'path', ''):
            return
        super().log_message(fmt, *args)

    def handle_one_request(self):
        # O navegador fecha conexao ociosa o tempo todo, e cada uma dessas
        # virava um traceback de dez linhas no console.
        try:
            super().handle_one_request()
        except (ConnectionAbortedError, ConnectionResetError, BrokenPipeError):
            self.close_connection = True


class Servidor(socketserver.ThreadingTCPServer):
    allow_reuse_address = True
    daemon_threads = True


def main():
    os.chdir(PASTA)
    endereco = 'http://localhost:%d/' % PORTA
    try:
        servidor = Servidor(('', PORTA), functools.partial(Entrega, directory=PASTA))
    except OSError as e:
        sys.stderr.write('\n  Nao consegui abrir a porta %d: %s\n'
                         '  Tente outra:  python servidor.py 8766\n\n' % (PORTA, e))
        return 1

    print('')
    print('  ============================================================')
    print('   IA Off Celular no navegador')
    print('')
    print('   %s' % endereco)
    print('')
    print('   Os cabecalhos COOP/COEP estao ligados, entao o WebAssembly')
    print('   roda em varias threads. A propria tela diz quantas, no')
    print('   estado do modelo.')
    print('')
    print('   Para parar: Ctrl+C')
    print('  ============================================================')
    print('')

    try:
        webbrowser.open(endereco)
    except Exception:
        pass

    try:
        servidor.serve_forever()
    except KeyboardInterrupt:
        print('\n  Encerrado.\n')
    finally:
        servidor.server_close()
    return 0


if __name__ == '__main__':
    sys.exit(main())
