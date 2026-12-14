# Verificadores dos scripts do mod

Dois verificadores que rodam **fora do jogo** (no Linux/WSL/macOS):

## 1. `lemoncheck` — compila os scripts como o jogo compila

Usa o próprio compilador de LemonScript do S3AIR (código aberto) para compilar
os scripts oficiais e, em seguida, os do mod. Qualquer função que **não existe**
no jogo, erro de sintaxe ou tipo errado aparece aqui, sem precisar abrir o jogo.

As funções nativas (escritas em C++ dentro do jogo) são lidas de
`scripts/_reference/cpp_core_functions.lemon`, que o próprio motor gera.

Montagem (uma vez):

```bash
git clone --depth 1 https://github.com/Eukaryot/sonic3air.git
cd neon-factory/ferramentas/verificador_lemon
mkdir build && cd build
cmake -DS3AIR=/caminho/para/sonic3air .. && make -j8
```

Para conferir contra uma versão específica do jogo (ex.: a estável 26.03.28.0,
que é a do Android), clone com `--branch v26.03.28.0-stable` e monte com
`cmake -DS3AIR=... -DGAMEAPP=0x26032800 ..`.

Uso:

```bash
S=/caminho/para/sonic3air/Oxygen/sonic3air/scripts
./build/lemoncheck $S/_reference/cpp_core_functions.lemon $S/main.lemon ../../NeonFactoryZone/scripts/main.lemon
```

Saída esperada: duas linhas `OK: ...`.

## 2. `conferir_substituicoes.py` — confere as substituições ("base.")

O compilador não confere se uma função que chama `base.Nome()` tem **a mesma
assinatura** da original (isso só é resolvido com o jogo rodando). Este script
confere:

```bash
python3 conferir_substituicoes.py $S ../../NeonFactoryZone/scripts
```

Saída esperada: `Substituições com problema: 0`.
