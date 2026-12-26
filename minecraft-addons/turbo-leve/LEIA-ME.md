# Turbo Leve

Pacote de recursos para Minecraft Bedrock que desliga 94 das 194 partículas do jogo, só as de enfeite: folhas caindo,
fumaça, chamas de tocha, respingos, portais, poeira e pedaços de bloco quebrado.
Continuam ligadas as que informam algo: críticos, totem, efeitos de poção no corpo, redstone, goteira de lava,
colunas de bolhas, Warden (grito e explosão sônica), sopro do dragão e corações.

Não usa script nem experimentos e não apaga itens ou mobs.

## Instalar

1. Abra o `turbo-leve.mcpack` com o Minecraft.
2. Vá em Configurações > Recursos Globais > Meus pacotes e ative o Turbo Leve.
3. Se usar outros pacotes que mudam partículas, deixe o Turbo Leve acima deles.

## V-Sync

Nenhum addon consegue desligar o V-Sync: é uma configuração do aparelho, fora do alcance dos pacotes.

- **PC (Windows):** feche o jogo. Procure `options.txt` dentro de `%appdata%\Minecraft Bedrock\users`, faça uma cópia
  do arquivo e troque `gfx_vsync:1` por `gfx_vsync:0`. Se já estiver em 0, desligue pelo painel da placa de vídeo.
  A imagem pode "rasgar" e o PC pode esquentar mais.
- **Celular e console:** não encontrei um jeito oficial de desligar.

## Ajustes que mais ajudam (Configurações > Vídeo)

Os nomes e as opções disponíveis variam com o aparelho.

1. Distância de Renderização: baixe primeiro. Costuma ser o que mais pesa.
2. Modos de Gráfico: Simples. Desligue Visuais Vibrantes.
3. Anti-Aliasing no mínimo. Desligue Iluminação Suave, Folhas melhores, Renderizar Nuvens e Sombras de Entidade.
4. Limite da Taxa de Quadros: Ilimitada no PC. No celular, limite se ele esquentar.

## Como saber se ajudou

No mesmo mundo e lugar, olhe o FPS por um minuto com o pacote desligado e depois ligado. Teste perto de cerejeiras,
fogueiras ou uma fazenda de mobs, onde há mais partículas. Num lugar vazio a diferença será pequena.
