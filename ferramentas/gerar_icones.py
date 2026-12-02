"""Gera os ícones do app em public/ (estante com 3 livros e chapéu de formatura, fundo verde).

Rodar na raiz do projeto:  python ferramentas/gerar_icones.py
Desenha a 2048 px e reduz com LANCZOS (fica nítido). Coordenadas em base 128.
Escreve: public/icone-512.png, icone-192.png, icone.png (128) e icone-maskable-512.png.
O normal é um quadrado arredondado com cantos transparentes; o maskable tem fundo verde
cheio e o desenho encolhido para caber no círculo central de raio 40%.
"""
from pathlib import Path
from PIL import Image, ImageDraw

BIG = 2048
K = BIG / 128  # fator de escala das coordenadas (base 128)
PUB = Path(__file__).resolve().parent.parent / "public"

VERDE = (0x1D, 0x9E, 0x75)
VERDE_CLARO = (0x5D, 0xCA, 0xA5)
VERDE_ESCURO = (0x08, 0x50, 0x41)
VERDE_MUITO_ESCURO = (0x04, 0x34, 0x2C)
MENTA = (0xE1, 0xF5, 0xEE)
AMARELO = (0xFA, 0xC7, 0x75)
MARROM = (0xBA, 0x75, 0x17)

# desenho mais largo: ponta da estante a ~66 do centro; 51,2 = 40% de 128
ESCALA_MASKABLE = 0.76


def gerar(maskable):
    s = ESCALA_MASKABLE if maskable else 1.0
    img = Image.new("RGBA", (BIG, BIG), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    def X(v):
        return (64 + (v - 64) * s) * K

    def L(v):  # comprimento
        return v * s * K

    def P(x, y):
        return (X(x), X(y))

    def rect(x, y, w, h, fill, r=0):
        d.rounded_rectangle([X(x), X(y), X(x + w), X(y + h)], radius=L(r), fill=fill)

    def poligono(pts, fill, stroke, largura):
        pts = [P(*p) for p in pts]
        d.polygon(pts, fill=fill)
        d.line(pts + [pts[0], pts[1]], fill=stroke, width=round(L(largura)), joint="curve")

    def curva_q(p0, p1, p2, n=24):
        return [((1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * p1[0] + t * t * p2[0],
                 (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1])
                for t in (i / n for i in range(n + 1))]

    def circulo(cx, cy, r, fill):
        d.ellipse([X(cx - r), X(cy - r), X(cx + r), X(cy + r)], fill=fill)

    # fundo
    if maskable:
        d.rectangle([0, 0, BIG, BIG], fill=VERDE)
    else:
        d.rounded_rectangle([0, 0, BIG - 1, BIG - 1], radius=28 * K, fill=VERDE)

    # livros
    rect(27, 52, 23, 52, MENTA, 4)
    rect(27, 86, 23, 7, VERDE_CLARO)
    rect(52.5, 52, 23, 52, AMARELO, 4)
    rect(52.5, 86, 23, 7, MARROM)
    rect(78, 52, 23, 52, VERDE_ESCURO, 4)
    rect(78, 86, 23, 7, VERDE_CLARO)
    # prateleira
    rect(17, 104, 94, 9, VERDE_MUITO_ESCURO, 4.5)

    # base do capelo (M38 40 V59 Q64 74 90 59 V40 Z)
    base = [(38, 40), (38, 59)] + curva_q((38, 59), (64, 74), (90, 59))[1:] + [(90, 40)]
    poligono(base, VERDE_ESCURO, VERDE, 3)
    # tampo do capelo (losango)
    poligono([(64, 13), (118, 36), (64, 59), (10, 36)], VERDE_MUITO_ESCURO, VERDE, 3)

    # cordão amarelo com pontas arredondadas
    cordao = [P(64, 36), P(109, 40), P(109, 60)]
    d.line(cordao, fill=AMARELO, width=round(L(5)), joint="curve")
    for p in (cordao[0], cordao[-1]):
        r = L(2.5)
        d.ellipse([p[0] - r, p[1] - r, p[0] + r, p[1] + r], fill=AMARELO)
    # borla
    circulo(109, 64, 6, AMARELO)
    return img


def salvar(img, nome, lado):
    saida = img.resize((lado, lado), Image.LANCZOS)
    saida.save(PUB / nome, optimize=True)
    print("escrito", nome, lado)


def main():
    normal = gerar(False)
    for nome, lado in (("icone-512.png", 512), ("icone-192.png", 192), ("icone.png", 128)):
        salvar(normal, nome, lado)
    # maskable: fundo verde cheio, sem transparência
    mk = gerar(True).convert("RGB")
    salvar(mk, "icone-maskable-512.png", 512)


if __name__ == "__main__":
    main()
