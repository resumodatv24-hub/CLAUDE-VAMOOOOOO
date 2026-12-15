--!strict
-- Conteúdo secreto (respostas, dicas, páginas trancadas).
-- Fica em ServerStorage.PedraFunda.Conteudo: o cliente nunca recebe isto antes da hora.

local C = {}

-- página trancada -> capítulo que ela abre
C.CAPITULO = { painel = 2, moderacao = 3, album = 4, transmissao = 5, fim = 5 }
-- página -> página que precisa estar aberta antes
C.REQUER = { painel = nil, moderacao = "painel", album = "moderacao", transmissao = "album", fim = "transmissao" }

-- respostas já normalizadas (minúsculas, sem acento, só letras e números)
C.RESPOSTAS = {
	painel = { usuario = "lucio", senha = "madrugadafunda" },
	moderacao = "celeste",
	album = "sino",
	transmissao = "987",
	fim = "lucio", -- basta conter "lucio"
}

-- pistas: capítulo, página que precisa estar aberta e o texto anotado no diário
C.PISTAS = {
	["c1-sobre"] = { ch = 1, nota = "Texto escondido (branco no branco) no quadro “Sobre a Rádio”: “ela ainda fala às 3:17. o lúcio deixou um bilhete no código desta página.”" },
	["c1-codigo"] = { ch = 1, nota = "Bilhete no código-fonte da página inicial: “painel do locutor -> usuario: lucio / senha: o nome do meu programa, tudo junto, minusculo, sem acento”. E também: “nao sintonize depois das 3.”" },
	["c1-mural"] = { ch = 1, nota = "No Mural, ouvintes contam que às 3h17 a música para e entra uma voz de mulher lendo nomes. Uma ouvinte lembra de Pedra Funda Velha, a cidade que ficou debaixo da represa, e do sino que se ouve lá de baixo." },
	["c2-tiao"] = { ch = 2, requer = "painel", nota = "Recado do Tião (técnico) no painel: a interferência não é do transmissor. Aparece só entre 3h17 e 3h31 e “vem de baixo”, do lado da represa." },
	["c2-transc"] = { ch = 2, requer = "painel", nota = "Transcrição automática da gravação das 3h17 (saiu ao contrário): “?odnivuo átse méugla .etselec é emon uem .uocif meuq ed semon so rel uov .odnibus átse augá a .adnuf ardep ed aiuqórap ad oidár a é iuqa”" },
	["c2-notas"] = { ch = 2, requer = "painel", nota = "notas_lucio.txt: a transcrição sai AO CONTRÁRIO (ler do fim pro começo). Lúcio trocou a senha da moderação do Mural para o nome da mulher da gravação. O link da moderação está escondido no PONTO FINAL das regras do Mural." },
	["c3-bin"] = { ch = 3, requer = "moderacao", nota = "Recado apagado das 3h17 (sem autor, IP 000.000.000.000), em binário: 01110011 01101001 01101110 01101111" },
	["c3-lucio"] = { ch = 3, requer = "moderacao", nota = "Última mensagem do Lúcio (14/08/2006, 03:12), apagada pelo Tião: “Ela disse meu nome. Não como quem chama. Como quem lê uma lista.”" },
	["c3-album"] = { ch = 3, requer = "moderacao", nota = "Nota do Tião na moderação: ele trancou o álbum de 1987 na Galeria. A senha é “a coisa que ainda toca lá embaixo”." },
	["c4-verso"] = { ch = 4, requer = "album", nota = "Verso da foto de Celeste Arruda (1987): “pra enxergar no escuro, dá três passos pra trás.”" },
	["c4-brilho"] = { ch = 4, requer = "album", nota = "Com o brilho no máximo, as sombras da escadaria da igreja mostram uma frase: “VLQWRQLCH QRYHQWD H RLWR SRQWR VHWH”" },
	["c5-nomes"] = { ch = 5, requer = "transmissao", nota = "A voz das 3h17 leu treze nomes, nesta ordem: Francisco Bortolato, Ana Bortolato, Laurinda Sales, Tobias Sales, Alzira Menezes, Osvaldo Pires, Luzia da Conceição, Orlando Ribas, Celeste Arruda, Ubirajara Lemos, Teresa Lemos, Olímpio Garcia, Rosa Garcia. Depois, um espaço vazio: “faltou um. quem é o último que me ouviu?”" },
}

