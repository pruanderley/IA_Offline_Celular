#!/usr/bin/env python3
"""
Desenha os icones do app em assets/, de onde o @capacitor/assets gera
todas as densidades do Android.

POR QUE E UM SCRIPT, E NAO SO OS PNG
O @capacitor/assets precisa dos PNG prontos, entao eles ficam versionados
junto. Mas um PNG nao se explica: mudar uma cor ou o tamanho da marca
significaria abrir um editor e adivinhar as medidas de novo. Aqui as
medidas estao escritas.

O DESENHO
Um chip com pernas, e dentro dele um balao de fala. O chip diz que a IA
mora no aparelho; o balao, que se conversa com ela. Ao contrario de um
cerebro ou de uma faisca, os dois continuam legiveis em 48 pixels, que e o
tamanho em que o icone e visto de verdade na gaveta de aplicativos.

Icone adaptativo do Android: o sistema recorta o primeiro plano em circulo,
quadrado ou flor, conforme o aparelho. So os 66% centrais sao garantidos,
entao a marca cabe dentro de 62% e as pernas do chip ficam bem dentro dessa
margem -- fora dela, seriam cortadas em metade dos celulares.

USO:  python3 .github/desenhar-icones.py
"""
import os

from PIL import Image, ImageDraw

AQUI = os.path.dirname(os.path.abspath(__file__))
SAIDA = os.path.join(os.path.dirname(AQUI), 'assets')

FUNDO = (13, 18, 32)       # o mesmo #0d1220 do tema Noite
REALCE = (74, 222, 159)    # o mesmo #4ade9f
ESCURO = (9, 13, 24)

# Desenhado grande e reduzido depois: e o que deixa a borda lisa sem
# precisar de antisserrilhado proprio.
ESCALA = 8


def marca(d, cx, cy, r, cor, traco):
    """O chip com o balao, centrado em (cx, cy) dentro de um raio r."""
    lado = r * 1.34
    x0, y0, x1, y1 = cx - lado, cy - lado, cx + lado, cy + lado

    # Corpo do chip.
    d.rounded_rectangle([x0, y0, x1, y1], radius=lado * 0.30,
                        outline=cor, width=traco)

    # Pernas: tres de cada lado, nas quatro faces.
    perna = lado * 0.30
    passo = lado * 0.62
    for i in (-1, 0, 1):
        desl = i * passo
        # esquerda e direita
        d.line([x0 - perna, cy + desl, x0, cy + desl], fill=cor, width=traco)
        d.line([x1, cy + desl, x1 + perna, cy + desl], fill=cor, width=traco)
        # cima e baixo
        d.line([cx + desl, y0 - perna, cx + desl, y0], fill=cor, width=traco)
        d.line([cx + desl, y1, cx + desl, y1 + perna], fill=cor, width=traco)

    # Balao de fala, dentro do chip.
    bl = lado * 0.56
    bx0, by0 = cx - bl, cy - bl * 0.82
    bx1, by1 = cx + bl, cy + bl * 0.42
    d.rounded_rectangle([bx0, by0, bx1, by1], radius=bl * 0.34,
                        fill=cor)
    # A pontinha do balao, embaixo e a esquerda.
    d.polygon([(cx - bl * 0.46, by1 - traco),
               (cx - bl * 0.10, by1 - traco),
               (cx - bl * 0.40, by1 + bl * 0.52)], fill=cor)

    # Tres pontos dentro do balao: conversa, e nao so uma caixa.
    pr = bl * 0.13
    py = (by0 + by1) / 2 - bl * 0.08
    for i in (-1, 0, 1):
        px = cx + i * bl * 0.40
        d.ellipse([px - pr, py - pr, px + pr, py + pr], fill=ESCURO)


def tela(lado, fundo):
    im = Image.new('RGBA', (lado * ESCALA, lado * ESCALA), fundo)
    return im, ImageDraw.Draw(im)


def salvar(im, nome, lado):
    im = im.resize((lado, lado), Image.LANCZOS)
    cam = os.path.join(SAIDA, nome)
    im.save(cam, 'PNG')
    print('  %-26s %4dx%-4d  %6.1f KB' % (nome, lado, lado,
                                          os.path.getsize(cam) / 1024))


def main():
    os.makedirs(SAIDA, exist_ok=True)

    # 1. Icone cheio, com fundo. Usado onde nao ha icone adaptativo.
    lado = 1024
    im, d = tela(lado, FUNDO + (255,))
    c = lado * ESCALA / 2
    marca(d, c, c, lado * ESCALA * 0.23, REALCE, int(lado * ESCALA * 0.027))
    salvar(im, 'icon.png', lado)

    # 2. Icone adaptativo: fundo e primeiro plano separados, porque o
    #    sistema recorta so o primeiro plano.
    im, d = tela(lado, FUNDO + (255,))
    salvar(im, 'icon-background.png', lado)

    im, d = tela(lado, (0, 0, 0, 0))
    # 62% do lado: dentro dos 66% que o recorte garante.
    marca(d, c, c, lado * ESCALA * 0.175, REALCE, int(lado * ESCALA * 0.022))
    salvar(im, 'icon-foreground.png', lado)

    # 3. Abertura. Quadrada e grande: o @capacitor/assets recorta para cada
    #    formato de tela a partir do centro.
    lado = 2732
    for nome, fundo in (('splash.png', FUNDO), ('splash-dark.png', ESCURO)):
        im, d = tela(lado, fundo + (255,))
        c = lado * ESCALA / 2
        marca(d, c, c, lado * ESCALA * 0.085, REALCE, int(lado * ESCALA * 0.008))
        salvar(im, nome, lado)


if __name__ == '__main__':
    main()
