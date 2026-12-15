--!strict
-- Regras do jogo (sem nada do Roblox: dá para testar fora dele).
-- Fica em ServerStorage.PedraFunda.Regras.

local Conteudo = require(script and script.Parent and script.Parent:FindFirstChild("Conteudo") or "./Conteudo") :: any

local R = {}

export type Estado = {
	ch: number,
	keys: { [string]: boolean },
	clues: { string },
	hints: { number },
	nome: string,
	fim: boolean,
	voto: number?,
	intro: boolean,
}

function R.novo(): Estado
	return { ch = 1, keys = {}, clues = {}, hints = {}, nome = "", fim = false, voto = nil, intro = false }
end

-- aceita estados salvos antigos ou incompletos
function R.consertar(s: any): Estado
	local e = R.novo()
	if type(s) ~= "table" then
		return e
	end
	if type(s.ch) == "number" then e.ch = math.clamp(math.floor(s.ch), 1, 5) end
	if type(s.keys) == "table" then
		for k, v in s.keys do
			if Conteudo.CAPITULO[k] and v == true then e.keys[k] = true end
		end
	end
	if type(s.clues) == "table" then
		for _, id in s.clues do
			if type(id) == "string" and Conteudo.PISTAS[id] and not table.find(e.clues, id) then table.insert(e.clues, id) end
		end
	end
	if type(s.hints) == "table" then
		for _, n in s.hints do
			if type(n) == "number" and n >= 1 and n <= 5 and not table.find(e.hints, n) then table.insert(e.hints, n) end
		end
	end
	if type(s.nome) == "string" then e.nome = string.sub(s.nome, 1, 40) end
	e.fim = s.fim == true and e.keys.fim == true
	if type(s.voto) == "number" and s.voto >= 0 and s.voto <= 4 then e.voto = math.floor(s.voto) end
	e.intro = s.intro == true
	return e
end

local ACENTOS: { [string]: string } = {
	["á"] = "a", ["à"] = "a", ["â"] = "a", ["ã"] = "a", ["ä"] = "a", ["Á"] = "a", ["À"] = "a", ["Â"] = "a", ["Ã"] = "a",
	["é"] = "e", ["ê"] = "e", ["è"] = "e", ["É"] = "e", ["Ê"] = "e",
	["í"] = "i", ["Í"] = "i", ["ó"] = "o", ["ô"] = "o", ["õ"] = "o", ["Ó"] = "o", ["Ô"] = "o", ["Õ"] = "o",
	["ú"] = "u", ["ü"] = "u", ["Ú"] = "u", ["ç"] = "c", ["Ç"] = "c",
}
function R.normalizar(s: string?): string
	local t = tostring(s or "")
	for de, para in ACENTOS do
		t = string.gsub(t, de, para)
	end
	t = string.lower(t)
	t = string.gsub(t, "[^%w]", "")
	return t
end

local function abrir(e: Estado, pagina: string)
	e.keys[pagina] = true
	e.ch = math.max(e.ch, Conteudo.CAPITULO[pagina])
end

-- tenta abrir uma página trancada. Para o painel, a resposta é "usuario\nsenha".
function R.responder(e: Estado, pagina: string, resposta: string?): boolean
	if type(pagina) ~= "string" or not Conteudo.CAPITULO[pagina] then return false end
	local antes = Conteudo.REQUER[pagina]
	if antes and not e.keys[antes] then return false end
	local certa = Conteudo.RESPOSTAS[pagina]
	local r = tostring(resposta or "")
	local ok = false
	if pagina == "painel" then
		local u, p = string.match(r, "^(.-)\n(.*)$")
		ok = u ~= nil and R.normalizar(u) == certa.usuario and R.normalizar(p) == certa.senha
	elseif pagina == "fim" then
		ok = string.find(R.normalizar(r), certa, 1, true) ~= nil
	else
		ok = R.normalizar(r) == certa
	end
	if ok then abrir(e, pagina) end
	return ok
end

function R.anotar(e: Estado, id: string): boolean
	local p = Conteudo.PISTAS[id]
	if not p or table.find(e.clues, id) then return false end
	if p.requer and not e.keys[p.requer] then return false end
	table.insert(e.clues, id)
	return true
end

function R.pagina(e: Estado, id: string): any
	if not e.keys[id] then return nil end
	if id == "fim" and not e.fim then return nil end
	return Conteudo.PAGINAS[id]
end

local CHAVE_DICA = { [2] = "painel", [3] = "moderacao", [4] = "album", [5] = "transmissao" }
function R.dica(e: Estado, n: number): string?
	if type(n) ~= "number" or n < 1 or n > 5 or n > e.ch then return nil end
	if n > 1 and not e.keys[CHAVE_DICA[n]] then return nil end
	if not table.find(e.hints, n) then table.insert(e.hints, n) end
	return Conteudo.DICAS[n] -- nil para o capítulo 1: o texto fica no cliente
end

function R.terminar(e: Estado, nome: string): boolean
	if not e.keys.fim then return false end
	e.nome = string.sub(nome, 1, 40)
	e.fim = true
	return true
end

-- o que o cliente recebe: estado + textos das pistas já achadas + dicas já pedidas
function R.visao(e: Estado)
	local notas = {}
	for _, id in e.clues do
		table.insert(notas, { id = id, nota = Conteudo.PISTAS[id].nota })
	end
	local dicas = {}
	for _, n in e.hints do
		dicas[tostring(n)] = Conteudo.DICAS[n] or ""
	end
	local keys = {}
	for k in e.keys do keys[k] = true end
	return { ch = e.ch, keys = keys, clues = notas, hints = dicas, nome = e.nome, fim = e.fim, voto = e.voto, intro = e.intro }
end

return R
