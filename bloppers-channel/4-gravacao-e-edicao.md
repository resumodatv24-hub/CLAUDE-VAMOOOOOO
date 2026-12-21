# 4. Gravar e editar só no celular

## Teste de 10 minutos (faça antes de tudo)

O mod passou no simulador, mas o simulador não desenha a tela. Confira no jogo:

- [ ] O cubo verde abre e a cor cobre a tela toda, sem manchas nem linhas.
- [ ] O Mario aparece com as cores normais, sem sombra no chão.
- [ ] O olho escolhido aparece no rosto do Mario.
- [ ] O painel cabe na tela do celular.
- [ ] O HUD some quando você manda esconder.
- [ ] **Os botões de toque aparecem na gravação?** Isso eu não consegui descobrir. Se aparecerem, veja "Botões na tela", mais abaixo.
- [ ] O editor consegue tirar o verde de um clipe de 5 segundos.

Se algo falhar, me mande um print.

## Preparar

1. Limpe pelo menos 2 GB no celular e ligue o **Não perturbe**.
2. Use o **gravador de tela do Android** (puxe a barra de cima duas vezes). Escolha 1080p e 60 fps, se houver, e **microfone desligado**.
3. No jogo, use a paleta normal do Mario, sozinho na partida.

## Gravar uma cena

Abra o painel com `/menu` ou em **pausa > mods > Bloppers Studio > Open / close control panel**.

1. Aba **Studio** > `Go to Green cube`.
2. Aba **HUD** > `Game HUD` em **Hidden**. Entrar no estúdio não esconde o HUD sozinho, e sair do estúdio o traz de volta.
3. Aba **Expressions** > escolha `Eyes` e `Mouth`.
4. Aba **Animations** > `Close menu on play` em **Yes** (só precisa uma vez).
5. Feche com **B**. Gire a câmera até o Mario ficar de frente, inteiro e no centro.
6. **Comece a gravar a tela.**
7. Abra o painel, escolha `Group` e `Animation` e aperte o modo do roteiro. O painel fecha sozinho.
8. Espere a animação acabar e **mais 2 segundos**. Pare de gravar.

O pedaço com o painel aberto você corta na edição.

**Os três modos:**

- `Play once`: toca uma vez e o Mario volta a ficar parado.
- `Loop forever`: repete até você usar `Stop / reset` ou `/menu stop`.
- `Hold last frame`: congela no último quadro. Bom para tombos.

**Para render mais:**

- Grave todas as cenas de um vídeo de uma vez, na ordem dos **olhos**, não na ordem do roteiro. Você troca menos coisa.
- Grave cada cena duas vezes.
- As animações não tiram o Mario do lugar. Para ele "andar", mova o clipe na edição.
- "Mario is busy" no painel quer dizer que ele está no ar. Espere ele parar.
- Para o Luigi, troque o personagem no menu do jogo e use o **cubo rosa**. Mario e Luigi são gravados separados e juntados na edição.

## Botões na tela

Se os botões de toque aparecerem na gravação, o chroma key não tira. Em ordem de facilidade:

1. Deixe o Mario no centro, longe dos botões, e no editor use **Máscara > Retângulo** em volta dele.
2. Procure nas opções de controle do jogo um ajuste de transparência dos botões.
3. Use um controle Bluetooth, se tiver, e veja se os botões somem.

## Tirar o fundo no CapCut

Os nomes podem mudar um pouco conforme a versão.

1. **Novo projeto** e escolha primeiro a imagem de **fundo** (BG).
2. **Formato:** 9:16 para Short, 16:9 para vídeo longo.
3. **Sobreposição > Adicionar sobreposição** e escolha o clipe do Mario.
4. Corte o começo com o painel e a sobra do final.
5. Toque no clipe > **Remover fundo > Chroma key**.
6. Arraste o **seletor de cor** para o verde, perto do Mario.
7. Suba a **Intensidade** devagar até o verde sumir. Se o Mario começar a ficar furado, volte um pouco.
8. Se sobrar borda verde, mexa na **Sombra** só um pouco.
9. Aumente e posicione o Mario.

Para a cena seguinte, use **Duplicar** e **Substituir** no clipe e confira se o recorte continuou.

Não consegui confirmar se o chroma key está grátis na sua versão. Se aparecer o selo **Pro**, teste o KineMaster: ele também tem chroma key, mas a versão grátis costuma pôr marca d'água.

## Legendas em inglês

Como não há voz, a legenda automática não serve. Digite à mão:

1. **Texto > Adicionar texto** e copie a fala do roteiro.
2. **DIRECTOR:** amarelo, no alto. **MARIO:** branco, perto dele. **LUIGI:** verde. Todos com contorno preto grosso.
3. Fonte grossa, até 7 palavras por vez. Divida as mais longas em duas.
4. Cada legenda fica pelo menos 1,5 segundo. Leia em voz alta: se não deu tempo, aumente.
5. No Short, deixe livres a **parte de baixo** e a **lateral direita**, onde ficam os botões do YouTube.
6. Feito um estilo bom, duplique o texto e só troque as palavras.

## Som e imagens

- **Efeitos e música:** prefira a **Biblioteca de Áudio do YouTube**, que não gera reclamação de direitos autorais. No celular, abra `studio.youtube.com` no Chrome em "versão para computador".
- **Não use** a música do jogo, a voz do Mario nem músicas famosas, mesmo as que o CapCut oferece.
- **Fundos:** desenho seu, imagem gerada por IA ou foto de banco grátis, como Pexels e Pixabay. Leia a licença de cada um. Guarde palco, castelo, praia e quarto numa pasta, porque eles se repetem.

## Exportar

1080p, 30 fps ou mais. O jogo anima a 30 quadros por segundo. Assista inteiro no celular, **uma vez sem som**: se a piada funcionar assim, funciona para quem é de fora.
