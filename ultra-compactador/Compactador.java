import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;

import java.io.*;
import java.net.BindException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.URI;
import java.net.URLDecoder;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Executors;
import java.util.concurrent.Semaphore;
import java.util.zip.CRC32;

/**
 * Site local de ultra compactacao. Rodar: java -Xmx2g Compactador.java
 * Autoteste: java -Xmx2g Compactador.java --teste [arquivos...]
 */
public class Compactador {
    static final int PORTA = 8765;
    static final byte[] MAGICA = {'U', 'L', 'T', '1'};
    static final int GUARDADO = 0, COMPRIMIDO = 1, PROGRAMA = 2;
    static final int BLOCO = 1 << 16;

    // ---------------------------------------------------------------- site

    static Path pasta;
    static final Map<String, Pronto> prontos = new ConcurrentHashMap<>();
    // Cada trabalho usa ate ~1,2 GB de memoria, entao roda um por vez.
    static final Semaphore vez = new Semaphore(1, true);

    static class Pronto {
        final Path arquivo;
        final String nome;
        Pronto(Path arquivo, String nome) { this.arquivo = arquivo; this.nome = nome; }
    }

    public static void main(String[] args) throws Exception {
        if (args.length > 0 && args[0].equals("--teste")) {
            testar(Arrays.copyOfRange(args, 1, args.length));
            return;
        }
        URI site = URI.create("http://localhost:" + PORTA + "/");
        HttpServer servidor;
        try {
            // So aceita conexoes deste computador.
            servidor = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), PORTA), 0);
        } catch (BindException e) {
            System.out.println("A porta " + PORTA + " ja esta em uso (o compactador ja esta aberto?): " + site);
            abrirNavegador(site);
            return;
        }
        pasta = Files.createTempDirectory("ultra-compactador");
        Runtime.getRuntime().addShutdownHook(new Thread(Compactador::limpar));
        servidor.createContext("/", Compactador::pagina);
        servidor.createContext("/processar", Compactador::processar);
        servidor.createContext("/baixar/", Compactador::baixar);
        servidor.setExecutor(Executors.newCachedThreadPool());
        servidor.start();
        System.out.println("Ultra Compactador aberto em " + site);
        System.out.println("Deixe esta janela aberta. Para sair, feche a janela.");
        abrirNavegador(site);
    }

    static void abrirNavegador(URI site) {
        try {
            java.awt.Desktop.getDesktop().browse(site);
        } catch (Exception | Error e) {
            System.out.println("Abra no navegador: " + site);
        }
    }

    static void limpar() {
        File[] sobras = pasta.toFile().listFiles();
        if (sobras != null) for (File f : sobras) f.delete();
        pasta.toFile().delete();
    }

    static void pagina(HttpExchange t) throws IOException {
        try (t) {
            Path html = Paths.get("index.html");
            if (!t.getRequestURI().getPath().equals("/") || !Files.exists(html)) {
                t.sendResponseHeaders(404, -1);
                return;
            }
            byte[] corpo = Files.readAllBytes(html);
            t.getResponseHeaders().set("Content-Type", "text/html; charset=utf-8");
            t.sendResponseHeaders(200, corpo.length);
            t.getResponseBody().write(corpo);
        }
    }

    /** Recebe o arquivo no corpo e responde uma linha de JSON por atualizacao de progresso. */
    static void processar(HttpExchange t) throws IOException {
        Path entrada = null, saida = null;
        try (t) {
            String origem = t.getRequestHeaders().getFirst("Origin");
            boolean outroSite = origem != null && !origem.equals("http://" + t.getRequestHeaders().getFirst("Host"));
            if (outroSite || !t.getRequestMethod().equals("POST")) {
                t.sendResponseHeaders(403, -1);
                return;
            }
            Map<String, String> q = new HashMap<>();
            for (String par : t.getRequestURI().getRawQuery().split("&")) {
                String[] kv = par.split("=", 2);
                q.put(kv[0], URLDecoder.decode(kv[1], StandardCharsets.UTF_8));
            }
            String nome = q.get("nome");
            boolean abrir = "abrir".equals(q.get("modo"));

            t.getResponseHeaders().set("Content-Type", "application/x-ndjson; charset=utf-8");
            t.getResponseHeaders().set("X-Content-Type-Options", "nosniff");
            String id = UUID.randomUUID().toString();
            String erro = null;
            try {
                entrada = Files.createTempFile(pasta, "entrada", null);
                saida = Files.createTempFile(pasta, "saida", null);
                Files.copy(t.getRequestBody(), entrada, StandardCopyOption.REPLACE_EXISTING);
            } catch (IOException e) {
                erro = "disco";
                t.getRequestBody().transferTo(OutputStream.nullOutputStream());
            }
            t.sendResponseHeaders(200, 0);
            OutputStream resposta = t.getResponseBody();
            if (erro == null) {
                // Se a pessoa cancelar ou fechar a pagina, esta escrita falha e o trabalho para.
                long[] ultimo = {0};
                Progresso progresso = (feito, total) -> {
                    if (System.nanoTime() - ultimo[0] < 300_000_000L) return;
                    ultimo[0] = System.nanoTime();
                    linha(resposta, "{\"feito\":" + feito + ",\"total\":" + total + "}");
                };
                boolean minhaVez = false;
                try {
                    while (!(minhaVez = vez.tryAcquire(1, java.util.concurrent.TimeUnit.SECONDS)))
                        linha(resposta, "{\"espera\":true}");
                    if (abrir) descompactar(entrada, saida, progresso);
                    else compactar(entrada, saida, progresso);
                } catch (Cancelado e) {
                    return;
                } catch (Corrompido e) {
                    erro = "corrompido";
                } catch (OutOfMemoryError e) {
                    erro = "memoria";
                } catch (IOException e) {
                    erro = "disco";
                } catch (InterruptedException e) {
                    return;
                } finally {
                    if (minhaVez) vez.release();
                }
            }
            if (erro != null) {
                linha(resposta, "{\"erro\":\"" + erro + "\"}");
                return;
            }
            String novoNome = !abrir ? nome + ".ultra"
                    : nome.toLowerCase(Locale.ROOT).endsWith(".ultra") ? nome.substring(0, nome.length() - 6) : nome;
            long tamanho = Files.size(saida);
            prontos.put(id, new Pronto(saida, novoNome));
            saida = null;
            linha(resposta, "{\"id\":\"" + id + "\",\"tamanho\":" + tamanho + "}");
        } catch (Cancelado e) {
            // A pessoa saiu; nao ha para quem responder.
        } finally {
            if (entrada != null) Files.deleteIfExists(entrada);
            if (saida != null) Files.deleteIfExists(saida);
        }
    }

    static void linha(OutputStream o, String json) throws Cancelado {
        try {
            o.write((json + "\n").getBytes(StandardCharsets.UTF_8));
            o.flush();
        } catch (IOException e) {
            throw new Cancelado();
        }
    }

    static void baixar(HttpExchange t) throws IOException {
        try (t) {
            Pronto p = prontos.get(t.getRequestURI().getPath().substring("/baixar/".length()));
            if (p == null) {
                t.sendResponseHeaders(404, -1);
                return;
            }
            String nome = URLEncoder.encode(p.nome, StandardCharsets.UTF_8).replace("+", "%20");
            t.getResponseHeaders().set("Content-Type", "application/octet-stream");
            t.getResponseHeaders().set("Content-Disposition", "attachment; filename*=UTF-8''" + nome);
            long tamanho = Files.size(p.arquivo);
            t.sendResponseHeaders(200, tamanho == 0 ? -1 : tamanho);
            if (tamanho > 0) Files.copy(p.arquivo, t.getResponseBody());
        }
    }

    // ------------------------------------------------------------- formato
    // "ULT1" | modo (1) | tamanho original (8) | dados | CRC32 do original (4)

    interface Progresso { void avisar(long feito, long total) throws IOException; }
    static class Cancelado extends IOException { }
    static class Corrompido extends IOException { }

    static void compactar(Path de, Path para, Progresso progresso) throws IOException {
        long total = Files.size(de);
        try (InputStream in = new BufferedInputStream(Files.newInputStream(de), 1 << 16);
             DataOutputStream out = new DataOutputStream(new BufferedOutputStream(Files.newOutputStream(para), 1 << 16))) {
            CRC32 crc = new CRC32();
            in.mark(2);
            int marca = in.read() << 8 | in.read();
            in.reset();
            boolean programa = marca == 0x4D5A || marca == 0x7F45; // .exe/.dll ou ELF
            cabecalho(out, programa ? PROGRAMA : COMPRIMIDO, total);
            Modelo m = new Modelo(total);
            int x1 = 0, x2 = -1;
            for (long n = 0; n < total; n += BLOCO) {
                byte[] bloco = in.readNBytes((int) Math.min(BLOCO, total - n));
                if (bloco.length < Math.min(BLOCO, total - n)) throw new EOFException();
                crc.update(bloco);
                if (programa) saltos(bloco, (int) n, 1);
                for (int k = 0; k < bloco.length; k++) {
                    if ((k & 8191) == 0) progresso.avisar(n + k, total);
                    int c = bloco[k] & 255;
                    for (int i = 7; i >= 0; i--) {
                        int bit = c >> i & 1;
                        int meio = meio(x1, x2, m.p);
                        if (bit == 1) x2 = meio; else x1 = meio + 1;
                        m.aprender(bit);
                        while (((x1 ^ x2) & 0xff000000) == 0) {
                            out.write(x2 >>> 24);
                            x1 <<= 8;
                            x2 = x2 << 8 | 255;
                        }
                    }
                }
            }
            out.writeInt(x1);
            out.writeInt((int) crc.getValue());
        }
        // Dados que ja vinham comprimidos (ou aleatorios) nao encolhem: guarda como esta.
        if (Files.size(para) > total + 17) {
            try (DataOutputStream out = new DataOutputStream(new BufferedOutputStream(Files.newOutputStream(para), 1 << 16));
                 InputStream in = Files.newInputStream(de)) {
                cabecalho(out, GUARDADO, total);
                out.writeInt(copiar(in, out, total));
            }
        }
    }

    static void descompactar(Path de, Path para, Progresso progresso) throws IOException {
        try (DataInputStream in = new DataInputStream(new BufferedInputStream(Files.newInputStream(de), 1 << 16));
             OutputStream out = new BufferedOutputStream(Files.newOutputStream(para), 1 << 16)) {
            if (!Arrays.equals(in.readNBytes(4), MAGICA)) throw new Corrompido();
            int modo = in.readByte();
            long total = in.readLong();
            if (total < 0 || modo < GUARDADO || modo > PROGRAMA) throw new Corrompido();
            if (modo == GUARDADO) {
                if (copiar(in, out, total) != in.readInt()) throw new Corrompido();
                return;
            }
            CRC32 crc = new CRC32();
            Modelo m = new Modelo(total);
            int x1 = 0, x2 = -1, x = in.readInt();
            for (long n = 0; n < total; n += BLOCO) {
                byte[] bloco = new byte[(int) Math.min(BLOCO, total - n)];
                for (int k = 0; k < bloco.length; k++) {
                    if ((k & 8191) == 0) progresso.avisar(n + k, total);
                    int c = 0;
                    for (int i = 0; i < 8; i++) {
                        int meio = meio(x1, x2, m.p);
                        int bit = Integer.compareUnsigned(x, meio) <= 0 ? 1 : 0;
                        if (bit == 1) x2 = meio; else x1 = meio + 1;
                        c += c + bit;
                        m.aprender(bit);
                        while (((x1 ^ x2) & 0xff000000) == 0) {
                            x1 <<= 8;
                            x2 = x2 << 8 | 255;
                            x = x << 8 | in.readUnsignedByte();
                        }
                    }
                    bloco[k] = (byte) c;
                }
                if (modo == PROGRAMA) saltos(bloco, (int) n, -1);
                crc.update(bloco);
                out.write(bloco);
            }
            if ((int) crc.getValue() != in.readInt()) throw new Corrompido();
        } catch (EOFException e) {
            throw new Corrompido();
        }
    }

    static void cabecalho(DataOutputStream out, int modo, long total) throws IOException {
        out.write(MAGICA);
        out.writeByte(modo);
        out.writeLong(total);
    }

    /** Copia exatamente {@code total} bytes e devolve o CRC32 deles. */
    static int copiar(InputStream in, OutputStream out, long total) throws IOException {
        CRC32 crc = new CRC32();
        byte[] b = new byte[1 << 16];
        for (long falta = total; falta > 0; ) {
            int n = in.read(b, 0, (int) Math.min(b.length, falta));
            if (n < 0) throw new EOFException();
            out.write(b, 0, n);
            crc.update(b, 0, n);
            falta -= n;
        }
        return (int) crc.getValue();
    }

    /**
     * Em programas x86, troca o destino relativo dos CALL/JMP pelo absoluto (sinal 1) ou desfaz (-1).
     * Chamadas para a mesma funcao ficam iguais e comprimem melhor.
     */
    static void saltos(byte[] b, int inicio, int sinal) {
        for (int i = 0; i + 4 < b.length; i++) {
            if ((b[i] & 0xFE) != 0xE8 || b[i + 4] != 0 && b[i + 4] != -1) continue;
            int v = (b[i + 1] & 255 | (b[i + 2] & 255) << 8 | (b[i + 3] & 255) << 16) + sinal * (inicio + i);
            b[i + 1] = (byte) v;
            b[i + 2] = (byte) (v >> 8);
            b[i + 3] = (byte) (v >> 16);
            i += 4;
        }
    }

    /** Divide o intervalo [x1,x2] (sem sinal) conforme a chance p/65536 de o bit ser 1. */
    static int meio(int x1, int x2, int p) {
        long faixa = (x2 & 0xffffffffL) - (x1 & 0xffffffffL);
        return x1 + (int) (faixa * p >>> 16);
    }

    // -------------------------------------------------------------- modelo

    /**
     * Preve o proximo bit misturando varios contextos com pesos que aprendem ("context mixing", familia PAQ).
     * So usa contas inteiras e StrictMath: compactar e descompactar tem de dar o mesmo resultado em qualquer PC.
     */
    static class Modelo {
        static final int N = 11;                    // contextos com historico
        static final int M = 2;                     // buscadores de repeticao
        static final int[] MINIMO = {5, 12};        // bytes iguais para comecar uma repeticao
        static final int E = N * 3 + M * 2 + 2 + 7 & ~7; // entradas do misturador, multiplo de 8 para o Java vetorizar
        static final int S = 5;                     // conjuntos de pesos
        static final int LIM = 2840;                // ln(chance)*256 no limite de 16 bits

        static final short[] LOGIT = new short[65536];
        static final int[] CHANCE = new int[6144];
        static final int[] DIV = new int[1024];
        static final byte[] PROX = new byte[512];   // historico (n0,n1) -> historico apos bit 0/1
        static final int[] INICIAL = new int[256];

        static {
            for (int i = 0; i < 65536; i++) {
                double q = (i + 0.5) / 65536;
                LOGIT[i] = (short) Math.max(-LIM, Math.min(LIM, Math.round((float) (StrictMath.log(q / (1 - q)) * 256))));
            }
            for (int i = 0; i < 6144; i++) {
                double q = 1 / (1 + StrictMath.exp(-(i - 3072) / 256.0));
                CHANCE[i] = (int) Math.max(1, Math.min(65535, Math.round(q * 65536)));
            }
            for (int i = 0; i < 1024; i++) DIV[i] = (int) (65536 / (i + 1.6));
            montarEstados();
        }

        // Tabela de historicos do ZPAQ (Matt Mahoney, dominio publico).
        static int quantos(int n0, int n1) {
            int[] lim = {20, 48, 15, 8, 6, 5};
            if (n0 < n1) { int t = n0; n0 = n1; n1 = t; }
            if (n1 < 0 || n1 >= 6 || n0 > lim[n1]) return 0;
            return 1 + (n1 > 0 && n0 + n1 <= 17 ? 1 : 0);
        }

        static int desconto(int n) {
            int r = 0;
            for (int l : new int[]{1, 2, 3, 4, 5, 7, 8}) if (n >= l) r++;
            return r;
        }

        /** Atualiza {contagem do bit visto, contagem do outro}. */
        static int[] seguinte(int n0, int n1, int bit) {
            if (n0 < n1) {
                int[] r = seguinte(n1, n0, 1 - bit);
                return new int[]{r[1], r[0]};
            }
            if (bit == 1) { n1++; n0 = desconto(n0); } else { n0++; n1 = desconto(n1); }
            while (quantos(n0, n1) == 0) {
                if (n1 < 2) n0--;
                else { n0 = (n0 * (n1 - 1) + n1 / 2) / n1; n1--; }
            }
            return new int[]{n0, n1};
        }

        static void montarEstados() {
            int[][][] num = new int[50][50][2];
            int estado = 0;
            for (int i = 0; i < 50; i++)
                for (int n1 = 0; n1 <= i; n1++) {
                    int n = quantos(i - n1, n1);
                    if (n > 0) {
                        num[i - n1][n1][0] = estado;
                        num[i - n1][n1][1] = estado + n - 1;
                        estado += n;
                    }
                }
            for (int n0 = 0; n0 < 50; n0++)
                for (int n1 = 0; n1 < 50; n1++)
                    for (int y = 0; y < quantos(n0, n1); y++) {
                        int s = num[n0][n1][y];
                        for (int bit = 0; bit < 2; bit++) {
                            int[] r = seguinte(n0, n1, bit);
                            PROX[s * 2 + bit] = (byte) num[r[0]][r[1]][bit];
                        }
                        INICIAL[s] = (int) ((n1 * 2L + 1) * (1L << 22) / (n0 * 2 + n1 * 2 + 2)) << 10;
                    }
        }

        int p = 32768;                              // chance (0..65535) de o proximo bit ser 1

        int c0 = 1, bits = 0, c4 = 0, c8 = 0, pos = 0;
        int palavra = 0, anterior = 0;
        final byte[] buf;
        final int mBuf;

        final byte[] tab;                           // linhas de 16 bytes: verificacao + 15 historicos
        final int mTab;
        final int[] ctx = new int[N], base = new int[N], onde = new int[N];
        final int[] mapa = new int[N * 256], iMapa = new int[N];

        final int[] ult;                            // por contexto: verificacao (16) | vezes seguidas (8) | ultimo byte (8)
        final int mUlt;
        final int[] ondeUlt = new int[N], iUlt = new int[N];
        final int[] mapaUlt = new int[N * 512];

        final int[][] ht = new int[M][];
        final int mHt;
        final int[] ptr = new int[M], len = new int[M], erros = new int[M], esperado = new int[M];
        final int[] mapaRep = new int[M * 65536], iRep = new int[M];

        final int[] ordem0 = new int[256];
        final int[] x = new int[E];
        final int[][] peso = new int[S][];
        final int[] sel = new int[S], pS = new int[S], xS = new int[S];
        final int[] pesoFinal = new int[256 * S];
        int pMix = 32768;

        final int[] sse1 = new int[65536 * 33], sse2 = new int[65536 * 33];
        int i1, i2;

        Modelo(long total) {
            // O tamanho das tabelas sai do tamanho do arquivo, igual na ida e na volta.
            mBuf = potencia(total, 16, 28) - 1;
            buf = new byte[mBuf + 1];
            mTab = potencia(total * 128, 20, 29) - 1;
            tab = new byte[mTab + 1];
            mUlt = potencia(total * 8, 16, 26) - 1;
            ult = new int[mUlt + 1];
            Arrays.fill(mapaUlt, 1 << 31);
            mHt = potencia(total, 14, 24) - 1;
            for (int i = 0; i < M; i++) ht[i] = new int[mHt + 1];
            for (int i = 0; i < N; i++) System.arraycopy(INICIAL, 0, mapa, i * 256, 256);
            Arrays.fill(mapaRep, 1 << 31);
            Arrays.fill(ordem0, 1 << 31);
            int[] tam = {256, 256 * 3, 256, 2048, 1024};
            for (int i = 0; i < S; i++) {
                peso[i] = new int[tam[i] * E];
                Arrays.fill(peso[i], 65536 / 10);
            }
            Arrays.fill(pesoFinal, 65536 / S);
            for (int i = 0; i < 65536; i++)
                for (int j = 0; j < 33; j++)
                    sse1[i * 33 + j] = sse2[i * 33 + j] = CHANCE[Math.max(0, Math.min(6143, (j - 16) * 178 + 3072))] << 6;
            contextos();
            prever();
        }

        static int potencia(long n, int min, int max) {
            int b = min;
            while (b < max && 1L << b < n) b++;
            return 1 << b;
        }

        static int hash(int a, int b) {
            int h = a * 0x2F0B4C47 + b * 0x9E3779B1 + 0x7F4A7C15;
            h = (h ^ h >>> 15) * 0x85EBCA6B;
            return h ^ h >>> 13;
        }

        /** Acha a linha do contexto; se nao existe, toma a de menor historico entre 3 vizinhas. */
        int linhaDe(int h) {
            byte v = (byte) (h >>> 24);
            int a = h * 16 & mTab;
            if (tab[a] == v) return a;
            int b = a ^ 16;
            if (tab[b] == v) return b;
            int c = a ^ 32;
            if (tab[c] == v) return c;
            int pa = tab[a + 1] & 255, pb = tab[b + 1] & 255, pc = tab[c + 1] & 255;
            int r = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
            Arrays.fill(tab, r, r + 16, (byte) 0);
            tab[r] = v;
            return r;
        }

        void contextos() {
            int c1 = c4 & 255;
            int i = 0;
            ctx[i++] = c4 & 0xffff;
            ctx[i++] = c4 & 0xffffff;
            ctx[i++] = c4;
            ctx[i++] = hash(c4, c8 & 0xffff);
            ctx[i++] = hash(c4, c8);
            ctx[i++] = hash(palavra, c1);
            ctx[i++] = hash(palavra, anterior);
            ctx[i++] = c4 & 0x00ffff00;
            ctx[i++] = c4 & 0xff00ff00;
            ctx[i++] = c4 & 0x00f0f0ff;
            ctx[i++] = hash(c4 & 0xffff0000, 1);
            for (i = 0; i < N; i++) {
                ctx[i] = hash(ctx[i], i + 1);
                base[i] = linhaDe(ctx[i]);
                int o = ondeUlt[i] = ctx[i] * 0x2F0B4C47 >>> 5 & mUlt;
                if (ult[o] >>> 16 != ctx[i] >>> 16) ult[o] = ctx[i] & 0xffff0000;
            }
        }

        void repeticoes(int c) {
            for (int k = 0; k < M; k++) {
                if (len[k] > 0 || ptr[k] != 0) {
                    boolean certo = (buf[ptr[k] & mBuf] & 255) == c;
                    len[k] = certo ? Math.min(len[k] + 1, 65535) : 0;
                    erros[k] = (erros[k] << 1 | (certo ? 0 : 1)) & 7;
                    ptr[k]++;
                }
                int h = 0;
                for (int j = 1; j <= MINIMO[k]; j++) h = (h + (buf[pos - j & mBuf] & 255) + 1) * 0x2F0B4C47;
                h = (h ^ h >>> 15) & mHt;
                if (len[k] < MINIMO[k]) {
                    int q = ht[k][h], l = 0;
                    if (q != 0) while (l < 400 && buf[q - 1 - l & mBuf] == buf[pos - 1 - l & mBuf]) l++;
                    if (l >= MINIMO[k]) {
                        ptr[k] = q;
                        len[k] = l;
                        erros[k] = 0;
                    } else if (erros[k] == 7) {
                        ptr[k] = len[k] = 0;
                    }
                }
                ht[k][h] = pos;
                esperado[k] = ptr[k] != 0 ? buf[ptr[k] & mBuf] & 255 | 256 : 0;
            }
        }

        static int faixa(int l) {
            return l < 16 ? l : l < 32 ? 16 + (l - 16 >> 2) : Math.min(31, 15 + (32 - Integer.numberOfLeadingZeros(l)));
        }

        static int perto(int[] t, int i, int bit, int limite) {
            int v = t[i], n = v & 1023, q = v >>> 10;
            q += (int) ((long) ((bit << 22) - q) * DIV[n] >> 16);
            return Math.max(0, Math.min((1 << 22) - 1, q)) << 10 | (n < limite ? n + 1 : n);
        }

        void prever() {
            int e = 0, no = bits < 4 ? c0 : c0 & (1 << bits - 4) - 1 | 1 << bits - 4;
            int sabidos = 0;
            for (int i = 0; i < N; i++) {
                int s = tab[onde[i] = base[i] + no] & 255;
                int q = mapa[iMapa[i] = i << 8 | s] >>> 16;
                if (s == 0) {
                    x[e++] = 0;
                    x[e++] = 0;
                } else {
                    if (i < 5) sabidos = i + 1;
                    x[e++] = LOGIT[q];
                    x[e++] = q - 32768 >> 5;
                }
                int u = ult[ondeUlt[i]], vezes = u >>> 8 & 255;
                if (vezes > 0 && (u & 255 | 256) >>> 8 - bits == c0) {
                    iUlt[i] = i << 9 | faixa(vezes) << 4 | bits << 1 | u >> 7 - bits & 1;
                    x[e++] = LOGIT[mapaUlt[iUlt[i]] >>> 16];
                } else {
                    iUlt[i] = -1;
                    x[e++] = 0;
                }
            }
            for (int k = 0; k < M; k++) {
                if (esperado[k] != 0 && esperado[k] >>> 8 - bits == c0) {
                    int bit = esperado[k] >> 7 - bits & 1;
                    int i = iRep[k] = k << 16 | faixa(len[k]) << 4 | erros[k] << 1 | bit;
                    int q = mapaRep[i] >>> 16;
                    x[e++] = LOGIT[q];
                    x[e++] = q - 32768 >> 4;
                } else {
                    iRep[k] = -1;
                    x[e++] = 0;
                    x[e++] = 0;
                }
            }
            x[e++] = LOGIT[ordem0[c0] >>> 16];
            x[e] = 256;

            int rep = iRep[1] >= 0 ? 1 : 0;
            int alvo = iRep[rep] >= 0 ? esperado[rep] & 255 : 0;
            sel[0] = c0;
            sel[1] = (c4 & 255) + 256 * (bits == 0 ? 0 : bits < 4 ? 1 : 2);
            sel[2] = c4 >>> 8 & 255;
            sel[3] = (iRep[rep] >= 0 ? 1 + faixa(len[rep]) : 0) * 8 + sabidos;
            sel[4] = iRep[rep] >= 0 ? 256 + alvo : bits;
            int soma = 0;
            for (int s = 0; s < S; s++) {
                int d = produto(x, peso[s], sel[s] * E) >> 16;
                d = Math.max(-LIM, Math.min(LIM, d));
                xS[s] = d;
                pS[s] = CHANCE[d + 3072];
                soma += (int) ((long) d * pesoFinal[c0 * S + s] >> 8);
            }
            int st = Math.max(-LIM, Math.min(LIM, soma >> 8));
            pMix = CHANCE[st + 3072];

            int pos33 = (st + 2848) * 23, j = pos33 >> 12, w = pos33 & 4095;
            int a = (c0 | (c4 & 255) << 8) * 33 + j;
            int b = ((hash(c4 & 0xffffff, 77) & 0xffff) ^ c0 * 0x101 & 0xffff) * 33 + j;
            int q1 = (int) ((long) sse1[a] * (4096 - w) + (long) sse1[a + 1] * w >> 18);
            int q2 = (int) ((long) sse2[b] * (4096 - w) + (long) sse2[b + 1] * w >> 18);
            i1 = w < 2048 ? a : a + 1;
            i2 = w < 2048 ? b : b + 1;
            p = Math.max(1, Math.min(65535, pMix * 2 + q1 + q2 + 2 >> 2));
        }

        static int produto(int[] x, int[] w, int o) {
            int s = 0;
            for (int i = 0; i < E; i++) s += x[i] * w[o + i];
            return s;
        }

        static void treinar(int[] x, int[] w, int o, int erro) {
            for (int i = 0; i < E; i++) w[o + i] += x[i] * erro + 0x2000 >> 14;
        }

        void aprender(int bit) {
            for (int i = 0; i < N; i++) {
                int o = onde[i];
                tab[o] = PROX[(tab[o] & 255) << 1 | bit];
                mapa[iMapa[i]] = perto(mapa, iMapa[i], bit, 1023);
                if (iUlt[i] >= 0) mapaUlt[iUlt[i]] = perto(mapaUlt, iUlt[i], bit, 1023);
            }
            for (int k = 0; k < M; k++) if (iRep[k] >= 0) mapaRep[iRep[k]] = perto(mapaRep, iRep[k], bit, 1023);
            ordem0[c0] = perto(ordem0, c0, bit, 255);
            int alvo = bit << 16, taxa = pos >= 0 && pos < 1 << 18 ? 20 - (pos >> 15) : 12; // aprende rapido no comeco
            for (int s = 0; s < S; s++) treinar(x, peso[s], sel[s] * E, (alvo - pS[s]) * taxa >> 6);
            int ef = alvo - pMix;
            for (int s = 0; s < S; s++) pesoFinal[c0 * S + s] += xS[s] * (ef >> 4) + 0x4000 >> 15;
            sse1[i1] += ((bit << 22) - bit - sse1[i1]) >> 6;
            sse2[i2] += ((bit << 22) - bit - sse2[i2]) >> 6;

            c0 = c0 << 1 | bit;
            if (++bits == 8) {
                int c = c0 & 255;
                c0 = 1;
                bits = 0;
                buf[pos & mBuf] = (byte) c;
                pos++;
                c8 = c8 << 8 | c4 >>> 24;
                c4 = c4 << 8 | c;
                int l = c >= 'A' && c <= 'Z' ? c + 32 : c;
                if (l >= 'a' && l <= 'z' || c >= 128) palavra = hash(palavra, l);
                else if (palavra != 0) { anterior = palavra; palavra = 0; }
                for (int i = 0; i < N; i++) {
                    int u = ult[ondeUlt[i]], vezes = u >>> 8 & 255;
                    vezes = vezes > 0 && (u & 255) == c ? Math.min(vezes + 1, 255) : 1;
                    ult[ondeUlt[i]] = u & 0xffff0000 | vezes << 8 | c;
                }
                repeticoes(c);
                contextos();
            } else if (bits == 4) {
                for (int i = 0; i < N; i++) base[i] = linhaDe(hash(ctx[i], c0));
            }
            prever();
        }
    }

    // --------------------------------------------------------------- teste

    static void testar(String[] arquivos) throws IOException {
        List<byte[]> casos = new ArrayList<>();
        for (String a : arquivos) casos.add(Files.readAllBytes(Paths.get(a)));
        if (arquivos.length == 0) {
            Random r = new Random(1);
            byte[] sorte = new byte[300_000], zeros = new byte[1_000_000];
            r.nextBytes(sorte);
            casos.addAll(Arrays.asList(new byte[0], new byte[]{42}, sorte, zeros,
                    "o rato roeu a roupa do rei de Roma. ".repeat(5000).getBytes(StandardCharsets.UTF_8)));
        }
        Path a = Files.createTempFile("ultra", null), b = Files.createTempFile("ultra", null), c = Files.createTempFile("ultra", null);
        try {
            for (byte[] caso : casos) {
                Files.write(a, caso);
                long t0 = System.nanoTime();
                compactar(a, b, (f, t) -> { });
                long t1 = System.nanoTime();
                descompactar(b, c, (f, t) -> { });
                if (!Arrays.equals(caso, Files.readAllBytes(c))) throw new AssertionError("voltou diferente");
                if (Files.size(b) > caso.length + 17) throw new AssertionError("cresceu demais");
                System.out.printf("ok %,d -> %,d (%.1f s ida, %.1f s volta)%n", caso.length, Files.size(b),
                        (t1 - t0) / 1e9, (System.nanoTime() - t1) / 1e9);
                if (caso.length > 0) {
                    byte[] ruim = Files.readAllBytes(b);
                    ruim[ruim.length - 5] ^= 0x55;
                    Files.write(b, Arrays.copyOf(ruim, ruim.length - 1));
                    try {
                        descompactar(b, c, (f, t) -> { });
                        throw new AssertionError("aceitou arquivo estragado");
                    } catch (Corrompido esperado) { /* certo */ }
                }
            }
        } finally {
            for (Path f : new Path[]{a, b, c}) Files.deleteIfExists(f);
        }
        System.out.println("Tudo certo.");
    }
}
