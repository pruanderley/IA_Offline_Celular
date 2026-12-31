#!/usr/bin/env python3
"""
O laco de geracao do plugin decide o fim assim:

    if (token_output.tok == 2) { // Most models use 2 as EOS token

O token 2 e o fim-de-sequencia do Llama. O Gemma termina o turno no token
107, o Qwen no 151645, o Phi em outro. Para todos esses o teste nunca e
verdadeiro, e a geracao corre ate o teto de tokens em TODA resposta: oito
palavras custam o mesmo que uma pagina.

O llama.cpp ja resolve isso: llama_vocab_is_eog reconhece qualquer token de
fim-de-geracao do modelo carregado. E o que entra no lugar.
"""
import io, re, sys

ARQ = 'node_modules/llama-cpp-capacitor/android/src/main/jni.cpp'
VELHO = 'if (token_output.tok == 2) { // Most models use 2 as EOS token'
NOVO = ('if (llama_vocab_is_eog(llama_model_get_vocab(ctx->model), token_output.tok)) '
        '{ // fim-de-geracao do modelo carregado, qualquer que seja o token')

texto = io.open(ARQ, encoding='utf-8').read()
if NOVO in texto:
    print('ja corrigido')
    sys.exit(0)
if texto.count(VELHO) != 1:
    print('ERRO: esperava 1 ocorrencia do teste de EOS, achei', texto.count(VELHO))
    sys.exit(1)

texto = texto.replace(VELHO, NOVO)
io.open(ARQ, 'w', encoding='utf-8').write(texto)

conferir = io.open(ARQ, encoding='utf-8').read()
assert NOVO in conferir, 'a troca nao ficou no arquivo'
assert 'token_output.tok == 2' not in conferir, 'sobrou o teste antigo'
print('parada corrigida: llama_vocab_is_eog no lugar do token fixo 2')

cabecalho = io.open('node_modules/llama-cpp-capacitor/cpp/llama.h', encoding='utf-8').read()
for f in ('llama_vocab_is_eog', 'llama_model_get_vocab'):
    assert f in cabecalho, 'a API %s nao existe neste llama.cpp' % f
print('as duas funcoes existem no llama.h empacotado')
