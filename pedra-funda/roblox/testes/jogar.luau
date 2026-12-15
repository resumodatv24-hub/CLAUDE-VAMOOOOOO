-- Joga a versão Roblox inteira fora do Studio, com o Lune.
-- Carrega os scripts de verdade (servidor, regras, conteúdo e interface) num Roblox simulado
-- e clica em tudo como um jogador faria, do começo ao final.
-- Uso: lune run testes/jogar.luau

local fs = require("@lune/fs")
local luau = require("@lune/luau")
local roblox = require("@lune/roblox")
local serde = require("@lune/serde")

local falhas = 0
local function ok(cond, msg)
	if cond then
		print("  ✓ " .. msg)
	else
		print("  ✗ FALHOU: " .. msg)
		falhas += 1
	end
end

-- ---------------------------------------------------------------- ambiente simulado
local base = {
	Instance = roblox.Instance, Color3 = roblox.Color3, UDim2 = roblox.UDim2, UDim = roblox.UDim, Vector2 = roblox.Vector2,
	Vector3 = roblox.Vector3, Enum = roblox.Enum, NumberSequence = roblox.NumberSequence, NumberSequenceKeypoint = roblox.NumberSequenceKeypoint,
	math = math, string = string, table = table, utf8 = utf8, os = os, type = type, typeof = typeof, tostring = tostring, tonumber = tonumber,
	pairs = pairs, ipairs = ipairs, next = next, select = select, pcall = pcall, error = error, print = print, warn = print,
	setmetatable = setmetatable, getmetatable = getmetatable, rawget = rawget, rawequal = rawequal, assert = assert,
}
local function carregar(caminho, extra)
	local env = table.clone(base)
	for k, v in extra or {} do env[k] = v end
	local f = luau.load(fs.readFile(caminho), { debugName = caminho, environment = env })
	return f()
end

local Conteudo = carregar("src/server/Conteudo.luau")
local Regras = carregar("src/server/Regras.luau", { require = function() return Conteudo end })
local Publico = carregar("src/shared/Publico.luau")

-- servidor de verdade, com serviços falsos
local function sinal()
	local fns = {}
	return { Connect = function(_, f) table.insert(fns, f) end, _fire = function(...) for _, f in fns do f(...) end end }
end
local Players = { PlayerAdded = sinal(), PlayerRemoving = sinal(), _lista = {} }
function Players:GetPlayers() return self._lista end
local banco = {}
local DataStoreService = {
	GetDataStore = function()
		return {
			GetAsync = function(_, k) return banco[k] end,
			SetAsync = function(_, k, v)
				-- grava uma cópia em JSON, como o DataStore faria
				banco[k] = serde.decode("json", serde.encode("json", v))
			end,
		}
	end,
}
local remoto = {}
local pastaRS = { WaitForChild = function(_, n) return n == "Jogo" and remoto or nil end }
local ReplicatedStorage = { WaitForChild = function() return pastaRS end }
local pastaSS = { WaitForChild = function(_, n) return n end }
local ServerStorage = { WaitForChild = function() return pastaSS end }
local servicos = { Players = Players, DataStoreService = DataStoreService, ReplicatedStorage = ReplicatedStorage, ServerStorage = ServerStorage }
local jogoFalso = { GetService = function(_, n) return servicos[n] end, BindToClose = function() end }
local taskFalso = {
	wait = function() return 0.2 end,
	spawn = function(f, ...) if select("#", ...) > 0 then f(...) end end, -- o laço de autosave (sem argumentos) não roda no teste
}
carregar("src/server/Servidor.server.luau", {
	game = jogoFalso, task = taskFalso,
	require = function(nome) return nome == "Regras" and Regras or Conteudo end,
})
ok(type(remoto.OnServerInvoke) == "function", "servidor carregou e registrou a função remota")

local function novoJogador(id, nome)
	local p = { UserId = id, DisplayName = nome }
	table.insert(Players._lista, p)
	Players.PlayerAdded._fire(p)
	return p
end

