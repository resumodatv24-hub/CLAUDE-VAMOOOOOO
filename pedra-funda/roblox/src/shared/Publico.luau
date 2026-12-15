--!strict
-- Conteúdo público do site da Rádio Pedra Funda (o que qualquer visitante vê).
-- Fica em ReplicatedStorage.PedraFunda.Publico.
-- Blocos: {"tipo", ...; ch = mínimo capítulo, chmax = máximo, fim = só depois do final, nfim = some no final}

local P = {}

P.CAPITULOS = {
	{ n = 1, titulo = "Sintonia", pagina = "inicio", nomePagina = "Página inicial" },
	{ n = 2, titulo = "O Painel", pagina = "painel", nomePagina = "Painel do Locutor" },
	{ n = 3, titulo = "Recados Apagados", pagina = "moderacao", nomePagina = "Moderação do Mural" },
	{ n = 4, titulo = "Pedra Funda Velha", pagina = "album", nomePagina = "Álbum de 1987" },
	{ n = 5, titulo = "98,7", pagina = "transmissao", nomePagina = "Transmissão" },
}

-- quantas pistas existem em cada capítulo (os textos ficam no servidor)
P.PISTAS = {
	[1] = { "c1-sobre", "c1-codigo", "c1-mural" },
	[2] = { "c2-tiao", "c2-transc", "c2-notas" },
	[3] = { "c3-bin", "c3-lucio", "c3-album" },
	[4] = { "c4-verso", "c4-brilho" },
	[5] = { "c5-nomes" },
}

P.DICA1 = "Na página inicial, no quadro <b>Sobre a Rádio</b>, existe uma linha em branco entre os dois parágrafos. "
	.. "<b>Toque e segure</b> nela por um segundo para revelar o que está escrito em branco sobre o branco. "
	.. "Depois toque em <b>[ ver código-fonte ]</b>, no rodapé, e leia os comentários em verde. "
	.. "O nome do programa está na tabela de Programação. Entre na <b>Área do Locutor</b>."

P.HORA = { "02:58", "03:04", "03:12", "03:16", "03:17" }
P.CONTADOR = { "004173", "004172", "003917", "000317", "000014" }

-- textos que trocam por um instante durante as falhas
P.ALTERNATIVAS = {
	["A voz do Vale do Ribeirão Escuro"] = "a voz que vem do fundo",
	["Mural de Recados"] = "Mural de Nomes",
	["Galeria de Fotos"] = "quem riscou",
	["Notícias da Rádio"] = "alguém está ouvindo?",
	["Programação"] = "Lista",
}

P.MENU = {
	{ "inicio", "Início" }, { "mural", "Mural de Recados" }, { "galeria", "Galeria de Fotos" },
	{ "aovivo", "● Ouça ao Vivo" }, { "contato", "Contato" },
}

P.LETREIRO = {
	{ "★ Bem-vindo ao site oficial da Rádio Pedra Funda FM 87,9 ★ Peça sua música: (0xx35) 3341-0879 ★ Domingo tem Festa do Padroeiro ao vivo ★", chmax = 2 },
	{ "★ Comunicado: a programação da madrugada está suspensa ★ Não sintonize depois das 3 ★ Não sintonize depois das 3 ★", ch = 3, nfim = true },
	{ "★ Em memória de Lúcio Marçal e dos treze de Pedra Funda Velha ★ Agora alguém lembra ★", fim = true },
}

P.RODAPE = "© 2003–2006 Rádio Pedra Funda FM 87,9 · Rua da Represa, 87 · Centro · Pedra Funda\nSite feito à mão por Lúcio Marçal · Melhor visualizado em 800×600 com Internet Explorer 6"

-- ===================================================================== páginas
P.PAGINAS = {}

