#!/bin/sh
cd "$(dirname "$0")" || exit 1
java -Xmx2g -Dfile.encoding=UTF-8 Compactador.java
[ $? -eq 1 ] && echo "Nao abriu. Instale o Java 17 ou mais novo (JDK): https://adoptium.net/"