-- interface de verdade
local function novaInterface(jogador)
	local eventos = {}
	local env = {
		Publico = Publico,
		gui = roblox.Instance.new("Folder"),
		chamar = function(acao, a, b) return remoto.OnServerInvoke(jogador, acao, a, b) end,
		on = function(inst, ev, fn) table.insert(eventos, { inst, ev, fn }) end,
		esperar = function() end,
		spawn = function(f) f() end,
		delay = function(_, f) f() end,
		animar = false,
		som = function() end,
		pararSons = function() end,
	}
	local UI = carregar("src/shared/UI.luau")(env)
	local T = { UI = UI, gui = env.gui }
	function T.todos()
		return env.gui:GetDescendants()
	end
	function T.achar(nome)
		for _, d in T.todos() do
			if d.Name == nome then return d end
		end
		return nil
	end
	function T.comTexto(trecho)
		for _, d in T.todos() do
			if (d.ClassName == "TextLabel" or d.ClassName == "TextButton") and string.find(d.Text, trecho, 1, true) then return d end
		end
		return nil
	end
	function T.disparar(inst, ev, ...)
		for _, e in eventos do
			if e[1] == inst and e[2] == ev then
				e[3](...)
				return true
			end
		end
		error("sem evento " .. ev .. " em " .. tostring(inst and inst.Name))
	end
	function T.clicar(nomeOuInst)
		local inst = type(nomeOuInst) == "string" and T.achar(nomeOuInst) or nomeOuInst
		assert(inst, "não achei " .. tostring(nomeOuInst))
		return T.disparar(inst, "Activated")
	end
	function T.escrever(nome, txt)
		local c = T.achar(nome)
		assert(c, "não achei a caixa " .. nome)
		c.Text = txt
	end
	return T
end

-- ================================================================= o jogo
print("Começo")
local p1 = novoJogador(101, "Testador")
local J = novaInterface(p1)
J.UI.iniciar()
ok(J.UI.intro.Visible, "abertura aparece na primeira vez")
J.clicar("Comecar")
ok(not J.UI.intro.Visible, "abertura fecha")
ok(J.UI.ir("painel") == "404", "painel trancado mostra 404 (Not Found)")
ok(J.comTexto("was not found") ~= nil, "página 404 com texto do Apache")

print("Capítulo 1")
J.UI.abrir("inicio")
ok(J.comTexto("Rádio Pedra Funda FM") ~= nil, "site abre no computador")
local seg = J.achar("Segredo")
ok(seg and seg.TextColor3 == seg.BackgroundColor3, "frase escondida está branco no branco")
J.disparar(seg, "InputBegan", { UserInputType = roblox.Enum.UserInputType.Touch })
ok(J.UI.estado().clues[1] and J.UI.estado().clues[1].id == "c1-sobre", "segurar a frase revela e anota a pista")
J.clicar("VerCodigo")
ok(J.comTexto("senha: o nome do meu programa") ~= nil, "código-fonte mostra o bilhete do Lúcio")
J.UI.fecharModal()
J.escrever("Usuario", "lucio")
J.escrever("Senha", "errada")
J.clicar("Entrar")
ok(J.comTexto("Usuário ou senha inválidos") ~= nil, "senha errada é recusada")
J.escrever("Usuario", "Lúcio")
J.escrever("Senha", "Madrugada Funda")
J.clicar("Entrar")
ok(J.UI.pagina() == "painel" and J.comTexto("Painel do Locutor") ~= nil, "login certo abre o Painel do Locutor")

print("Capítulo 2")
ok(J.UI.estado().ch == 2, "capítulo 2 aberto")
J.clicar("Arq_notas")
ok(J.comTexto("PONTO FINAL") ~= nil, "notas corrompidas abrem")
J.clicar("Arq_gravacao")
local tr = J.achar("Transcricao")
local invertido = {}
for _, cp in utf8.codes(tr.Text) do table.insert(invertido, 1, utf8.char(cp)) end
ok(string.find(table.concat(invertido), "meu nome é celeste", 1, true) ~= nil, "transcrição lida ao contrário revela “celeste”")
J.UI.ir("mural")
J.clicar("Ponto")
ok(J.UI.pagina() == "modlogin", "o ponto final das regras leva à moderação")
J.escrever("SenhaMod", "CELESTE")
J.clicar("EntrarMod")
ok(J.UI.pagina() == "moderacao" and J.comTexto("Recados apagados") ~= nil, "moderação aberta com a senha celeste")

print("Capítulo 3")
local binTxt = J.comTexto("01110011").Text
local palavra = ""
for b in string.gmatch(binTxt, "[01]+") do palavra ..= string.char(tonumber(b, 2)) end
ok(palavra == "sino", "binário decodifica para “" .. palavra .. "”")
J.UI.ir("galeria")
J.escrever("SenhaAlbum", "Sino")
J.clicar("AbrirAlbum")
ok(J.UI.pagina() == "album", "álbum de 1987 abre com “sino”")