P.PAGINAS.inicio = {
	tema = "site",
	fonte = [[<!-- =====================================================
     RADIO PEDRA FUNDA FM 87,9 - site oficial
     feito a mao no bloco de notas por lucio marcal
     ultima alteracao: 13/08/2006 02:51
     ===================================================== -->
<!-- TODO: trocar a foto da equipe na galeria (alguem riscou) -->
<html>
<head><title>Radio Pedra Funda FM 87,9</title></head>
<body bgcolor="#14213d">
<table width="780" align="center">
  <tr><td><img src="logo879.gif"> <marquee>Bem-vindo...</marquee></td></tr>
  <tr><td class="noticias"> ... </td></tr>
  <tr><td class="sobre">
    <p>A Radio Pedra Funda FM nasceu em 1991...</p>
    <p><font color="#FFFFFF">ela ainda fala as 3:17. o lucio deixou um bilhete no codigo desta pagina.</font></p>
  </td></tr>
  <tr><td><form action="painel.php" method="post">
    usuario <input name="u"> senha <input type="password" name="p">
  </form></td></tr>
</table>
<!-- bilhete pra mim mesmo, caso eu esqueca de novo:
     painel do locutor -> usuario: lucio
     senha: o nome do meu programa, tudo junto, minusculo, sem acento
     (o tiao diz que e senha fraca. paciencia.) -->
<!-- se alguem achar isso: nao sintonize depois das 3. -->
</body>
</html>]],
	blocos = {
		{ "caixa", "Notícias da Rádio", {
			{ "p", "<b>15/08/2006</b> — A lista dos catorze. Nós lembramos.", fim = true, estilo = "memoria" },
			{ "p", "<b>14/08/2006</b> — <font color=\"#c8102e\"><b>Comunicado:</b></font> o locutor Lúcio Marçal não apareceu para o turno da manhã. O carro dele foi encontrado no mirante da represa, com o rádio ligado. Quem tiver notícias, ligue para a rádio.", ch = 4 },
			{ "p", "<b>12/08/2006</b> — Festa do Padroeiro: a rádio transmite a procissão ao vivo neste domingo, a partir das 17h." },
			{ "p", "<b>05/08/2006</b> — Campanha do Agasalho: deixe sua doação na recepção da rádio, de segunda a sábado." },
			{ "p", "<b>28/07/2006</b> — A barragem completa 19 anos. Veja as fotos do mirante na Galeria." },
			{ "p", "<b>20/07/2006</b> — Problemas técnicos: ouvintes relatam interferência na madrugada, sempre depois das 3h. O técnico Tião já está verificando o transmissor." },
		} },
		{ "caixa", "Sobre a Rádio", {
			{ "p", "A Rádio Pedra Funda FM nasceu em 1991, quando a cidade nova ainda tinha cheiro de tinta fresca. Desde então levamos música, notícia e companhia para todo o Vale do Ribeirão Escuro, 24 horas por dia." },
			{ "segredo", "c1-sobre", "ela ainda fala às 3:17. o lúcio deixou um bilhete no código desta página." },
			{ "p", "Somos uma rádio comunitária, feita por gente da terra para a gente da terra." },
			{ "p", "Quem chegou primeiro nunca foi embora.", ch = 2, estilo = "sutil" },
		} },
		{ "caixa", "Programação", {
			{ "tabela", {
				{ "Horário", "Programa", "Locutor(a)", cab = true },
				{ "05h–08h", "Bom Dia, Vale!", "Zé Carlos" },
				{ "08h–12h", "Manhã Feliz", "Cida Moura" },
				{ "12h–13h", "Jornal do Meio-Dia", "Equipe" },
				{ "13h–18h", "Tarde Sertaneja", "Beto Lins" },
				{ "18h–19h", "A Voz do Brasil", "—" },
				{ "19h–00h", "Noite Romântica", "Sandra Vieira" },
				{ "00h–04h", "Madrugada Funda", "Lúcio Marçal", nfim = true, chmax = 2 },
				{ "00h–04h", "Madrugada Funda (suspenso)", "Lúcio Marçal", nfim = true, ch = 3 },
				{ "03h17", "A Lista", "Celeste Arruda", fim = true },
				{ "04h–05h", "Sinal de teste", "—" },
			} },
		} },
		{ "caixa", "Área do Locutor", { { "widget", "login" } } },
		{ "caixa", "Enquete", { { "widget", "enquete" } } },
		{ "caixa", "Parceiros", {
			{ "p", "Padaria Pão do Vale · Auto Elétrica Faísca · Farmácia São Bento · Mercadinho do Tonho" },
			{ "p", "<b>Anuncie aqui!</b>", estilo = "erro" },
		} },
	},
}

