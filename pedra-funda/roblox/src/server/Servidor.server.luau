-- Servidor da Rádio Pedra Funda: guarda o progresso de cada jogador e confere as respostas.
-- Fica em ServerScriptService.

local Players = game:GetService("Players")
local DataStoreService = game:GetService("DataStoreService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local ServerStorage = game:GetService("ServerStorage")

local pasta = ServerStorage:WaitForChild("PedraFunda")
local Regras = require(pasta:WaitForChild("Regras"))
local remoto: RemoteFunction = ReplicatedStorage:WaitForChild("PedraFunda"):WaitForChild("Jogo")

local loja = nil
pcall(function()
	loja = DataStoreService:GetDataStore("PedraFunda_v1")
end)

local estados: { [Player]: any } = {}
local sujo: { [Player]: boolean } = {}

local function chave(p: Player)
	return "jogador_" .. p.UserId
end

local function carregar(p: Player)
	local salvo = nil
	if loja then
		local ok, res = pcall(function()
			return loja:GetAsync(chave(p))
		end)
		if ok then
			salvo = res
		else
			warn("[PedraFunda] não consegui ler o progresso salvo:", res)
		end
	end
	estados[p] = Regras.consertar(salvo)
end

local function salvar(p: Player)
	local e = estados[p]
	if not (loja and e and sujo[p]) then return end
	local ok, err = pcall(function()
		loja:SetAsync(chave(p), e)
	end)
	if ok then
		sujo[p] = nil
	else
		warn("[PedraFunda] não consegui salvar:", err)
	end
end

Players.PlayerAdded:Connect(carregar)
for _, p in Players:GetPlayers() do
	task.spawn(carregar, p)
end
Players.PlayerRemoving:Connect(function(p)
	salvar(p)
	estados[p] = nil
	sujo[p] = nil
end)
game:BindToClose(function()
	for p in estados do
		salvar(p)
	end
end)
-- salva de tempos em tempos também
task.spawn(function()
	while true do
		task.wait(45)
		for p in estados do
			task.spawn(salvar, p)
		end
	end
end)

-- evita spam de tentativas
local ultimo: { [Player]: number } = {}

remoto.OnServerInvoke = function(p: Player, acao: string, a: any, b: any)
	local espera = 0
	while not estados[p] and espera < 10 do
		espera += task.wait(0.2)
	end
	local e = estados[p]
	if not e then return nil end
	if type(acao) ~= "string" then return nil end

	if acao == "estado" then
		return Regras.visao(e)
	elseif acao == "intro" then
		e.intro = true
		sujo[p] = true
		return true
	elseif acao == "responder" then
		local agora = os.clock()
		if ultimo[p] and agora - ultimo[p] < 0.4 then
			task.wait(0.4) -- segura tentativas em rajada sem recusar a resposta
		end
		ultimo[p] = os.clock()
		if type(a) ~= "string" or (b ~= nil and type(b) ~= "string") then return false end
		local ok = Regras.responder(e, a, b and string.sub(b, 1, 200) or "")
		if ok then sujo[p] = true end
		return ok, Regras.visao(e)
	elseif acao == "pagina" then
		if type(a) ~= "string" then return nil end
		return Regras.pagina(e, a)
	elseif acao == "pista" then
		if type(a) ~= "string" then return nil end
		if Regras.anotar(e, a) then
			sujo[p] = true
		end
		return Regras.visao(e)
	elseif acao == "dica" then
		if type(a) ~= "number" then return nil end
		local d = Regras.dica(e, a)
		sujo[p] = true
		return d, Regras.visao(e)
	elseif acao == "terminar" then
		local ok = Regras.terminar(e, p.DisplayName)
		if ok then sujo[p] = true end
		return ok, Regras.visao(e)
	elseif acao == "voto" then
		if type(a) == "number" and a >= 0 and a <= 4 then
			e.voto = math.floor(a)
			sujo[p] = true
		end
		return true
	elseif acao == "zerar" then
		estados[p] = Regras.novo()
		estados[p].intro = true
		sujo[p] = true
		return Regras.visao(estados[p])
	end
	return nil
end
