# Saga do Sherex

Addon de Minecraft Bedrock: o ShareX se instala sozinho no seu mundo, come tudo e tira prints de você.
Seu objetivo é fabricar o Claude e o Grok para desinstalar o Sherex. Precisa do Minecraft 1.21.90 ou mais novo.
Não usa experimentos.

Paródia de fã, sem ligação com El Gato, Anthropic, xAI ou ShareX. O ShareX de verdade é um
programa legítimo de prints, não um vírus.

Ícones e sons: o logo e os sons de print, erro e tarefa do ShareX vêm do [repositório oficial](https://github.com/ShareX/ShareX) (GPL-3.0). Os símbolos do Claude e do
Grok vêm do pacote [LobeHub Icons](https://github.com/lobehub/lobe-icons) (MIT). As marcas pertencem à Anthropic, à xAI e
à equipe do ShareX.

As falas do Claude e do Grok são trechos curtos de lives do El Gato, tirados dos vídeos
[9WAExOczck8](https://www.youtube.com/watch?v=9WAExOczck8) e [ZYFY6tc7rJ4](https://www.youtube.com/watch?v=ZYFY6tc7rJ4).
Os direitos são dos autores. Peça permissão antes de distribuir o addon.

> **Use um mundo novo.** O Sherex destrói construções de verdade, e o que ele come não volta. Ele poupa baús e outros
> blocos que guardam itens, e bichos com nome. Para ele não comer blocos: `/gamerule mobGriefing false`.

## Instalar

1. Abra o `saga-do-sherex.mcaddon` com o Minecraft.
2. Crie um mundo novo no Sobrevivência e ative a Saga do Sherex em Pacotes de Comportamento.

## Como joga

1. Depois de 58 segundos aparece "Instalando ShareX...". Aos 100%, o Sherex nasce perto de você.
2. Ele come blocos, itens no chão e bichos. Cada mordida gasta RAM, e ele cresce. Ele passeia a até 100 blocos de você. Bater nele não adianta: "Acesso negado!".
3. Ele tira prints com a cabeça. A menos de 20 blocos, o print deixa você lento por 2 segundos.
   Quanto menos RAM livre, mais prints (de 1 a cada 10 segundos até 1 a cada 3) e mais mordidas (de 1 até 3 por segundo).
   O **Pente de RAM** soma 8 GB e acalma o Sherex.
4. Minere, faça os dois chips na bancada e use cada um para chamar a IA.
5. Com o Claude e o Grok juntos, a desinstalação começa e você ganha acesso para bater no Sherex. Ajude na luta: se um dos dois
   cair, o Sherex se cura, e você precisa usar de novo o chip que caiu no chão.
6. Se a RAM livre acabar, o mundo "trava" por 3 segundos a cada minuto.

| Chip | No meio | Em volta (8) |
| --- | --- | --- |
| Claude | 1 redstone | barras de cobre |
| Grok | 1 redstone | barras de ferro |

Pente de RAM: 3 redstones em cima de 3 barras de ferro.

## Para gravar de novo (com trapaças ligadas)

- `/scriptevent saga_sherex:instalar` começa a instalação na hora e remove o Claude e o Grok antigos.
- `/scriptevent saga_sherex:desinstalar` some com o Sherex.
- `/give @s saga_sherex:chip_claude` e `/give @s saga_sherex:chip_grok` pulam a fabricação. O Pente de RAM é
  `saga_sherex:pente_ram`.

Tempos ficam em `behavior_packs/saga_sherex/scripts/config.js`. As texturas saem do `arte.py`, e as falas (texto e voz),
do `vozes.py`.
