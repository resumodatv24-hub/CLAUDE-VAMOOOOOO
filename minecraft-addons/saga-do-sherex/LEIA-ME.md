# Saga do Sherex

Addon de Minecraft Bedrock: o ShareX se instala sozinho no seu mundo, come tudo e tira prints de você.
Seu objetivo é fabricar o Claude e o Grok para desinstalar o Sherex. Precisa do Minecraft 1.21.90 ou mais novo.
Não usa experimentos.

Paródia de fã, sem ligação com El Gato, Anthropic, xAI ou ShareX. As falas foram inventadas. O ShareX de verdade é um
programa legítimo de prints, não um vírus.

Ícones: o do ShareX vem do [repositório oficial](https://github.com/ShareX/ShareX) (GPL-3.0). Os símbolos do Claude e do
Grok vêm do pacote [LobeHub Icons](https://github.com/lobehub/lobe-icons) (MIT). As marcas pertencem à Anthropic, à xAI e
à equipe do ShareX.

> **Use um mundo novo.** O Sherex destrói construções de verdade, e o que ele come não volta. Ele poupa baús e outros
> blocos que guardam itens, e bichos com nome. Para ele não comer blocos: `/gamerule mobGriefing false`.

## Instalar

1. Abra o `saga-do-sherex.mcaddon` com o Minecraft.
2. Crie um mundo novo no Sobrevivência e ative a Saga do Sherex em Pacotes de Comportamento.

## Como joga

1. Depois de 1 minuto aparece "Instalando ShareX...". Aos 100%, o Sherex nasce perto de você.
2. Ele come blocos, itens no chão e bichos. Cada mordida soma RAM, e ele cresce. Bater nele não adianta: "Acesso negado!".
3. A cada 10 segundos ele tira um print de você e deixa cair um **Print**. Junte 8.
4. Faça os dois chips na bancada e use cada um para chamar a IA.
5. Com o Claude e o Grok juntos, a desinstalação começa e o Sherex passa a levar dano. Ajude na luta: se um dos dois
   cair, o Sherex se cura, e você precisa usar de novo o chip que caiu no chão.
6. Se a RAM chegar a 28 GB, o mundo "trava" por 3 segundos a cada minuto.

| Chip do Claude | Chip do Grok |
| --- | --- |
| Print, Cobre, Print | Print, Ferro, Print |
| Cobre, Redstone, Cobre | Ferro, Redstone, Ferro |
| Print, Cobre, Print | Print, Ferro, Print |

(Cobre e Ferro são as barras.)

## Para gravar de novo (com trapaças ligadas)

- `/scriptevent saga_sherex:instalar` começa a instalação na hora e remove o Claude e o Grok antigos.
- `/scriptevent saga_sherex:desinstalar` some com o Sherex.
- `/give @s saga_sherex:chip_claude` e `/give @s saga_sherex:chip_grok` pulam a fabricação.

Tempos e textos ficam em `behavior_packs/saga_sherex/scripts/config.js`. As texturas saem do `arte.py`.
