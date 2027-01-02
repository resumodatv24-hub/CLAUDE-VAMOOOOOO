# Estado do projeto

**Fase 1 (protótipo): código completo; falta a validação em Play no Rustudio.** A Fase 2 não começou: só com "INICIAR FASE 2".

## Implementado
- 3 pistas em blockout com traçado, tema, limites, 12 checkpoints, largada, areia/lama e 2 arquibancadas cada.
- 3 carros (Raio GT, Vespa RS, Titã 4x) com física única e atributos diferentes; garagem com o carro girando.
- 3 bots com faixa, frenagem antes da curva, ultrapassagem, desvio, itens e recuperação. 3 dificuldades. Sem ajuda para alcançar o jogador.
- Largada 3, 2, 1, VAI; 3 voltas; cronômetro; melhor volta; colocação por progresso real; resultados; reiniciar; pausa.
- Nitro, Escudo e Ímã em caixas; fichas que aumentam a velocidade máxima.
- Menus, HUD com minimapa, toque (botões ou volante), teclado e controle.

## Testes
| Teste | Onde | Resultado |
|---|---|---|
| Regras de volta: ordem, ré, vai e volta na linha, salto de posição, por fora da pista, empates | Rustudio (edição) e Lune | OK |
| 18 corridas completas (3 pistas × 3 dificuldades, a 60 e 20 quadros/s) | Lune, física de contato simplificada | OK: 72 de 72 carros terminaram |
| Uso dos 3 itens pelos bots e fim dos efeitos | Lune | OK |
| Geração das 3 pistas (3.438 objetos no total) | Rustudio (edição) | OK |
| Play: menus, toque, câmera, carro do jogador, corrida real, desempenho, visual | Rustudio | **Pendente** |

## Limitações conhecidas
- Rustudio no Android: Play e captura de tela só funcionam com o app aberto na tela. Em segundo plano ele pode ser fechado pelo sistema; salve sempre.
- HTTP vem desligado no place; os scripts são enviados pelo conector ou pelo `TurboCircuit.rbxl`.
- Uma corrida por servidor (jogador contra bots). Sem multijogador.
- Sem som, por ser Fase 2. O retorno dos itens é visual.
- A linha de corrida não tem barreira invisível; quem sai da pista volta ao último checkpoint em cerca de 1 s.

## Mudanças no place
- O chão padrão e o carrinho vermelho estão guardados em `ServerStorage.Backup_AntesDoJogo`.
- Streaming e avatar automáticos desligados; tela deitada preferida; desfoque e raios de sol da iluminação desligados, por desempenho.