C.DICAS = {
	[2] = "Abra a <b>gravacao_0317_noite12.wav</b> e leia a transcrição <b>de trás para frente</b> (do último caractere para o primeiro): ela diz o nome da mulher. Depois, no <b>Mural de Recados</b>, toque no <b>ponto final</b> da frase das regras: ele é um link escondido para a moderação. A senha é o nome dela.",
	[3] = "O recado apagado das 3h17 está em <b>binário</b>: cada grupo de 8 dígitos é uma letra no código ASCII. Por exemplo, 01110011 = 115 = <b>s</b>; 01101001 = 105 = <b>i</b>. Junte as quatro letras. A nota do Tião confirma: é “a coisa que ainda toca lá embaixo”. Use a palavra no álbum trancado da <b>Galeria de Fotos</b>.",
	[4] = "Toque em <b>Ver o verso</b> na foto da Celeste: “três passos pra trás” quer dizer voltar <b>3 letras</b> no alfabeto (cifra de César). Depois abra a foto da <b>igreja</b> e leve o <b>Brilho</b> ao máximo: aparece uma frase na escadaria. Troque cada letra pela que vem 3 posições antes (D→A, H→E, V→S, C→Z). A frase é uma frequência: use no <b>Ouça ao Vivo</b> ou no rádio da mesa.",
	[5] = "Escreva só a <b>primeira letra de cada nome</b>, na ordem em que a voz leu. As treze iniciais formam uma frase de três palavras que diz quem está faltando. O nome dele está em todo o site (rodapé, programação, mural).",
}

-- ===================================================================== páginas trancadas
C.PAGINAS = {}

C.PAGINAS.painel = {
	tema = "win",
	titulo = "Painel do Locutor — lucio",
	fonte = [[<!-- painel do locutor v1.2 - feito pelo tiao em 2004 -->
<!-- tiao: lucio, para de deixar senha em comentario. qualquer um le isso. -->
<frameset rows="30,*"> ... </frameset>]],
	pistasAoAbrir = { "c2-tiao" },
	blocos = {
		{ "p", "Bem-vindo, <b>Lúcio Marçal</b>. Último acesso: 14/08/2006 às 03:09." },
		{ "caixa", "Recados da equipe (3)", {
			{ "p", "<b>De: Tião (técnico)</b> — 13/08 18:02\nLúcio, já falei: não é o transmissor. Troquei válvula, troquei cabo, mudei a antena de lugar. A interferência só aparece entre 3h17 e 3h31 e vem de baixo, do lado da represa. Rádio não pega sinal de dentro d'água. Não devia pegar.", estilo = "afundado" },
			{ "p", "<b>De: Cida</b> — 12/08 09:40\nLu, os ouvintes estão assustados. Para de comentar no ar sobre a “mulher dos nomes”, por favor. Beijo.", estilo = "afundado" },
			{ "p", "<b>De: Zé Carlos</b> — 10/08 05:01\nCheguei pra abrir o estúdio e você estava dormindo em cima da mesa de som, de fone, tocando só chiado. Vai pra casa, rapaz.", estilo = "afundado" },
		} },
		{ "caixa", "Meus arquivos", { { "widget", "arquivos" } } },
	},
	arquivos = {
		vinheta = "“Madrugada Funda... com Lúcio Marçal... a companhia de quem não dorme.”",
		gravacao = "?odnivuo átse méugla .etselec é emon uem .uocif meuq ed semon so rel uov .odnibus átse augá a .adnuf ardep ed aiuqórap ad oidár a é iuqa",
		notas = [=[NOTAS - MADRUGADA FUNDA
=======================

noite 1 (03/08): 3h17. a musica parou sozinha. chiado.
  depois uma voz de mulher, longe, como se falasse de
  dentro de um balde d'agua.

noite 3: ela sempre comeca do mesmo jeito: "aqui e a radio
  da paroquia". a cidade nova nunca teve radio da paroquia.

noite 5: ela le nomes. devagar. treze nomes.
  e para, como se faltasse um.

noite 7: ningu▒m na ci▒ade nova tem esses n▒mes. o cart▒rio
  n▒o acha nenh▒m. a lista de realocacao de 87 tamb▒m n▒o.

noite 9: o programa de transcricao (VozTexto) sai tudo AO
  CONTRARIO. igual fita rodando pra tras. tem que ler do
  fim pro comeco.

noite 12: ela falou quem ela e. ▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒
  troquei a senha da moderacao do mural pro nome dela,
  assim o tiao para de apagar os recados sem eu ver.
  o tiao escondeu o link da moderacao no PONTO FINAL das
  regras do mural. ninguem clica num ponto.

noite 13: ela disse ▒▒▒ ▒▒▒▒.
  ▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒
  [ERRO: setor 0x0317 ilegivel]]=],
	},
}