P.PAGINAS.mural = {
	tema = "site",
	fonte = [[<!-- mural de recados v2 - modulo do tiao -->
<h1>Mural de Recados</h1>
<div class="regras">Regras do Mural: sem palavrao, sem propaganda, sem corrente.
Recados fora das regras serao apagados pela moderacao<a href="moderacao.php" style="color:#000;text-decoration:none">.</a></div>
<!-- lucio: o link ta no ponto. ninguem vai clicar num ponto. - tiao -->
<form>...</form>]],
	pista = "c1-mural",
	blocos = {
		{ "h1", "Mural de Recados" },
		{ "p", "Deixe o seu recado, pedido de música ou alô para a família. Os recados mais bonitos são lidos no ar!" },
		{ "regras", "Regras do Mural: sem palavrão, sem propaganda, sem corrente. Recados fora das regras serão apagados pela moderação" },
		{ "p", "<i>O mural não aceita novos recados desde 14/08/2006 às 03:17.</i>", estilo = "sutil" },
		{ "recado", "%JOGADOR%", "", "agora · 03:17", "ouvi até o fim. escrevi todos os nomes. vou lembrar.", fim = true },
		{ "recado", " ", "", "14/08/2006 03:17", "tem alguém escrevendo agora. eu consigo ouvir a caneta.", estilo = "estranho", ch = 5, nfim = true },
		{ "recado", " ", "", "14/08/2006 03:17", "estou lendo os nomes. alguém está escrevendo?", estilo = "estranho", ch = 3 },
		{ "recado", "Dona Lurdes", "Bairro Novo", "13/08/2006 23:40", "Mando um abraço pro Lúcio, que faz companhia nas minhas noites de insônia. Toca uma do Roberto pra mim, meu filho!" },
		{ "recado", "Marcos_PF", "Centro", "13/08/2006 03:22", "alguem mais ouviu de novo hoje?? 3h17 em ponto a musica parou e entrou aquela mulher falando nome de gente. minha mae chorou pq disse que um dos nomes era do tio dela, que morava na cidade velha." },
		{ "recado", "Cida Moura", "equipe da rádio", "12/08/2006 08:15", "Pessoal, a interferência da madrugada é problema técnico do transmissor. Não é assombração, gente! Rsrs. O Tião já está resolvendo.", estilo = "equipe" },
		{ "recado", "Rosângela", "Vila São José", "10/08/2006 19:02", "Meu avô morava em Pedra Funda Velha, a cidade que ficou debaixo da represa em 1987. Ele dizia que em noite calma dá pra ouvir o sino da igreja lá do fundo. Será que é isso que vocês estão ouvindo?" },
		{ "recado", "Lúcio Marçal", "locutor", "08/08/2006 03:17", "Pra quem pergunta: sim, eu também ouço. Estou gravando tudo. Se alguém reconhecer algum dos nomes, me procure na rádio.", estilo = "equipe" },
		{ "recado", "Josué", "Sítio Boa Vista", "02/08/2006 21:10", "Sintonizei no carro lá em cima da barragem e o rádio pulou sozinho pra outra estação. Só chiado e um sino. Arrepiei inteiro." },
		{ "recado", "Kelly e Rafa", "Colégio Estadual", "25/07/2006 14:33", "Manda um alô pra turma da 8ª B!!! Toca aquele forró que tocou ontem na Tarde Sertaneja, por favor!!!" },
		{ "recado", "Seu Dito", "Bairro Alto", "19/07/2006 10:12", "Parabéns pela cobertura da festa junina. Rádio de primeira." },
	},
}

