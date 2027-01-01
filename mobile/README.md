# Elgato vs Grok no celular (Android)

Gera um APK com a Psych Engine 1.0.4 mobile e o mod dentro. Não precisa ter outra Psych instalada.

    mobile/compilar.sh "<pasta do mod>" <pasta de trabalho>

A pasta do mod é a `Elgato vs Grok` de dentro do zip do release. Ao lançar versão nova, aumente `version` no
`Project.xml` do motor: é isso que faz o app trocar os arquivos antigos.

## Controles

| No PC | No celular |
|---|---|
| Setas | As 4 colunas da tela |
| ESPAÇO (print / excluir) | Faixa de baixo da tela |
| ENTER (pular cena, continuar, reiniciar) | Tocar na tela |
| ESC / pausa | Voltar do Android |

## Pasta de mods

`Android/media/com.elgatovsgrok.mod/mods`. Abra o jogo uma vez para ela aparecer. Coloque a pasta do outro mod ali e
abra o jogo de novo: ele liga sozinho. Para desligar, troque `|1` por `|0` no `modsList.txt`, ao lado da pasta. Desinstalar o app apaga essa pasta.

O menu Mods e os editores da Psych foram retirados desta versão.

## Arquivos

- `motor.patch`: mudanças na [Psych mobile](https://github.com/kittycathy233/FNF-PsychEngine-Mobile-1.0.4)
- `mod.py`: troca os textos de teclado das imagens, cria o ícone e evita pular a tela azul sem querer
- `compilar.sh`: baixa tudo, aplica as mudanças e compila