C.PAGINAS.moderacao = {
	tema = "forum",
	titulo = "Mural de Recados › Moderação",
	fonte = [[<!-- modulo de moderacao - mural v2 - tiao -->
<!-- lembrete: o lucio mudou a senha da moderacao. nao sei pra que. - tiao -->
<table class="apagados"> ... </table>]],
	pistasAoAbrir = { "c3-bin", "c3-lucio", "c3-album" },
	blocos = {
		{ "p", "Logado como <b>lucio</b>" },
		{ "link", "mural", "‹ voltar ao mural" },
		{ "h1", "Recados apagados (6)" },
		{ "mod", "<b>14/08/2006 03:17</b> · Autor: <i>(vazio)</i> · IP: 000.000.000.000", "01110011 01101001 01101110 01101111", "Motivo: mensagem em código / spam · apagado por <b>tiao</b> em 14/08 07:40", bin = true },
		{ "mod", "<b>14/08/2006 03:12</b> · Autor: Lúcio Marçal · IP: 200.164.87.9", "Ela disse meu nome. Não como quem chama. Como quem lê uma lista.", "Motivo: pra não assustar ninguém · apagado por <b>tiao</b> em 14/08 07:41" },
		{ "mod", "<b>11/08/2006 22:05</b> · Autor: Neusa (Bairro Novo)", "A Celeste Arruda era a moça que lia os avisos na rádio da paróquia, lá na cidade velha. Minha mãe estudou com ela. Ela não saiu na noite em que fecharam a represa.", "Motivo: assunto da cidade velha · apagado por <b>tiao</b>" },
		{ "mod", "<b>09/08/2006 16:48</b> · Autor: Família Bortolato", "Os nomes dos nossos avós, Francisco e Ana, não estão na lista oficial de realocação de 1987. A companhia disse que todo mundo saiu. Então pra onde eles foram?", "Motivo: assunto da cidade velha · apagado por <b>tiao</b>" },
		{ "mod", "<b>06/08/2006 03:40</b> · Autor: Josué", "Fui no mirante de madrugada. O sino tocou lá embaixo, debaixo d'água. Eu juro.", "Motivo: boato · apagado por <b>tiao</b>" },
		{ "mod", "<b>01/08/2006 09:15</b> · Nota da moderação · <b>tiao</b>", "Apaguei tudo que fala da cidade velha. Tranquei o álbum de 1987 na Galeria: a senha é a coisa que ainda toca lá embaixo, o Lúcio sabe. Ninguém precisa ver aquelas fotos.", "", estilo = "nota" },
	},
}

local function pessoa(x: number, base: number, h: number, cor: number)
	return {
		{ x - h * 0.06, base - h, h * 0.12, h * 0.16, cor, forma = "circ" },
		{ x - h * 0.13, base - h * 0.84, h * 0.26, h * 0.42, cor },
		{ x - h * 0.1, base - h * 0.44, h * 0.08, h * 0.44, cor },
		{ x + h * 0.02, base - h * 0.44, h * 0.08, h * 0.44, cor },
	}
end
local function juntar(...: any)
	local out = {}
	for _, lista in { ... } do
		for _, f in lista do
			table.insert(out, f)
		end
	end
	return out
