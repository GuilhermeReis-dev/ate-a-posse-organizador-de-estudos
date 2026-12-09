# ferramentas — apoio

Esta pasta tem este `CLAUDE.md` e os scripts de imagem (ícones e imagem de compartilhamento; seção Ferramentas). O app começa **vazio** (`estadoVazio()` em `src/dados/estado.tsx`) e a pessoa cadastra as próprias matérias e aulas, então não há gerador de dados iniciais.

## Regras

- Não criar gerador de dados iniciais. Dado de exemplo para teste fica em `src/testes/dadosDeTeste.json`.
- Se uma ferramenta nova for criada aqui, descrever neste arquivo (o que faz, como rodar, onde escreve).

## Ferramentas

- `gerar_icones.py` — redesenha os ícones do app (estante com três livros e chapéu de formatura, fundo verde) a 2048 px e reduz com Pillow. Rodar na raiz: `python ferramentas/gerar_icones.py`. Escreve `public/icone-512.png`, `icone-192.png`, `icone.png` (128) e `icone-maskable-512.png` (fundo cheio, desenho dentro da zona segura). Se mudar os ícones, trocar o número do cache em `public/sw.js` (hoje `ciclo-v7`).
- `gerar_compartilhar.py` — gera `public/compartilhar.png` (1200x630, imagem de compartilhamento/Open Graph), importando o desenho e as cores de `gerar_icones.py` (não regera os ícones). Usa fonte do sistema (Segoe UI ou Arial), sem baixar nada. Rodar na raiz: `python ferramentas/gerar_compartilhar.py`.
