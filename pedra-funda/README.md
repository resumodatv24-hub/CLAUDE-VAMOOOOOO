# Rádio Pedra Funda FM 87,9 — um ARG de terror para o navegador

Jogo original de mistério e suspense: o site esquecido de uma rádio do interior, salvo em 2006, esconde a história de uma cidade que ficou debaixo da represa. Cinco capítulos, pistas encadeadas, diário, uma dica por capítulo e um final.

- **Para jogar:** abra `jogo/index.html` (um arquivo só, sem servidor, funciona offline).
- **Guia de solução:** `GUIA_DE_SOLUCAO.md` (spoilers).

## Estrutura
```
src/index.html      páginas públicas (moldes) e estrutura
src/style.css       visual
src/game.js         motor: rotas, salvamento, cifras, som sintetizado, falhas, diário
src/locked/*.html   páginas trancadas e dicas (são cifradas no build)
src/img/*.jpg       fotos geradas por tools/gen_images.py
tools/build.py      junta tudo em jogo/index.html
testes/jogar.js     joga do começo ao fim num celular emulado (Playwright)
```

## Recompilar e testar
```
python3 tools/gen_images.py   # só se mudar as fotos
python3 tools/build.py
node testes/jogar.js
```

## Publicar no celular com GitHub Pages
Settings → Pages → Branch: a deste projeto, pasta `/ (root)`; o jogo fica em `.../pedra-funda/jogo/`.