end
local function igreja(cx: number, base: number, s: number, cor: number, janela: number)
	return {
		{ cx - 0.12 * s, base - 0.3 * s, 0.24 * s, 0.3 * s, cor },
		{ cx - 0.085 * s, base - 0.4 * s, 0.17 * s, 0.17 * s, cor, rot = 45 },
		{ cx - 0.045 * s, base - 0.6 * s, 0.09 * s, 0.3 * s, cor - 6 },
		{ cx - 0.045 * s, base - 0.68 * s, 0.09 * s, 0.09 * s, cor - 6, rot = 45 },
		{ cx - 0.004 * s, base - 0.78 * s, 0.008 * s, 0.08 * s, cor - 6 },
		{ cx - 0.02 * s, base - 0.76 * s, 0.04 * s, 0.008 * s, cor - 6 },
		{ cx - 0.025 * s, base - 0.53 * s, 0.05 * s, 0.07 * s, janela },
		{ cx - 0.015 * s, base - 0.52 * s, 0.03 * s, 0.045 * s, cor - 20, forma = "circ" },
		{ cx - 0.035 * s, base - 0.14 * s, 0.07 * s, 0.14 * s, cor - 25 },
		{ cx - 0.1 * s, base - 0.24 * s, 0.03 * s, 0.07 * s, janela - 40 },
		{ cx + 0.07 * s, base - 0.24 * s, 0.03 * s, 0.07 * s, janela - 40 },
	}
end