P.PAGINAS.galeria = {
	tema = "site",
	fonte = [[<!-- galeria - fotos enviadas pela equipe e pelos ouvintes -->
<h1>Galeria de Fotos</h1>
<div class="album"> ... </div>
<div class="album trancado">
  <!-- album trancado pelo tiao em 01/08/2006 -->
  <form action="album.php?id=1987" method="post"> senha <input name="p"> </form>
</div>]],
	blocos = {
		{ "h1", "Galeria de Fotos" },
		{ "p", "Toque numa foto para ampliar." },
		{ "caixa", "Inauguração do estúdio novo — 2003", {
			{ "foto", "estudio", "O estúdio novo, com a antena nova lá fora." },
			{ "foto", "equipe", "A equipe: Zé Carlos, Cida, Beto, Sandra e Lúcio." },
			{ "p", "Quem riscou o Lúcio?", ch = 4, estilo = "erro" },
		} },
		{ "caixa", "Mirante da Represa — 2005", {
			{ "foto", "represa", "Vista do mirante, no fim da seca. Repare na ponta da torre da igreja velha, que aparece quando a água baixa." },
		} },
		{ "caixa", "Pedra Funda Velha — 1987 (álbum privado)", {
			{ "p", "Este álbum foi trancado pela moderação em 01/08/2006." },
			{ "widget", "albumSenha" },
		}, estilo = "cinza" },
	},
}

P.PAGINAS.aovivo = {
	tema = "site",
	fonte = [[<!-- player de streaming em teste. so funciona as vezes. -->
<h1>Ouca ao Vivo</h1>
<object classid="radionet-player-2.0" width="420" height="300">
  <param name="stream" value="http://stream.radiopedrafunda.com.br:8000/879">
</object>]],
	blocos = {
		{ "h1", "Ouça ao Vivo" },
		{ "widget", "player" },
		{ "p", "A transmissão pela internet está em fase de testes. Se não funcionar, sintonize 87,9 no seu rádio! Faixa de 76 a 108 MHz.", estilo = "sutil" },
	},
}

P.PAGINAS.contato = {
	tema = "site",
	fonte = [[<!-- formulario de contato - manda pro email do lucio -->
<form action="mailto:lucio@radiopedrafunda.com.br"> ... </form>]],
	blocos = {
		{ "h1", "Contato" },
		{ "caixa", "Rádio Pedra Funda FM 87,9", {
			{ "p", "Rua da Represa, 87 — Centro — Pedra Funda\nTelefone do estúdio: (0xx35) 3341-0879\nE-mail: lucio@radiopedrafunda.com.br" },
		} },
		{ "caixa", "Fale com a rádio", { { "widget", "contato" } } },
	},
}

P.PAGINAS.modlogin = {
	tema = "site",
	fonte = [[<!-- moderacao do mural. so equipe. -->
<form action="moderacao.php" method="post">
  usuario: lucio  senha <input type="password" name="p">
</form>
<!-- senha alterada em 12/08/2006 03:31 -->]],
	blocos = {
		{ "h1", "Mural de Recados › Moderação" },
		{ "caixa", "Área restrita da equipe", {
			{ "p", "Usuário: <b>lucio</b>" },
			{ "widget", "modSenha" },
			{ "p", "Senha alterada em 12/08/2006 às 03:31.", estilo = "sutil" },
		} },
	},
}

P.PAGINAS["404"] = {
	tema = "apache",
	fonte = "<!-- 404 -->\n<html><head><title>404 Not Found</title></head><body>\n<h1>Not Found</h1>\n</body></html>",
	blocos = {
		{ "h1", "Not Found" },
		{ "p", "The requested URL %URL% was not found on this server." },
		{ "p", "ela também não foi encontrada.", ch = 3, estilo = "sussurro" },
		{ "p", "Apache/1.3.33 Server at www.radiopedrafunda.com.br Port 80", estilo = "mono" },
		{ "link", "inicio", "voltar" },
	},
}

