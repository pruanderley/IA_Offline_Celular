#!/usr/bin/env python3
"""
Duas correcoes no laco de geracao do plugin, que fica em jni.cpp.

1. O fim da resposta era decidido assim:

       if (token_output.tok == 2) { // Most models use 2 as EOS token

   O token 2 e o fim-de-sequencia do Llama. Gemma termina o turno no 107,
   Qwen no 151645. Entra llama_vocab_is_eog, que reconhece o fim de qualquer
   modelo carregado.

2. O laco ignorava completamente o has_next_token, que o cap-completion.cpp
   mantem e que ja leva em conta EOS, palavras de parada e limite. Sem ele, o
   laco continuava pedindo tokens depois que a resposta acabou; os tokens
   vinham vazios, o texto nao crescia, mas a conta subia ate o teto. Era por
   isso que 'Boa noite!' aparecia com 512 tokens e 17 segundos.
"""
import io, sys

ARQ = 'node_modules/llama-cpp-capacitor/android/src/main/jni.cpp'

TROCAS = [
  ('if (token_output.tok == 2) { // Most models use 2 as EOS token',
   'if (llama_vocab_is_eog(llama_model_get_vocab(ctx->model), token_output.tok)) '
   '{ // fim-de-geracao do modelo carregado, qualquer que seja o token'),
  ('while (tokens_generated < n_predict && !ctx->completion->is_interrupted) {',
   'while (tokens_generated < n_predict && !ctx->completion->is_interrupted '
   '&& ctx->completion->has_next_token) { // a propria conclusao sabe quando acabou'),
]

texto = io.open(ARQ, encoding='utf-8').read()
feitas = 0
for velho, novo in TROCAS:
    if novo in texto:
        continue
    if texto.count(velho) != 1:
        print('ERRO: esperava 1 ocorrencia de %r, achei %d' % (velho[:48], texto.count(velho)))
        sys.exit(1)
    texto = texto.replace(velho, novo)
    feitas += 1

if feitas:
    io.open(ARQ, 'w', encoding='utf-8').write(texto)

conferir = io.open(ARQ, encoding='utf-8').read()
assert 'llama_vocab_is_eog' in conferir, 'faltou a deteccao de fim'
assert 'has_next_token' in conferir, 'faltou o has_next_token no laco'
assert 'token_output.tok == 2' not in conferir, 'sobrou o teste antigo'
print('laco de geracao corrigido (%d troca[s] aplicada[s] agora)' % feitas)

cabecalho = io.open('node_modules/llama-cpp-capacitor/cpp/llama.h', encoding='utf-8').read()
for f in ('llama_vocab_is_eog', 'llama_model_get_vocab'):
    assert f in cabecalho, 'a API %s nao existe neste llama.cpp' % f
campo = io.open('node_modules/llama-cpp-capacitor/cpp/cap-completion.h', encoding='utf-8').read()
assert 'has_next_token' in campo, 'o campo has_next_token nao existe'
print('as APIs e o campo usados existem no codigo empacotado')
