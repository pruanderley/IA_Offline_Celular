#!/usr/bin/env python3
"""
O WebView nao baixa arquivo nenhum sozinho: sem um DownloadListener, um
clique num link de arquivo binario simplesmente nao faz nada.

Registrando esse ouvinte e entregando o pedido ao DownloadManager do Android,
ganhamos tres coisas que o download por dentro do app nao tem:

  - grava na pasta Downloads publica SEM permissao nenhuma, porque o dono do
    arquivo passa a ser o sistema, nao o app;
  - notificacao com progresso, e o download continua com o app fechado;
  - retoma sozinho quando a conexao cai, que e o problema real dele.
"""
import io, os, sys

RAIZ = 'android/app/src/main/java'
ALVO = None
for base, _, arquivos in os.walk(RAIZ):
    if 'MainActivity.java' in arquivos:
        ALVO = os.path.join(base, 'MainActivity.java')
        break
if not ALVO:
    print('ERRO: MainActivity.java nao encontrada em', RAIZ)
    sys.exit(1)

atual = io.open(ALVO, encoding='utf-8').read()
if 'setDownloadListener' in atual:
    print('ja aplicado')
    sys.exit(0)

pacote = None
for linha in atual.splitlines():
    if linha.startswith('package '):
        pacote = linha.split()[1].rstrip(';')
        break
if not pacote:
    print('ERRO: nao achei a linha package em', ALVO)
    sys.exit(1)

novo = '''package %s;

import android.app.DownloadManager;
import android.content.Context;
import android.net.Uri;
import android.os.Bundle;
import android.os.Environment;
import android.webkit.URLUtil;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // Sem este ouvinte, um link para um arquivo binario nao faz nada no
        // WebView. Com ele, o pedido vai para o DownloadManager do Android,
        // que grava na pasta Downloads publica sem permissao, mostra
        // notificacao, segue com o app fechado e retoma quedas de conexao.
        getBridge().getWebView().setDownloadListener(
            (url, userAgent, contentDisposition, mimeType, contentLength) -> {
                try {
                    String nome = URLUtil.guessFileName(url, contentDisposition, mimeType);
                    DownloadManager.Request pedido = new DownloadManager.Request(Uri.parse(url));
                    pedido.setTitle(nome);
                    pedido.setDescription("IA Offline");
                    pedido.setMimeType("application/octet-stream");
                    pedido.addRequestHeader("User-Agent", userAgent);
                    pedido.setNotificationVisibility(
                        DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
                    pedido.setDestinationInExternalPublicDir(
                        Environment.DIRECTORY_DOWNLOADS, nome);
                    DownloadManager gerente =
                        (DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE);
                    gerente.enqueue(pedido);
                } catch (Exception e) {
                    android.util.Log.e("IAOffline", "download falhou: " + e.getMessage());
                }
            });
    }
}
''' % pacote

io.open(ALVO, 'w', encoding='utf-8').write(novo)
conferir = io.open(ALVO, encoding='utf-8').read()
assert 'setDownloadListener' in conferir, 'o ouvinte nao ficou no arquivo'
assert 'DIRECTORY_DOWNLOADS' in conferir, 'faltou o destino publico'
assert conferir.startswith('package %s;' % pacote), 'o pacote mudou'
print('baixador do Android ligado em', ALVO, '(pacote %s)' % pacote)
