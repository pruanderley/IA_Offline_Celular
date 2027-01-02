#!/usr/bin/env python3
"""
Faz o laco de geracao respeitar palavras de parada.

O app sempre mandou uma lista 'stop' junto com os parametros. Ela nunca foi
lida: na hora de gerar, o jni.cpp so extrai n_predict e temperature dos
parametros, e o resultado ainda devolve stopped_word como string vazia, fixo.
A lista era decoracao.

Isso importa porque num aparelho cada token custa tempo medido. A um
"Obrigado", o modelo devolvia 39 tokens -- "De nada! Se tiver mais alguma
duvida ou precisar de ajuda com algo mais, sinta-se a vontade para perguntar.
Estou aqui para ajudar!" -- dos quais dois eram uteis. A 0,3 token por
segundo, os outros 37 viraram dois minutos de espera para dizer nada.

O texto de sistema ja proibe essas formulas uma a uma, e um modelo de 3B
ignora: instrucao negativa e justamente o que modelo pequeno erra mais, e
"nao se despeca" ainda poe a despedida no contexto. Por isso a parada e
mecanica -- nao depende de o modelo obedecer.

A lista chega como um texto so, com uma frase por linha, em vez de uma lista
de verdade. Ler um unico String pelo JNI e uma chamada; ler uma List<String>
e achar a classe, o iterador, o hasNext, o next e conferir excecao em cada
passo. O ganho nao pagaria o risco.

Sao duas insercoes, e nenhuma toca nas linhas que o corrigir-parada.py
altera, entao a ordem entre os dois patches nao importa.
"""
import io, sys

ARQ = 'node_modules/llama-cpp-capacitor/android/src/main/jni.cpp'

# ---------------------------------------------------------------- 1. ler
ANCORA_LER = """        // Get n_predict with safe method calls
"""

LER = """        // Palavras de parada, uma por linha num texto so (ver o cabecalho
        // do parar-na-cortesia.py para o porque de nao ser uma List).
        std::vector<std::string> stop_words;
        if (getStringMethod) {
            jstring stopKey = jni_utils::string_to_jstring(env, "stop_texto");
            jstring stopObj = (jstring)env->CallObjectMethod(params, getStringMethod, stopKey);
            if (stopObj && !env->ExceptionCheck()) {
                std::string cru = jni_utils::jstring_to_string(env, stopObj);
                size_t ini = 0;
                while (ini <= cru.size()) {
                    size_t fim = cru.find('\\n', ini);
                    if (fim == std::string::npos) fim = cru.size();
                    std::string palavra = cru.substr(ini, fim - ini);
                    if (!palavra.empty()) stop_words.push_back(palavra);
                    if (fim == cru.size()) break;
                    ini = fim + 1;
                }
            } else if (env->ExceptionCheck()) {
                env->ExceptionClear();
            }
        }
        std::string stopped_word_found;

"""

# ---------------------------------------------------------------- 2. parar
ANCORA_PARAR = """                    generated_text += token_text;
                    tokens_generated++;
"""

PARAR = """                    generated_text += token_text;
                    tokens_generated++;

                    // Parada por texto. O teste e sobre o texto acumulado, e
                    // nao sobre o token recem-saido, porque uma frase quase
                    // nunca cabe num token: "Estou aqui para ajudar" sai em
                    // cinco ou seis pedacos, e nenhum deles casaria sozinho.
                    // O que veio antes da frase fica; ela e o resto, nao.
                    if (!stop_words.empty()) {
                        bool parar_agora = false;
                        for (size_t i = 0; i < stop_words.size(); i++) {
                            size_t onde = generated_text.find(stop_words[i]);
                            if (onde != std::string::npos) {
                                generated_text.erase(onde);
                                stopped_word_found = stop_words[i];
                                parar_agora = true;
                                break;
                            }
                        }
                        if (parar_agora) {
                            LOGI("Parou na palavra de parada: %s", stopped_word_found.c_str());
                            break;
                        }
                    }
"""

# ------------------------------------------------- 3. dizer o que parou
ANCORA_DIZER = """        // Add empty strings for stop reasons
        env->CallObjectMethod(resultMap, putMethod,
            jni_utils::string_to_jstring(env, "stopped_word"), jni_utils::string_to_jstring(env, ""));"""

DIZER = """        // Qual frase parou a geracao. Era fixo em vazio; sem isto nao ha
        // como o app mostrar que a parada funcionou, nem quando ela corta
        // uma resposta legitima por engano.
        env->CallObjectMethod(resultMap, putMethod,
            jni_utils::string_to_jstring(env, "stopped_word"),
            jni_utils::string_to_jstring(env, stopped_word_found));"""

# O arquivo ja usa std::string e std::vector, entao os dois cabecalhos chegam
# por inclusao indireta de cap-llama.h. Depender disso e fragil: basta alguem
# reorganizar aqueles cabecalhos para a compilacao quebrar num ponto que nao
# tem nada a ver com a causa. Declarar custa duas linhas.
INCLUDES = [('#include <vector>', '#include <string>')]
ANCORA_INC = '#include <cstring>\n'

texto = io.open(ARQ, encoding='utf-8').read()

for cab in ('#include <vector>', '#include <string>'):
    if cab not in texto:
        assert texto.count(ANCORA_INC) == 1, 'nao achei onde pendurar os cabecalhos'
        texto = texto.replace(ANCORA_INC, ANCORA_INC + cab + '\n')

if 'stop_texto' in texto:
    print('parada por texto ja estava aplicada')
else:
    for ancora, novo, nome in ((ANCORA_LER, LER + ANCORA_LER, 'leitura das palavras'),
                               (ANCORA_PARAR, PARAR, 'teste no laco'),
                               (ANCORA_DIZER, DIZER, 'palavra no resultado')):
        if texto.count(ancora) != 1:
            sys.exit('ERRO: a ancora da %s aparece %d vez(es) em %s'
                     % (nome, texto.count(ancora), ARQ))
        texto = texto.replace(ancora, novo)
    print('parada por texto aplicada')
io.open(ARQ, 'w', encoding='utf-8').write(texto)

conferir = io.open(ARQ, encoding='utf-8').read()
assert 'stop_texto' in conferir, 'faltou a leitura do stop_texto'
assert 'stopped_word_found' in conferir, 'faltou a variavel da palavra encontrada'
assert 'generated_text.erase(onde)' in conferir, 'faltou o corte do texto'
assert conferir.count('jni_utils::string_to_jstring(env, "stopped_word")') == 1, \
    'stopped_word deveria aparecer uma vez so'
assert '"stopped_word"), jni_utils::string_to_jstring(env, "")' not in conferir, \
    'sobrou o stopped_word fixo em vazio'
for cabecalho in ('<vector>', '<string>'):
    assert cabecalho in conferir, 'o jni.cpp nao inclui %s' % cabecalho
print('o texto do jni.cpp confere')
