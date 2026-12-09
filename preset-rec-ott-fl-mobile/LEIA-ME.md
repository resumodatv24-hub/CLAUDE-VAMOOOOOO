# Preset de REC "REC OTT" para o FL Studio Mobile

Uma cadeia de efeitos de voz que serve para qualquer estilo, com um compressor multibanda configurado como o OTT do
FL Studio de PC.

## Arquivos

| Arquivo | O que é | Pasta no FL Studio Mobile |
|---|---|---|
| `REC OTT.flmrack` | **A cadeia inteira** (5 efeitos, na ordem certa) | `My Racks` |
| `OTT Mobile.flmpst` | Só o "OTT" (Multiband Compressor), para usar em qualquer canal | `My Presets/MBand Comp` |
| `gerar_preset.py` | Script que gera os dois arquivos (para mudar algum valor) | – |

## Como instalar

**Android**
1. Baixe o `REC OTT.flmrack` no celular.
2. Abra o gerenciador de arquivos e copie para a pasta do FL Studio Mobile, na subpasta **`My Racks`**.
   Normalmente fica em `Armazenamento interno/FL Studio Mobile/My Racks` ou em
   `Android/data/com.imageline.FLM/files/My Racks`.
   Se a pasta `My Racks` não existir, crie com esse nome exato.

> ⚠️ Não use "Abrir com → FL Studio Mobile". Isso pode criar um **canal novo só com efeitos**, sem a sua voz, e esse
> canal fica mudo. Copie o arquivo para a pasta e carregue pelo menu do rack, como explicado abaixo.

**iPhone / iPad**
1. Salve o arquivo no app **Arquivos**.
2. Vá em **No meu iPhone → FL Studio Mobile → My Racks** e mova o arquivo para lá.

**Para usar**
1. No FL Studio Mobile, abra o **rack de efeitos da faixa onde está a sua voz gravada** (não do Master nem de um
   canal novo).
2. Toque no menu **≡** do rack e escolha **Load Rack Preset**.
3. Selecione **REC OTT**.

O `OTT Mobile.flmpst` vai na pasta `My Presets/MBand Comp`. Depois, coloque um **Multiband Compressor** em qualquer
canal (voz, beat, 808) e carregue o preset pelo menu de presets do próprio efeito.

## A cadeia (nesta ordem)

1. **Filter**: corta tudo abaixo de **80 Hz** (24 dB por oitava). Tira o ronco e o barulho de mesa.
2. **Equalizer**
   - 250 Hz: **-2,5 dB** (tira o som abafado)
   - 3 kHz: **+2 dB** (deixa a voz mais presente)
   - 6,5 kHz: **-1,5 dB** (segura o "S" antes do OTT, que realça os agudos)
   - 12 kHz, em shelf: **+2,5 dB** (dá "ar" à voz)
3. **Compressor**: **-14 dB**, **3:1**, ataque de 10 ms, release de 80 ms, **Auto gain ligado**.
4. **Multiband Compressor no estilo do OTT**: divisões em **88 Hz** e **2,5 kHz**, as mesmas do OTT.
   | Faixa | Threshold | Ratio | Attack | Release | Ganho |
   |---|---|---|---|---|---|
   | Grave | -30 dB | 4:1 | 15 ms | 150 ms | +4 dB |
   | Médio | -32 dB | 6:1 | 5 ms | 100 ms | +5 dB |
   | Agudo | -34 dB | 8:1 | 1 ms | 60 ms | +6 dB |

   **Mix do módulo em 50%**, que funciona como o botão **Depth** do OTT.
5. **Limiter**: teto em **-1 dB**. Impede que o volume estoure.

Sem Gate e sem Reverb, de propósito. No FL Mobile, o Gate corta o som totalmente quando fecha: se a gravação estiver
baixa, ele fica fechado e a voz some. O Reverb fica melhor num canal de envio (send).

## Ajuste rápido para cada música

- **Mais pressão, estilo trap/drill**: aumente o **Mix** do Multiband Compressor para 70–100%.
- **Mais natural, estilo R&B/MPB/gospel**: diminua o Mix para 25–35%.
- **"S" muito forte**: diminua o **ganho da faixa de agudo** do Multiband Compressor (de +6 para +3 dB).
- **Ruído de fundo**: se quiser um Gate, coloque no começo da cadeia com o Threshold bem baixo (perto de -60 dB) e vá
  subindo devagar enquanto escuta. Se a voz sumir, você passou do ponto.
- Grave com o pico da voz entre **-12 e -6 dB**. O OTT já deixa a voz mais alta.

Afinação (Pitcher) não vem na cadeia, porque depende do tom de cada música. Se quiser, coloque o **Pitcher** antes do
Equalizer e escolha o tom do beat.

## O som ficou mudo?

1. Confira se carregou o rack **na faixa da voz gravada**, pelo menu **≡ → Load Rack Preset**. Não use "Abrir com",
   que cria um canal vazio.
2. Veja se a faixa não está com **mute** (M) ou se outra faixa não está em **solo** (S).
3. Desligue os efeitos um por um (o botão de ligar de cada efeito) para achar qual corta o som, e me diga qual foi.

## Observação

O FL Studio Mobile não tem um formato de preset documentado. Estes arquivos foram montados a partir do formato que o
projeto de código aberto [Honeydew](https://github.com/daijro/honeydew) usa para ler e gravar arquivos do FL Studio
Mobile. Cada efeito gerado é idêntico, byte a byte, a um efeito salvo pelo próprio app. Ainda assim, o arquivo não foi
testado em um celular. Se o app recusar o arquivo, avise para eu ajustar.