-- ===================================================================== fotos públicas
-- formas em escala 0..1 de uma foto 4:3. cor = cinza (0-255, recebe tom sépia) ou {r,g,b} exato.
-- { x, y, w, h, cor, forma = "ret" | "circ" | "txt", rot = graus, texto = "", tam = 0..1 }
local function pessoa(x: number, base: number, h: number, cor: number)
	return {
		{ x - h * 0.06, base - h, h * 0.12, h * 0.16, cor, forma = "circ" },
		{ x - h * 0.13, base - h * 0.84, h * 0.26, h * 0.42, cor },
		{ x - h * 0.1, base - h * 0.44, h * 0.08, h * 0.44, cor },
		{ x + h * 0.02, base - h * 0.44, h * 0.08, h * 0.44, cor },
	}
end
P.pessoa = pessoa

local function juntar(...: any)
	local out = {}
	for _, lista in { ... } do
		for _, f in lista do
			table.insert(out, f)
		end
	end
	return out
end
P.juntar = juntar

P.FOTOS = {
	estudio = juntar({
		{ 0, 0, 1, 0.6, 170 }, { 0, 0.6, 1, 0.4, 95 },
		{ 0.6, 0.1, 0.33, 0.35, 210 }, { 0.76, 0.1, 0.012, 0.35, 120 }, { 0.6, 0.27, 0.33, 0.012, 120 },
		{ 0.87, 0.12, 0.006, 0.31, 140 },
		{ 0.07, 0.12, 0.3, 0.29, 200 }, { 0.09, 0.14, 0.26, 0.17, 60, forma = "txt", texto = "87,9", tam = 1 },
		{ 0.09, 0.31, 0.26, 0.07, 80, forma = "txt", texto = "PEDRA FUNDA", tam = 1 },
		{ 0.05, 0.6, 0.75, 0.09, 70 }, { 0.17, 0.52, 0.4, 0.08, 55 },
		{ 0.7, 0.4, 0.008, 0.2, 40 }, { 0.6, 0.3, 0.055, 0.1, 30 },
	}),
	equipe = juntar({
		{ 0, 0, 1, 1, 160 }, { 0, 0.68, 1, 0.32, 110 }, { 0.11, 0.21, 0.78, 0.47, 150 }, { 0.15, 0.27, 0.7, 0.14, 185 },
		{ 0.16, 0.28, 0.68, 0.12, 95, forma = "txt", texto = "RÁDIO PEDRA FUNDA", tam = 1 },
	}, pessoa(0.22, 0.84, 0.45, 45), pessoa(0.35, 0.84, 0.42, 51), pessoa(0.48, 0.84, 0.45, 57), pessoa(0.6, 0.84, 0.42, 63), pessoa(0.75, 0.84, 0.45, 69), {
		{ 0.71, 0.36, 0.08, 0.1, 225, forma = "txt", texto = "X", tam = 1 },
	}),
	represa = juntar({
		{ 0, 0, 1, 0.55, 185 }, { -0.2, 0.33, 0.7, 0.4, 115, forma = "circ" }, { 0.4, 0.36, 0.8, 0.4, 105, forma = "circ" },
		{ 0, 0.52, 1, 0.48, 118 }, { 0.505, 0.47, 0.03, 0.03, 78, rot = 45 }, { 0.517, 0.43, 0.006, 0.06, 78 },
		{ 0.3, 0.62, 0.2, 0.004, 135 }, { 0.6, 0.7, 0.25, 0.004, 135 }, { 0.15, 0.78, 0.3, 0.004, 105 },
		{ 0, 0.84, 1, 0.02, 50 }, { 0.1, 0.84, 0.01, 0.16, 50 }, { 0.3, 0.84, 0.01, 0.16, 50 }, { 0.5, 0.84, 0.01, 0.16, 50 }, { 0.7, 0.84, 0.01, 0.16, 50 }, { 0.9, 0.84, 0.01, 0.16, 50 },
	}),
}

return P
