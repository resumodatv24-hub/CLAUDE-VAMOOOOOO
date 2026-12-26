---
name: chromatic
description: Faz chromatics de FNF (Friday Night Funkin') a partir da voz de um personagem em vídeo, no estilo do tutorial que o usuário mandou. Use quando pedirem chromatic, chromatic scale, voz para mod ou cover de FNF.
---

# Chromatic no estilo do tutorial

1. **Achar as falas.** Veja os quadros do vídeo e use só os trechos em que o personagem fala sem outra voz ou efeito por cima.
2. **Separar vogais.** Use 4 ou 5 (a, e, i, o, u), cada uma uma vogal pura de 0,08 a 0,2 s, com afinação estável e sem clipping. Não use sílabas nem pedaços de frase.
3. **Salvar** em `amostras/` como `01_a_....wav`, `02_e_....wav` etc.
4. **Gerar:**
   `python chromatic.py gerar 1 2 3 4 5 --inicio C2 --fim 'C#6' --duracao 6.875 --espaco 1`
   São 50 notas. O script acha um ciclo da onda, de pico a pico, repete em loop, corrige a afinação e iguala o volume.
5. **Conferir:** 50 blocos separados por silêncio (o Slicex corta por eles), nenhuma nota com mais de 10 cents de erro, sem clipping.
6. **Entregar** só `saida/chromatic.wav`, sem as notas separadas.
7. **Se pedirem DWP** (instrumento do DirectWave): `python chromatic.py dwp NomeDoPersonagem` usa as notas já geradas e cria `saida/NomeDoPersonagem.dwp`, com a primeira nota no C5.