print("Capítulo 4")
J.clicar("Proxima")
J.clicar("VirarFoto")
ok(string.find(J.achar("Verso").Text, "três passos", 1, true) ~= nil, "verso da foto da Celeste fala em três passos")
local idsV = {}
for _, c in J.UI.estado().clues do idsV[c.id] = true end
ok(idsV["c4-verso"], "verso da Celeste vira pista")
J.clicar("Proxima")
local antes = J.comTexto("VLQWRQLCH").TextColor3
J.clicar("BrilhoMax")
local depois = J.comTexto("VLQWRQLCH").TextColor3
local ids = {}
for _, c in J.UI.estado().clues do ids[c.id] = true end
ok(ids["c4-brilho"] and depois.R > antes.R * 5, "brilho no máximo revela a frase e anota a pista")
local cifra = "VLQWRQLCH QRYHQWD H RLWR SRQWR VHWH"
local claro = string.gsub(cifra, "%u", function(c) return string.char((string.byte(c) - 65 + 23) % 26 + 65) end)
ok(claro == "SINTONIZE NOVENTA E OITO PONTO SETE", "César −3: " .. claro)
J.UI.ir("aovivo")
J.escrever("CampoFreq", "98,7")
J.clicar("Sintonizar")
ok(J.achar("OuvirSinal").Visible, "sintonizar 98,7 detecta o sinal")
J.clicar("OuvirSinal")
ok(J.UI.pagina() == "transmissao", "transmissão aberta")

print("Capítulo 5")
J.clicar("Ouvir")
ok(J.achar("Form1").Visible, "depois dos nomes aparece a pergunta")
local iniciais = ""
for _, d in J.achar("Texto"):GetChildren() do
	if d.ClassName == "TextLabel" and d.TextSize == 21 then iniciais ..= string.sub(d.Text, 1, 1) end
end
ok(iniciais == "FALTAOLOCUTOR", "iniciais formam " .. iniciais)
J.escrever("Resposta", "Celeste")
J.clicar("Dizer")
ok(not J.achar("Form2").Visible, "nome errado é recusado")
J.escrever("Resposta", "Lúcio Marçal")
J.clicar("Dizer")
ok(J.achar("Form2").Visible, "nome certo: ela pergunta quem está ouvindo")
J.clicar("MeuNome")

print("Final")
ok(J.UI.pagina() == "fim" and J.comTexto("O que aconteceu em Pedra Funda") ~= nil, "final revelado")
ok(J.comTexto("Testador") ~= nil, "nome do jogador aparece no final")
J.UI.ir("diario")
ok(J.achar("Final") ~= nil, "diário mostra o final")
local resolvidos = 0
for _, d in J.todos() do
	if d.ClassName == "TextLabel" and string.find(d.Text, "[resolvido]", 1, true) then resolvidos += 1 end
end
ok(resolvidos == 5, "diário marca os 5 capítulos resolvidos (" .. resolvidos .. ")")
ok(#J.UI.estado().clues >= 12, "todas as pistas anotadas (" .. #J.UI.estado().clues .. ")")
J.UI.ir("inicio")
ok(J.comTexto("A Lista") ~= nil, "página inicial muda depois do final")

print("Salvamento")
Players.PlayerRemoving._fire(p1)
local volta = novaInterface(p1)
Players.PlayerAdded._fire(p1)
volta.UI.iniciar()
ok(volta.UI.estado().fim == true and not volta.UI.intro.Visible, "progresso volta salvo depois de sair e entrar")

print("Dica")
local p2 = novoJogador(202, "Outra")
local D = novaInterface(p2)
D.UI.iniciar()
D.clicar("Comecar")
D.UI.abrir("diario")
D.clicar("Dica1")
D.clicar("Dica1")
ok(D.comTexto("Toque e segure") ~= nil, "dica do capítulo 1 aparece")
ok(D.UI.ir("transmissao") == "404", "outro jogador não vê páginas trancadas")
local r = remoto.OnServerInvoke(p2, "responder", "transmissao", "987")
ok(r == false, "servidor não deixa pular capítulos")

print(falhas == 0 and "\nTUDO CERTO: jogo concluído do começo ao fim." or ("\n" .. falhas .. " FALHA(S)"))
if falhas > 0 then
	error("teste falhou")
end
