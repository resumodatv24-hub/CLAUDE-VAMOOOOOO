# Matriz de recursos

O repositório atual do OpenCut (`e668010`) não tem nenhum recurso de edição implementado. A coluna "OpenCut hoje"
diz isso; a coluna "Referência" aponta onde o recurso existe no `opencut-classic` (`cf5e79e`), que está arquivado.

"Motor reutilizável": o que o Android aproveita. Nenhum recurso tem motor pronto no repositório atual.

Testes: **A** automatizado em JVM, **E** automatizado em emulador com verificação de pixels, **M** conferido à mão no
emulador, **–** não testado. O detalhe está em [testes.md](testes.md).

| Recurso | OpenCut hoje | Referência (classic) | Motor reutilizável | Android | Teste |
| --- | --- | --- | --- | --- | --- |
| Criar, abrir, renomear, duplicar e excluir projeto | Ausente | `apps/web/src/project` | Esquema v31 | Pronto | A, M |
| Salvamento automático e restauração | Ausente | `project`, IndexedDB | Esquema v31 | Pronto | A, E, M |
| Importar vídeo, foto e áudio | Ausente | `media` | – | Pronto, pelo seletor do sistema | E, M |
| Reabrir mídia depois de reiniciar | Ausente | OPFS | – | Pronto: acesso persistente ou cópia privada | E, M |
| Relocalizar mídia ausente | Ausente | – | – | Pronto | M |
| Preview com tocar, pausar, posicionar e quadro a quadro | Ausente | `preview`, compositor WASM | – | Pronto, com Media3 | E, M |
| Várias faixas de vídeo, texto e áudio | Ausente | `timeline` | Regras do classic | Pronto | A, E, M |
| Dividir, aparar, mover, duplicar, excluir | Ausente | `timeline`, `commands` | Regras do classic | Pronto | A, M |
| Faixa principal sem vãos | Ausente | "ripple", opcional | Regras do classic | Pronto, sempre ligado | A |
| Encaixe magnético e zoom | Ausente | `timeline` | Regras do classic | Pronto | A e M (encaixe); zoom – |
| Desfazer e refazer | Ausente | `commands` | – | Pronto, 100 passos | M |
| Texto: fonte do sistema, tamanho, cor, negrito, itálico, alinhamento, fundo | Ausente | `text` | Geometria do classic | Pronto. Só a fonte padrão; sombra e contorno não | E, M |
| Posição, escala, rotação e opacidade | Ausente | `params` | Regras do classic | Pronto, por gesto e por painel | E, M; gesto de dois dedos – |
| Volume e mudo por clipe e por faixa | Ausente | `timeline`, `media` | Conversão de dB do classic | Pronto | M (mudo só por faixa) |
| Velocidade, com ou sem manter o tom | Ausente | `retime` | Regras do classic | Pronto, de 0,25× a 4× | A, E, M |
| Formato da tela | Ausente | `project` | Predefinições do classic | Pronto | M |
| Exportar MP4 com progresso e cancelamento | Ausente | `export` | – | Pronto, em segundo plano | E, M |
| Salvar na galeria, salvar em… e compartilhar | Ausente | download do navegador | – | Pronto | M |
| Miniaturas na timeline | Ausente | `timeline` | – | Pronto | M |
| Celular em pé e deitado, tablet | Ausente | – | – | Pronto | M (celular); tablet – |
| Fundo colorido ou desfocado | Ausente | `background` | `effects` | Parcial: o campo é preservado, mas a tela sai preta | – |
| Forma de onda do áudio | Ausente | `media` | – | Não implementado | – |
| Quadros-chave | Ausente | `animation` | – | Não implementado | – |
| Máscaras | Ausente | `masks` | `masks` | Não implementado | – |
| Efeitos e modos de mesclagem | Ausente | `effects` | `effects`, `compositor` | Não implementado | – |
| Figurinhas e formas | Ausente | `stickers`, `graphics` | – | Não implementado | – |
| Legendas e transcrição | Ausente | `subtitles`, `transcription` | – | Não implementado | – |
| Exportar WebM | Ausente | `export` | – | Não implementado | – |
| Transições | Ausente | Ausente | – | Não se aplica: o OpenCut não tem | – |