C.PAGINAS.album = {
	tema = "foto",
	titulo = "FotoVisor 98 — Pedra Funda Velha (1987)",
	fonte = [[<!-- album privado - pedra funda velha - fotos doadas por ouvintes -->
<!-- tiao: tem coisa escrita no escuro da foto da igreja. nao mexe. -->
<applet code="FotoVisor98.class" width="640" height="520"></applet>]],
	blocos = { { "widget", "fotovisor" } },
	fotos = {
		{
			legenda = "Praça da Matriz, festa de julho de 1987.",
			verso = "Última festa na praça. Ninguém sabia.",
			formas = juntar({ { 0, 0, 1, 1, 195 }, { -0.1, 0.38, 0.7, 0.3, 140, forma = "circ" }, { 0.45, 0.36, 0.8, 0.3, 140, forma = "circ" } },
				igreja(0.5, 0.77, 0.75, 95, 170),
				{ { 0.05, 0.58, 0.16, 0.2, 120 }, { 0.06, 0.52, 0.14, 0.14, 80, rot = 45 }, { 0.75, 0.6, 0.18, 0.18, 130 }, { 0.77, 0.54, 0.14, 0.14, 85, rot = 45 },
					{ 0, 0.77, 1, 0.23, 135 }, { 0.22, 0.5, 0.12, 0.17, 70, forma = "circ" }, { 0.275, 0.65, 0.01, 0.13, 70 }, { 0.62, 0.5, 0.12, 0.17, 70, forma = "circ" }, { 0.675, 0.65, 0.01, 0.13, 70 } },
				pessoa(0.18, 0.93, 0.17, 55), pessoa(0.33, 0.91, 0.19, 60), pessoa(0.42, 0.93, 0.17, 65), pessoa(0.6, 0.92, 0.18, 70), pessoa(0.68, 0.93, 0.17, 75), pessoa(0.86, 0.92, 0.19, 80)),
		},
		{
			legenda = "A rádio da paróquia, montada na torre da igreja. Celeste Arruda ao microfone.",
			verso = "Celeste, 24 anos. Ela sempre dizia: “pra enxergar no escuro, dá três passos pra trás.”",
			pista = "c4-verso",
			formas = {
				{ 0, 0, 1, 0.65, 120 }, { 0.06, 0, 0.004, 0.65, 100 }, { 0.12, 0, 0.004, 0.65, 100 }, { 0.18, 0, 0.004, 0.65, 100 }, { 0.24, 0, 0.004, 0.65, 100 },
				{ 0.3, 0, 0.004, 0.65, 100 }, { 0.42, 0, 0.004, 0.65, 100 }, { 0.54, 0, 0.004, 0.65, 100 }, { 0.66, 0, 0.004, 0.65, 100 }, { 0.78, 0, 0.004, 0.65, 100 }, { 0.9, 0, 0.004, 0.65, 100 },
				{ 0, 0.65, 1, 0.35, 80 }, { 0, 0.65, 1, 0.04, 65 },
				{ 0.12, 0.1, 0.013, 0.13, 70 }, { 0.1, 0.14, 0.058, 0.02, 70 },
				{ 0.59, 0.32, 0.31, 0.33, 60 }, { 0.62, 0.39, 0.06, 0.09, 140, forma = "circ" }, { 0.71, 0.39, 0.06, 0.09, 140, forma = "circ" }, { 0.8, 0.39, 0.06, 0.09, 140, forma = "circ" }, { 0.62, 0.54, 0.25, 0.05, 150 },
				{ 0.29, 0.2, 0.15, 0.16, 35, forma = "circ" }, { 0.31, 0.24, 0.1, 0.16, 40, forma = "circ" }, { 0.27, 0.42, 0.18, 0.23, 45 },
				{ 0.475, 0.45, 0.008, 0.2, 30 }, { 0.445, 0.37, 0.05, 0.09, 25 },
			},
		},
		{
			legenda = "Igreja Matriz de Pedra Funda Velha. A torre do sino.",
			verso = "A igreja foi a última a sumir. O sino tocou até as 3h17.",
			pista = "c4-brilho",
			formas = juntar({ { 0, 0, 1, 1, 100 } }, igreja(0.5, 0.85, 1.05, 70, 150),
				{ { 0.08, 0.45, 0.14, 0.2, 45, forma = "circ" }, { 0.145, 0.63, 0.012, 0.22, 45 }, { 0.8, 0.47, 0.13, 0.19, 42, forma = "circ" }, { 0.86, 0.64, 0.012, 0.21, 42 },
					-- a faixa escura da escadaria e a frase escondida (diferença de poucos tons)
					{ 0, 0.85, 1, 0.15, { 11, 9, 7 } },
					{ 0.05, 0.865, 0.9, 0.06, { 16, 13, 10 }, forma = "txt", texto = "VLQWRQLCH QRYHQWD", tam = 1 },
					{ 0.05, 0.925, 0.9, 0.06, { 16, 13, 10 }, forma = "txt", texto = "H RLWR SRQWR VHWH", tam = 1 } }),
			segredo = true,
		},
		{
			legenda = "Comportas da barragem, madrugada de 14/08/1987.",
			verso = "O aviso dizia: as comportas fecham às 6h da manhã. Fecharam às 3h17.",
			formas = {
				{ 0, 0, 1, 1, 50 }, { -0.1, 0.3, 0.7, 0.3, 30, forma = "circ" }, { 0.5, 0.32, 0.7, 0.28, 32, forma = "circ" },
				{ 0, 0.48, 1, 0.28, 95 }, { 0.11, 0.52, 0.07, 0.21, 55 }, { 0.26, 0.52, 0.07, 0.21, 55 }, { 0.41, 0.51, 0.07, 0.21, 55 }, { 0.56, 0.5, 0.07, 0.21, 55 }, { 0.71, 0.5, 0.07, 0.21, 55 }, { 0.86, 0.49, 0.07, 0.21, 55 },
				{ 0, 0.76, 1, 0.24, 45 }, { 0.15, 0.85, 0.2, 0.004, 62 }, { 0.5, 0.9, 0.3, 0.004, 62 },
				{ 0.14, 0.45, 0.018, 0.024, 230, forma = "circ" }, { 0.85, 0.44, 0.018, 0.024, 230, forma = "circ" },
			},
			frio = true,
		},
	},
}

C.PAGINAS.transmissao = {
	tema = "tx",
	titulo = "98,7",
	fonte = "<!-- 98,7 -->\n<!-- isto nao e uma pagina da radio -->",
	blocos = { { "widget", "transmissao" } },
	roteiro = {
		{ "aqui é a rádio da paróquia de pedra funda." },
		{ "a água já passou da escadaria da matriz." },
		{ "a luz acabou. o transmissor ainda funciona na bateria." },
		{ "vou ler os nomes de quem ficou. para que alguém escreva." },
		{ "Francisco Bortolato", nome = true }, { "Ana Bortolato", nome = true }, { "Laurinda Sales", nome = true },
		{ "Tobias Sales", nome = true }, { "Alzira Menezes", nome = true }, { "Osvaldo Pires", nome = true },
		{ "Luzia da Conceição", nome = true }, { "Orlando Ribas", nome = true }, { "Celeste Arruda", nome = true },
		{ "Ubirajara Lemos", nome = true }, { "Teresa Lemos", nome = true }, { "Olímpio Garcia", nome = true },
		{ "Rosa Garcia", nome = true },
		{ "________ ________", vazio = true },
		{ "faltou um. sempre falta um." },
		{ "quem é o último que me ouviu?" },
	},
	roteiro2 = { { "..." }, { "obrigada. agora são catorze." }, { "agora a lista está inteira." }, { "e você?" } },
}

