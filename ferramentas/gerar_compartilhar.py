"""Gera public/compartilhar.png (1200x630): imagem de compartilhamento (Open Graph).

Reaproveita o desenho e a paleta de gerar_icones.py (importar não gera ícones).
Fonte: do sistema (Segoe UI ou Arial). Nada é baixado.
Rodar na raiz: python ferramentas/gerar_compartilhar.py
"""
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, str(Path(__file__).resolve().parent))
import gerar_icones as ic  # noqa: E402

LARGURA, ALTURA = 1200, 630
MARGEM = 60
ICONE = 400
ESPACO = 60  # entre o ícone e o texto
SAIDA = ic.PUB / "compartilhar.png"

# (negrito, normal) por família; testadas em ordem
FAMILIAS = [
    ("segoeuib.ttf", "segoeui.ttf"),
    ("arialbd.ttf", "arial.ttf"),
    ("Arial Bold.ttf", "Arial.ttf"),
    ("DejaVuSans-Bold.ttf", "DejaVuSans.ttf"),
]
PASTAS = [
    Path("C:/Windows/Fonts"),
    Path("/usr/share/fonts/truetype/dejavu"),
    Path("/Library/Fonts"),
    Path("/System/Library/Fonts/Supplemental"),
]


def achar_fonte(nome):
    for pasta in PASTAS:
        if (pasta / nome).exists():
            return str(pasta / nome)
    try:  # o Pillow também procura nas pastas de fontes do sistema
        ImageFont.truetype(nome, 10)
        return nome
    except OSError:
        return None


def escolher_familia():
    for negrito, normal in FAMILIAS:
        a, b = achar_fonte(negrito), achar_fonte(normal)
        if a and b:
            return a, b
    sys.exit("ERRO: não achei Segoe UI nem Arial (nem DejaVu Sans) no sistema. "
             "Instale uma dessas fontes e rode de novo.")


def fonte_que_cabe(caminho, texto, tamanho, largura_max, medidor):
    """Reduz o tamanho até o texto caber na largura disponível."""
    while tamanho > 10:
        f = ImageFont.truetype(caminho, tamanho)
        if medidor.textlength(texto, font=f) <= largura_max:
            return f
        tamanho -= 2
    sys.exit("ERRO: texto não cabe: " + texto)


def main():
    negrito, normal = escolher_familia()
    img = Image.new("RGB", (LARGURA, ALTURA), ic.VERDE_MUITO_ESCURO)
    d = ImageDraw.Draw(img)

    # faixa fina de destaque na base, na cor do ícone
    d.rectangle([0, ALTURA - 12, LARGURA, ALTURA], fill=ic.VERDE)

    # ícone à esquerda, centralizado na vertical
    icone = ic.gerar(False).resize((ICONE, ICONE), Image.LANCZOS)
    y_icone = (ALTURA - ICONE) // 2
    img.paste(icone, (MARGEM, y_icone), icone)

    x = MARGEM + ICONE + ESPACO
    largura_max = LARGURA - MARGEM - x
    linhas = [
        ("Até a Posse", negrito, 96, ic.MENTA),
        ("Organizador de estudos", normal, 46, ic.AMARELO),
        ("Ciclo, revisão e cronômetro para concurso, OAB e ENEM", normal, 30, ic.VERDE_CLARO),
    ]
    folgas = [18, 40]  # espaço depois da linha 1 e da linha 2
    fontes = [fonte_que_cabe(c, t, tam, largura_max, d) for t, c, tam, _ in linhas]
    # a linha pequena quebra em duas se não couber em tamanho legível
    texto3 = linhas[2][0]
    if fontes[2].size < 26:
        meio = texto3.index(" para ")
        partes = [texto3[:meio], texto3[meio + 1:]]
        fontes[2] = fonte_que_cabe(normal, max(partes, key=len), 30, largura_max, d)
    else:
        partes = [texto3]

    alturas = []
    for f in fontes[:2]:
        b = f.getbbox("Ágy")
        alturas.append(b[3] - b[1])
    b3 = fontes[2].getbbox("Ágy")
    h3 = b3[3] - b3[1]
    passo3 = int(h3 * 1.35)
    total = alturas[0] + folgas[0] + alturas[1] + folgas[1] + h3 + passo3 * (len(partes) - 1)
    y = (ALTURA - total) // 2

    def desenhar(txt, f, cor, y):
        b = f.getbbox(txt)
        d.text((x - b[0], y - f.getbbox("Ágy")[1]), txt, font=f, fill=cor)
        assert x + d.textlength(txt, font=f) <= LARGURA - MARGEM, "texto cortado: " + txt

    desenhar(linhas[0][0], fontes[0], linhas[0][3], y)
    y += alturas[0] + folgas[0]
    desenhar(linhas[1][0], fontes[1], linhas[1][3], y)
    y += alturas[1] + folgas[1]
    for p in partes:
        desenhar(p, fontes[2], linhas[2][3], y)
        y += passo3

    img.save(SAIDA, optimize=True)
    kb = SAIDA.stat().st_size / 1024
    print(f"escrito {SAIDA.name} {img.size} {kb:.0f} KB")
    if kb >= 300:
        sys.exit("ERRO: arquivo com 300 KB ou mais")


if __name__ == "__main__":
    main()
