# Ritmo em Blocos — motor estilo FNF para Roblox (celular)

O motor fica dentro do place do Rustudio (ReplicatedStorage.FNF + StarterPlayerScripts.FNFCliente).
Esta pasta guarda a música de teste e o gerador.

- `musica/compor.py` — compõe "Estática" (30 s, 128 BPM, Ré menor) e gera o chart no formato Psych Engine.
- `musica/Inst.ogg`, `Voices-Opponent.ogg`, `Voices-Player.ogg` — faixas separadas para o upload no Roblox.
- `musica/sfx/` — contagem, erro, glitch, aviso de desvio e sons de menu.
- `musica/estatica.json` — chart (psych_v1: pistas 0-3 jogador, 4-7 rival).
- `musica/mix-previa.mp3` — prévia com tudo junto.

Depois do upload, cole os `rbxassetid://` em `ReplicatedStorage.FNF.Config.Audio`.