C.PAGINAS.fim = {
	tema = "fim",
	titulo = "A lista dos catorze",
	fonte = "<!-- fim da captura -->",
	blocos = {
		{ "p", "Documento reconstruído a partir das gravações de Lúcio Marçal, dos recados apagados e das fotos de 1987.", estilo = "mono" },
		{ "h1", "O que aconteceu em Pedra Funda" },
		{ "h2", "14 de agosto de 1987" },
		{ "p", "A Companhia Hidrelétrica do Vale avisou que as comportas da nova barragem fechariam às 6h da manhã. A velha Pedra Funda ia ficar debaixo da represa, e todos os moradores já deveriam estar na cidade nova, construída no alto do morro." },
		{ "p", "As comportas fecharam às <b>3h17</b>, quase três horas antes do anunciado, para aproveitar a cheia do rio. O relatório oficial diz: “população 100% realocada. Nenhuma ocorrência.”" },
		{ "p", "Treze pessoas ainda estavam na parte baixa da cidade velha: famílias que esperavam o caminhão da mudança, idosos que não quiseram sair de casa, gente que confiou no horário do aviso." },
		{ "h2", "A voz" },
		{ "p", "Celeste Arruda, 24 anos, lia os avisos na pequena rádio da paróquia, montada na torre da igreja. Naquela noite, quando a água começou a subir, ela ligou o transmissor na bateria e leu, um por um, os nomes de quem ainda estava lá, para que alguém lá em cima escutasse e viesse buscar. Ninguém na cidade nova estava ouvindo aquela frequência de madrugada." },
		{ "p", "O transmissor nunca foi desligado. Desde então, toda noite às 3h17, o sinal volta. Não é um fantasma querendo vingança. É uma lista pedindo para ser escrita." },
		{ "h2", "O locutor" },
		{ "p", "Em 2006, Lúcio Marçal, locutor da madrugada da Rádio Pedra Funda FM, começou a captar a voz na interferência. Gravou, transcreveu, comparou com o cartório e com a lista de realocação. Descobriu que os treze nomes nunca tinham sido registrados em lugar nenhum." },
		{ "p", "Na madrugada de 14 de agosto de 2006, dezenove anos depois, ele foi até o mirante da represa com a lista na mão, para lê-la em voz alta, no mesmo horário, de volta para ela. O carro foi encontrado de manhã com o rádio ligado em 98,7. Lúcio nunca foi encontrado. Desde então, a voz lê catorze nomes." },
		{ "h2", "A lista dos catorze" },
		{ "itens", { "Francisco Bortolato", "Ana Bortolato", "Laurinda Sales", "Tobias Sales", "Alzira Menezes", "Osvaldo Pires", "Luzia da Conceição", "Orlando Ribas", "Celeste Arruda", "Ubirajara Lemos", "Teresa Lemos", "Olímpio Garcia", "Rosa Garcia", "<font color=\"#c8102e\">Lúcio Marçal</font>" }, numerada = true },
		{ "p", "Quem escreveu a lista desta vez: <b>%JOGADOR%</b>", estilo = "mono" },
		{ "p", "<i>“Obrigada por escrever. Agora alguém lembra. Pode desligar.”</i>", estilo = "citacao" },
		{ "p", "Se um dia o seu rádio chiar às 3h17, não tenha medo. É só alguém pedindo para não ser esquecido." },
		{ "widget", "fimBotoes" },
		{ "p", "FIM · A Rádio Pedra Funda FM, a cidade, as pessoas e os acontecimentos desta história são inventados.", estilo = "sutil" },
	},
}

return C
