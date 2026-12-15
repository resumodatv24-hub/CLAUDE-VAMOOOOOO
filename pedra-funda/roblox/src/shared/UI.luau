--!nonstrict
-- Interface da Rádio Pedra Funda: o "computador" com o site, o diário e as falhas.
-- Fica em ReplicatedStorage.PedraFunda.UI. Recebe um "env" com as funções do Roblox
-- (ou falsas, nos testes), para dar para jogar o caminho todo fora do Studio.

return function(env)
	local P = env.Publico
	local UI = {}

	-- ================================================================= estado
	local E = { ch = 1, keys = {}, clues = {}, hints = {}, nome = "", fim = false, intro = false }
	local paginaAtual, fonteAtual, urlAtual = "inicio", "", ""
	local tema
	local ordem = 0
	local function prox()
		ordem += 1
		return ordem
	end

	local function atualizar(v)
		if type(v) == "table" then
			E = v
			if UI._hud then UI._hud.Text = "Diário (" .. #E.clues .. ")" end
			if env.aoMudarEstado then env.aoMudarEstado(E) end
		end
	end
	local function chamar(acao, a, b)
		return env.chamar(acao, a, b)
	end
	local function temPista(id)
		for _, c in E.clues do
			if c.id == id then return true end
		end
		return false
	end

	-- ================================================================= cores e fontes
	local function rgb(r, g, b)
		return Color3.fromRGB(r, g, b)
	end
	local F = {
		corpo = Enum.Font.Arimo, negrito = Enum.Font.ArimoBold, mono = Enum.Font.RobotoMono,
		titulo = Enum.Font.Merriweather, maquina = Enum.Font.SpecialElite, mao = Enum.Font.IndieFlower,
	}
	local TEMAS = {
		site = { fundo = rgb(251, 248, 239), tinta = rgb(27, 27, 27), caixa = rgb(255, 255, 255), cab = rgb(35, 64, 122), cabTinta = rgb(255, 255, 255), borda = rgb(185, 177, 154), link = rgb(0, 51, 204), fonte = F.corpo },
		win = { fundo = rgb(192, 192, 192), tinta = rgb(0, 0, 0), caixa = rgb(212, 208, 200), cab = rgb(0, 0, 128), cabTinta = rgb(255, 255, 255), borda = rgb(128, 128, 128), link = rgb(0, 0, 160), fonte = F.corpo },
		forum = { fundo = rgb(229, 229, 240), tinta = rgb(20, 20, 40), caixa = rgb(255, 255, 255), cab = rgb(48, 48, 106), cabTinta = rgb(255, 255, 255), borda = rgb(170, 170, 187), link = rgb(48, 48, 160), fonte = F.corpo },
		foto = { fundo = rgb(26, 26, 26), tinta = rgb(221, 221, 221), caixa = rgb(13, 13, 13), cab = rgb(70, 70, 70), cabTinta = rgb(255, 255, 255), borda = rgb(0, 0, 0), link = rgb(255, 204, 51), fonte = F.corpo },
		tx = { fundo = rgb(5, 10, 16), tinta = rgb(188, 211, 230), caixa = rgb(11, 22, 34), cab = rgb(14, 34, 54), cabTinta = rgb(232, 244, 255), borda = rgb(74, 122, 168), link = rgb(232, 244, 255), fonte = F.maquina },
		fim = { fundo = rgb(251, 248, 239), tinta = rgb(34, 34, 34), caixa = rgb(255, 255, 255), cab = rgb(20, 33, 61), cabTinta = rgb(255, 255, 255), borda = rgb(189, 181, 160), link = rgb(20, 33, 61), fonte = F.titulo },
		apache = { fundo = rgb(255, 255, 255), tinta = rgb(0, 0, 0), caixa = rgb(255, 255, 255), cab = rgb(0, 0, 0), cabTinta = rgb(255, 255, 255), borda = rgb(0, 0, 0), link = rgb(0, 0, 238), fonte = F.titulo },
		diario = { fundo = rgb(246, 240, 220), tinta = rgb(28, 28, 58), caixa = rgb(255, 246, 194), cab = rgb(42, 42, 122), cabTinta = rgb(255, 255, 255), borda = rgb(201, 164, 0), link = rgb(42, 42, 122), fonte = F.titulo },
	}
	local AZUL, OURO, VERM = rgb(20, 33, 61), rgb(255, 204, 51), rgb(200, 16, 46)
	tema = TEMAS.site

	-- ================================================================= ajudantes de instância
	local function novo(classe, props, filhos)
		local i = Instance.new(classe)
		local pai = nil
		for k, v in props or {} do
			if k == "Parent" then pai = v else i[k] = v end
		end
		for _, f in filhos or {} do
			f.Parent = i
		end
		if pai then i.Parent = pai end
		return i
	end
	local function lista(pai, espaco, horizontal)
		return novo("UIListLayout", {
			Parent = pai, SortOrder = Enum.SortOrder.LayoutOrder, Padding = UDim.new(0, espaco or 8),
			FillDirection = horizontal and Enum.FillDirection.Horizontal or Enum.FillDirection.Vertical,
			Wraps = horizontal or false,
		})
	end
	local function margem(pai, px, py)
		return novo("UIPadding", {
			Parent = pai, PaddingLeft = UDim.new(0, px), PaddingRight = UDim.new(0, px),
			PaddingTop = UDim.new(0, py or px), PaddingBottom = UDim.new(0, py or px),
		})
	end
	local function borda(pai, cor, esp)
		return novo("UIStroke", { Parent = pai, Color = cor, Thickness = esp or 1, ApplyStrokeMode = Enum.ApplyStrokeMode.Border })
	end
	local function bloco(pai, cor, transp)
		return novo("Frame", {
			Parent = pai, Size = UDim2.new(1, 0, 0, 0), AutomaticSize = Enum.AutomaticSize.Y,
			BackgroundColor3 = cor or tema.caixa, BackgroundTransparency = transp or 0, BorderSizePixel = 0, LayoutOrder = prox(),
		})
	end
	local function escapar(s)
		s = string.gsub(s, "&", "&amp;")
		s = string.gsub(s, "<", "&lt;")
		s = string.gsub(s, ">", "&gt;")
		return s
	end
	local function trocar(s)
		s = string.gsub(s, "%%JOGADOR%%", escapar(E.nome ~= "" and E.nome or "ouvinte"))
		s = string.gsub(s, "%%URL%%", "/" .. urlAtual)
		return s
	end
	local function texto(pai, s, op)
		op = op or {}
		return novo("TextLabel", {
			Parent = pai, BackgroundTransparency = op.fundo and 0 or 1, BackgroundColor3 = op.fundo or rgb(0, 0, 0), BorderSizePixel = 0,
			Size = op.tamanho or UDim2.new(1, 0, 0, 0), AutomaticSize = op.auto or Enum.AutomaticSize.Y,
			TextWrapped = op.quebrar ~= false, RichText = op.rico ~= false, Text = s,
			Font = op.fonte or tema.fonte, TextSize = op.tam or 17, TextColor3 = op.cor or tema.tinta,
			TextXAlignment = op.alinhar or Enum.TextXAlignment.Left, TextYAlignment = Enum.TextYAlignment.Top,
			LayoutOrder = prox(),
		})
	end
	local function botao(pai, s, fn, op)
		op = op or {}
		local b = novo("TextButton", {
			Parent = pai, Text = s, AutoButtonColor = true, Font = op.fonte or F.negrito, TextSize = op.tam or 16,
			TextColor3 = op.cor or rgb(17, 17, 17), BackgroundColor3 = op.fundo or rgb(233, 233, 233), BorderSizePixel = 0,
			Size = op.tamanho or UDim2.new(0, 0, 0, 44), AutomaticSize = op.auto or Enum.AutomaticSize.X, LayoutOrder = prox(),
			TextWrapped = op.quebrar or false, RichText = true,
		})
		if not op.semBorda then borda(b, op.corBorda or rgb(120, 120, 120), 2) end
		margem(b, op.mx or 14, 0)
		if fn then env.on(b, "Activated", fn) end
		return b
	end
	local function caixaTexto(pai, dica)
		local t = novo("TextBox", {
			Parent = pai, Text = "", PlaceholderText = dica or "", ClearTextOnFocus = false, Font = F.corpo, TextSize = 18,
			TextColor3 = rgb(17, 17, 17), PlaceholderColor3 = rgb(130, 130, 130), BackgroundColor3 = rgb(255, 255, 255), BorderSizePixel = 0,
			Size = UDim2.new(1, 0, 0, 44), TextXAlignment = Enum.TextXAlignment.Left, LayoutOrder = prox(),
		})
		borda(t, rgb(140, 140, 140), 2)
		margem(t, 8, 0)
		return t
	end
	local function linha(pai)
		local f = novo("Frame", { Parent = pai, BackgroundTransparency = 1, Size = UDim2.new(1, 0, 0, 0), AutomaticSize = Enum.AutomaticSize.Y, LayoutOrder = prox() })
		lista(f, 8, true)
		return f
	end

	-- ================================================================= tela principal
	local gui = novo("ScreenGui", { Name = "PedraFundaGui", ResetOnSpawn = false, IgnoreGuiInset = true, ZIndexBehavior = Enum.ZIndexBehavior.Sibling, DisplayOrder = 5, Parent = env.gui })
	UI.gui = gui

	-- botão do diário (sempre visível)
	local hud = novo("TextButton", {
		Parent = gui, Name = "Diario", AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.new(0.5, 0, 0, 8), Size = UDim2.new(0, 0, 0, 42),
		AutomaticSize = Enum.AutomaticSize.X, Text = "Diário (0)", Font = F.mao, TextSize = 24, TextColor3 = rgb(42, 42, 122),
		BackgroundColor3 = rgb(246, 240, 220), BorderSizePixel = 0, ZIndex = 20,
	})
	borda(hud, rgb(42, 42, 122), 2)
	margem(hud, 14, 0)
	UI._hud = hud

	-- aviso (toast)
	local toast = novo("TextLabel", {
		Parent = gui, Name = "Aviso", AnchorPoint = Vector2.new(0.5, 1), Position = UDim2.new(0.5, 0, 1, -110), Size = UDim2.new(0.9, 0, 0, 0),
		AutomaticSize = Enum.AutomaticSize.Y, BackgroundColor3 = rgb(28, 28, 58), TextColor3 = rgb(255, 255, 255), Font = F.corpo, TextSize = 16,
		TextWrapped = true, Text = "", Visible = false, ZIndex = 40, RichText = true,
	})
	novo("UISizeConstraint", { Parent = toast, MaxSize = Vector2.new(520, math.huge) })
	margem(toast, 12, 10)
	local avisoN = 0
	function UI.aviso(s, seg)
		avisoN += 1
		local meu = avisoN
		toast.Text = s
		toast.Visible = true
		env.delay(seg or 4.5, function()
			if avisoN == meu then toast.Visible = false end
		end)
	end

	-- o monitor
	local tela = novo("Frame", { Parent = gui, Name = "Computador", Size = UDim2.fromScale(1, 1), BackgroundColor3 = rgb(10, 10, 12), BorderSizePixel = 0, Visible = false, ZIndex = 10 })
	local nav = novo("Frame", {
		Parent = tela, Name = "Navegador", AnchorPoint = Vector2.new(0.5, 1), Position = UDim2.new(0.5, 0, 1, -8),
		Size = UDim2.new(1, -16, 1, -66), BackgroundColor3 = TEMAS.site.fundo, BorderSizePixel = 0, ZIndex = 10, ClipsDescendants = true,
	})
	novo("UISizeConstraint", { Parent = nav, MaxSize = Vector2.new(960, math.huge) })
	novo("UICorner", { Parent = nav, CornerRadius = UDim.new(0, 6) })
	local navPos = nav.Position

	local barra = novo("Frame", { Parent = nav, Name = "Barra", Size = UDim2.new(1, 0, 0, 44), BackgroundColor3 = rgb(232, 230, 225), BorderSizePixel = 0, ZIndex = 11 })
	local barraTxt = novo("TextLabel", {
		Parent = barra, BackgroundTransparency = 1, Position = UDim2.new(0, 8, 0, 0), Size = UDim2.new(1, -190, 1, 0), Font = F.mono, TextSize = 12,
		TextColor3 = rgb(51, 51, 51), TextXAlignment = Enum.TextXAlignment.Left, TextWrapped = true, RichText = true, ZIndex = 11, Text = "",
	})
	local bFonte = botao(barra, "&lt;/&gt;", function() UI.mostrarFonte() end, { tam = 14, mx = 8 })
	bFonte.AnchorPoint = Vector2.new(1, 0.5)
	bFonte.Position = UDim2.new(1, -96, 0.5, 0)
	bFonte.Size = UDim2.new(0, 0, 0, 36)
	bFonte.ZIndex = 12
	local bSair = botao(barra, "Sair ✕", function() UI.fechar() end, { tam = 14, mx = 10, fundo = rgb(200, 60, 60), cor = rgb(255, 255, 255) })
	bSair.AnchorPoint = Vector2.new(1, 0.5)
	bSair.Position = UDim2.new(1, -6, 0.5, 0)
	bSair.Size = UDim2.new(0, 0, 0, 36)
	bSair.ZIndex = 12

	local pag = novo("ScrollingFrame", {
		Parent = nav, Name = "Pagina", Position = UDim2.new(0, 0, 0, 44), Size = UDim2.new(1, 0, 1, -44), BackgroundTransparency = 1,
		BorderSizePixel = 0, ScrollBarThickness = 8, CanvasSize = UDim2.new(0, 0, 0, 0), AutomaticCanvasSize = Enum.AutomaticSize.Y,
		ScrollingDirection = Enum.ScrollingDirection.Y, ZIndex = 10,
	})

	-- estática das falhas
	local estatica = novo("Frame", { Parent = gui, Name = "Estatica", Size = UDim2.fromScale(1, 1), BackgroundColor3 = rgb(200, 200, 200), BackgroundTransparency = 1, BorderSizePixel = 0, ZIndex = 45, Visible = false })
	for i = 1, 14 do
		novo("Frame", { Parent = estatica, Position = UDim2.new(0, 0, (i - 1) / 14, 0), Size = UDim2.new(1, 0, 0, 3), BackgroundColor3 = rgb(0, 0, 0), BackgroundTransparency = 0.6, BorderSizePixel = 0, ZIndex = 45 })
	end

	-- janela modal (código-fonte, fotos)
	local modal = novo("Frame", { Parent = gui, Name = "Modal", Size = UDim2.fromScale(1, 1), BackgroundColor3 = rgb(0, 0, 0), BackgroundTransparency = 0.35, Visible = false, ZIndex = 30, BorderSizePixel = 0 })
	local mCaixa = novo("Frame", { Parent = modal, AnchorPoint = Vector2.new(0.5, 1), Position = UDim2.new(0.5, 0, 1, -10), Size = UDim2.new(1, -20, 1, -72), BackgroundColor3 = rgb(255, 255, 255), BorderSizePixel = 0, ZIndex = 31 })
	novo("UISizeConstraint", { Parent = mCaixa, MaxSize = Vector2.new(760, math.huge) })
	local mBarra = novo("Frame", { Parent = mCaixa, Size = UDim2.new(1, 0, 0, 40), BackgroundColor3 = rgb(0, 0, 128), BorderSizePixel = 0, ZIndex = 32 })
	local mTit = novo("TextLabel", { Parent = mBarra, BackgroundTransparency = 1, Position = UDim2.new(0, 10, 0, 0), Size = UDim2.new(1, -70, 1, 0), Font = F.negrito, TextSize = 14, TextColor3 = rgb(255, 255, 255), TextXAlignment = Enum.TextXAlignment.Left, TextTruncate = Enum.TextTruncate.AtEnd, ZIndex = 32, Text = "" })
	local mFechar = botao(mBarra, "✕", function() UI.fecharModal() end, { tam = 16, mx = 12 })
	mFechar.AnchorPoint = Vector2.new(1, 0.5)
	mFechar.Position = UDim2.new(1, -4, 0.5, 0)
	mFechar.Size = UDim2.new(0, 0, 0, 34)
	mFechar.ZIndex = 33
	local mCorpo = novo("ScrollingFrame", { Parent = mCaixa, Position = UDim2.new(0, 0, 0, 40), Size = UDim2.new(1, 0, 1, -40), BackgroundTransparency = 1, BorderSizePixel = 0, ScrollBarThickness = 8, CanvasSize = UDim2.new(), AutomaticCanvasSize = Enum.AutomaticSize.Y, ZIndex = 31 })
	function UI.abrirModal(titulo, montar)
		for _, c in mCorpo:GetChildren() do c:Destroy() end
		lista(mCorpo, 8)
		margem(mCorpo, 10)
		mTit.Text = titulo
		local antes = tema
		tema = TEMAS.site
		montar(mCorpo)
		tema = antes
		for _, d in mCorpo:GetDescendants() do
			if d:IsA("GuiObject") then d.ZIndex = 32 end
		end
		modal.Visible = true
	end
	function UI.fecharModal()
		modal.Visible = false
	end

	-- ================================================================= fotos desenhadas
	local function corFoto(c, brilho, frio)
		local r, g, b
		if type(c) == "table" then
			r, g, b = c[1], c[2], c[3]
		elseif frio then
			r, g, b = c * 0.9, c * 0.92, c * 0.95
		else
			r, g, b = c, c * 0.86, c * 0.66
		end
		brilho = brilho or 1
		return rgb(math.min(255, math.floor(r * brilho)), math.min(255, math.floor(g * brilho)), math.min(255, math.floor(b * brilho)))
	end
	local function desenharFoto(pai, formas, frio)
		local quadro = novo("Frame", { Parent = pai, Size = UDim2.new(1, 0, 1, 0), BackgroundColor3 = rgb(226, 218, 198), BorderSizePixel = 0, ClipsDescendants = true, LayoutOrder = prox() })
		novo("UIAspectRatioConstraint", { Parent = quadro, AspectRatio = 4 / 3 })
		local pecas = {}
		for i, f in formas do
			local cor = f[5]
			local inst
			if f.forma == "txt" then
				inst = novo("TextLabel", { Parent = quadro, BackgroundTransparency = 1, Text = f.texto, Font = Enum.Font.GothamBlack, TextScaled = true })
			else
				inst = novo("Frame", { Parent = quadro, BorderSizePixel = 0 })
				if f.forma == "circ" then novo("UICorner", { Parent = inst, CornerRadius = UDim.new(0.5, 0) }) end
			end
			inst.Position = UDim2.fromScale(f[1], f[2])
			inst.Size = UDim2.fromScale(f[3], f[4])
			inst.Rotation = f.rot or 0
			inst.ZIndex = 1 + i
			table.insert(pecas, { inst = inst, cor = cor, txt = f.forma == "txt" })
		end
		-- grão e vinheta
		local vinheta = novo("Frame", { Parent = quadro, Size = UDim2.fromScale(1, 1), BackgroundColor3 = rgb(0, 0, 0), BackgroundTransparency = 0, BorderSizePixel = 0, ZIndex = 200 })
		novo("UIGradient", { Parent = vinheta, Transparency = NumberSequence.new({ NumberSequenceKeypoint.new(0, 0.55), NumberSequenceKeypoint.new(0.25, 1), NumberSequenceKeypoint.new(0.75, 1), NumberSequenceKeypoint.new(1, 0.55) }) })
		local function pintar(brilho)
			for _, p in pecas do
				local c = corFoto(p.cor, brilho, frio)
				if p.txt then p.inst.TextColor3 = c else p.inst.BackgroundColor3 = c end
			end
			vinheta.BackgroundTransparency = brilho > 1 and 0.6 or 0
		end
		pintar(1)
		return quadro, pintar
	end

	-- ================================================================= blocos
	local render -- declarada antes para os blocos aninhados
	local function visivel(b)
		if b.ch and E.ch < b.ch then return false end
		if b.chmax and (E.ch > b.chmax or E.fim) then return false end
		if b.fim and not E.fim then return false end
		if b.nfim and E.fim then return false end
		return true
	end

	local WIDGETS = {}
	local BLOCOS = {}

	BLOCOS.h1 = function(pai, b)
		texto(pai, trocar(b[2]), { fonte = F.titulo, tam = 26 })
	end
	BLOCOS.h2 = function(pai, b)
		texto(pai, trocar(b[2]), { fonte = F.titulo, tam = 20 })
	end
	BLOCOS.p = function(pai, b)
		local e = b.estilo
		local op = {}
		if e == "sutil" then op.cor = rgb(120, 120, 120); op.tam = 15
		elseif e == "erro" then op.cor = VERM
		elseif e == "memoria" then op.fundo = rgb(17, 17, 17); op.cor = rgb(238, 238, 238)
		elseif e == "mono" then op.fonte = F.mono; op.tam = 14
		elseif e == "sussurro" then op.cor = rgb(244, 244, 244); op.tam = 14
		elseif e == "citacao" then op.tam = 19; op.fonte = F.titulo
		elseif e == "afundado" then op.fundo = rgb(255, 255, 255); op.tam = 15
		end
		local l = texto(pai, trocar(b[2]), op)
		if op.fundo then margem(l, 8, 6) end
	end
	BLOCOS.caixa = function(pai, b)
		local cx = bloco(pai, b.estilo == "cinza" and rgb(241, 239, 232) or tema.caixa)
		borda(cx, tema.borda, 1)
		lista(cx, 6)
		local cab = texto(cx, "<b>" .. b[2] .. "</b>", { fundo = b.estilo == "cinza" and rgb(100, 100, 100) or tema.cab, cor = tema.cabTinta, tam = 15 })
		margem(cab, 10, 6)
		local dentro = bloco(cx, nil, 1)
		lista(dentro, 8)
		margem(dentro, 10, 4)
		render(dentro, b[3])
	end
	BLOCOS.itens = function(pai, b)
		for i, s in b[2] do
			texto(pai, (b.numerada and (i .. ". ") or "• ") .. s, { fonte = b.numerada and F.maquina or nil })
		end
	end
	BLOCOS.tabela = function(pai, b)
		local larg = { 0.26, 0.44, 0.3 }
		for _, linhaT in b[2] do
			if visivel(linhaT) then
				local l = bloco(pai, linhaT.cab and rgb(239, 233, 214) or (linhaT.fim and rgb(17, 17, 17) or rgb(250, 247, 238)))
				lista(l, 0, true).Wraps = false
				for i = 1, 3 do
					local c = texto(l, linhaT.cab and ("<b>" .. linhaT[i] .. "</b>") or linhaT[i], { tam = 14, tamanho = UDim2.new(larg[i], 0, 0, 0), cor = linhaT.fim and rgb(240, 240, 240) or nil })
					margem(c, 5, 5)
				end
				borda(l, tema.borda, 1)
			end
		end
	end
	BLOCOS.recado = function(pai, b)
		local estranho = b.estilo == "estranho"
		local r = bloco(pai, estranho and rgb(15, 15, 18) or rgb(255, 255, 255))
		borda(r, estranho and rgb(0, 0, 0) or (b.estilo == "equipe" and tema.cab or tema.borda), b.estilo == "equipe" and 2 or 1)
		lista(r, 4)
		margem(r, 10, 8)
		local cor = estranho and rgb(217, 217, 217) or nil
		local nome = trocar(b[2])
		texto(r, "<b>" .. nome .. "</b>" .. (b[3] ~= "" and (" · " .. b[3]) or "") .. "  <font color=\"#888888\">" .. b[4] .. "</font>", { tam = 14, cor = cor, fonte = estranho and F.mono or nil })
		texto(r, b[5], { cor = cor, fonte = estranho and F.mono or nil })
	end
	BLOCOS.segredo = function(pai, b)
		-- frase escrita na mesma cor do fundo: só aparece ao tocar e segurar
		local s = novo("TextButton", {
			Parent = pai, AutoButtonColor = false, Text = b[3], Font = tema.fonte, TextSize = 17, TextColor3 = tema.caixa, BackgroundColor3 = tema.caixa,
			BorderSizePixel = 0, Size = UDim2.new(1, 0, 0, 0), AutomaticSize = Enum.AutomaticSize.Y, TextWrapped = true,
			TextXAlignment = Enum.TextXAlignment.Left, LayoutOrder = prox(), Name = "Segredo",
		})
		local segurando = 0
		local function revelar()
			s.TextColor3 = rgb(138, 0, 0)
			s.BackgroundColor3 = rgb(255, 239, 122)
			UI.pista(b[2])
		end
		UI._revelarSegredo = revelar
		env.on(s, "InputBegan", function(input)
			local t = input.UserInputType
			if t == Enum.UserInputType.MouseButton1 or t == Enum.UserInputType.Touch then
				segurando += 1
				local meu = segurando
				s.BackgroundColor3 = rgb(250, 250, 240)
				env.delay(0.8, function()
					if segurando == meu then revelar() end
				end)
			end
		end)
		env.on(s, "InputEnded", function()
			segurando += 1
			if not temPista(b[2]) then s.BackgroundColor3 = tema.caixa end
		end)
		if temPista(b[2]) then
			-- quem já achou continua vendo
			s.TextColor3 = rgb(138, 0, 0)
			s.BackgroundColor3 = rgb(255, 239, 122)
		end
	end
	BLOCOS.regras = function(pai, b)
		-- texto palavra por palavra, para o ponto final virar um botão no meio da frase
		local cx = bloco(pai, rgb(255, 246, 204))
		borda(cx, rgb(201, 164, 0), 1)
		margem(cx, 10, 8)
		local l = lista(cx, 0, true)
		l.Padding = UDim.new(0, 5)
		local primeira = true
		for palavra in string.gmatch(b[2], "%S+") do
			novo("TextLabel", {
				Parent = cx, BackgroundTransparency = 1, Text = primeira and "<b>" .. palavra or palavra, RichText = true, Font = F.corpo, TextSize = 15,
				TextColor3 = tema.tinta, AutomaticSize = Enum.AutomaticSize.XY, Size = UDim2.new(), LayoutOrder = prox(),
			})
			if palavra == "Mural:" then primeira = false end
		end
		local ponto = novo("TextButton", {
			Parent = cx, Name = "Ponto", BackgroundTransparency = 1, Text = ".", Font = F.corpo, TextSize = 15, TextColor3 = tema.tinta,
			AutoButtonColor = false, Size = UDim2.new(0, 14, 0, 18), LayoutOrder = prox(),
		})
		-- área de toque maior que o ponto
		novo("TextButton", { Parent = ponto, BackgroundTransparency = 1, Text = "", Size = UDim2.new(0, 40, 0, 40), Position = UDim2.new(0.5, -20, 0.5, -20), Name = "Area" })
		local function ir() UI.ir("moderacao") end
		env.on(ponto, "Activated", ir)
		env.on(ponto:FindFirstChild("Area"), "Activated", ir)
	end
	BLOCOS.foto = function(pai, b)
		local fig = bloco(pai, nil, 1)
		lista(fig, 4)
		local caixa = novo("TextButton", { Parent = fig, Text = "", AutoButtonColor = true, Size = UDim2.new(0.7, 0, 0, 0), BackgroundTransparency = 1, LayoutOrder = prox() })
		novo("UIAspectRatioConstraint", { Parent = caixa, AspectRatio = 4 / 3 })
		novo("UISizeConstraint", { Parent = caixa, MaxSize = Vector2.new(360, 270) })
		local q = desenharFoto(caixa, P.FOTOS[b[2]])
		q.Size = UDim2.fromScale(1, 1)
		texto(fig, b[3], { tam = 14, cor = rgb(68, 68, 68) })
		env.on(caixa, "Activated", function()
			UI.abrirModal("Galeria — foto", function(m)
				local q2 = desenharFoto(m, P.FOTOS[b[2]])
				q2.SizeConstraint = Enum.SizeConstraint.RelativeXX
				q2.Size = UDim2.fromScale(1, 0.75)
				texto(m, b[3])
			end)
		end)
	end
	BLOCOS.mod = function(pai, b)
		local it = bloco(pai, b.estilo == "nota" and rgb(255, 248, 216) or rgb(255, 255, 255))
		borda(it, tema.borda, 1)
		lista(it, 4)
		margem(it, 10, 8)
		texto(it, b[2], { tam = 13, cor = rgb(85, 85, 102) })
		if b.bin then
			texto(it, b[3], { fonte = F.mono, tam = 18, cor = rgb(68, 255, 68), fundo = rgb(0, 0, 0) })
		else
			texto(it, b[3])
		end
		if b[4] ~= "" then texto(it, b[4], { tam = 13, cor = rgb(170, 0, 0) }) end
	end
	BLOCOS.link = function(pai, b)
		local l = botao(pai, "<u>" .. b[3] .. "</u>", function() UI.ir(b[2]) end, { semBorda = true, fundo = tema.fundo, cor = tema.link, fonte = F.corpo })
		l.BackgroundTransparency = 1
	end
	BLOCOS.widget = function(pai, b)
		local w = WIDGETS[b[2]]
		if w then w(pai, b) end
	end

	render = function(pai, blocos)
		for _, b in blocos do
			if visivel(b) then
				local f = BLOCOS[b[1]]
				if f then f(pai, b) end
			end
		end
	end

	-- ================================================================= moldura do site
	local letreiroN = 0
	local function topoSite(pai)
		local topo = bloco(pai, AZUL)
		lista(topo, 8)
		margem(topo, 12, 10)
		local logo = bloco(topo, nil, 1)
		lista(logo, 12, true).VerticalAlignment = Enum.VerticalAlignment.Center
		local freq = texto(logo, "<b>87,9</b>", { fonte = F.titulo, tam = 30, cor = AZUL, fundo = OURO, auto = Enum.AutomaticSize.XY, tamanho = UDim2.new(), quebrar = false })
		freq.Rotation = -3
		margem(freq, 8, 6)
		local nome = bloco(logo, nil, 1)
		nome.Size = UDim2.new(0.7, 0, 0, 0)
		lista(nome, 2)
		texto(nome, "<b>Rádio Pedra Funda FM</b>", { fonte = F.titulo, tam = 21, cor = rgb(255, 255, 255) })
		texto(nome, "A voz do Vale do Ribeirão Escuro", { tam = 14, cor = rgb(255, 233, 168) })
		-- letreiro correndo
		local faixa = novo("Frame", { Parent = topo, Size = UDim2.new(1, 0, 0, 26), BackgroundColor3 = rgb(0, 0, 0), BorderSizePixel = 0, ClipsDescendants = true, LayoutOrder = prox() })
		local msg = ""
		for _, l in P.LETREIRO do
			if visivel(l) then msg = msg .. l[1] .. "     " end
		end
		local corre = novo("TextLabel", { Parent = faixa, BackgroundTransparency = 1, Text = msg, Font = F.negrito, TextSize = 14, TextColor3 = OURO, AutomaticSize = Enum.AutomaticSize.X, Size = UDim2.new(0, 0, 1, 0), Position = UDim2.new(1, 0, 0, 0) })
		letreiroN += 1
		local meu = letreiroN
		if env.animar then
			env.spawn(function()
				local x = 0
				while letreiroN == meu and corre.Parent do
					x -= 2
					local larg = corre.AbsoluteSize.X
					if larg > 0 and x < -(larg + faixa.AbsoluteSize.X) then x = 0 end
					corre.Position = UDim2.new(1, x, 0, 0)
					env.esperar(1 / 30)
				end
			end)
		end
		-- menu
		local menu = bloco(pai, rgb(201, 194, 173))
		lista(menu, 2, true)
		margem(menu, 4, 4)
		for _, m in P.MENU do
			local ativo = m[1] == paginaAtual
			botao(menu, m[2], function() UI.ir(m[1]) end, {
				tam = 14, mx = 10, semBorda = true, fundo = ativo and AZUL or rgb(201, 194, 173),
				cor = ativo and rgb(255, 255, 255) or (m[1] == "aovivo" and VERM or AZUL),
			})
		end
	end
	local function rodapeSite(pai)
		local r = bloco(pai, rgb(239, 233, 214))
		lista(r, 4).HorizontalAlignment = Enum.HorizontalAlignment.Center
		margem(r, 10, 10)
		texto(r, P.RODAPE, { tam = 13, alinhar = Enum.TextXAlignment.Center, cor = rgb(68, 68, 68) })
		local bf = botao(r, "<u>[ ver código-fonte ]</u>", function() UI.mostrarFonte() end, { semBorda = true, fundo = rgb(239, 233, 214), cor = TEMAS.site.link, fonte = F.corpo, tam = 14 })
		bf.Name = "VerCodigo"
		texto(r, "Anel das Rádios do Vale: « anterior | próximo »", { tam = 13, alinhar = Enum.TextXAlignment.Center, cor = rgb(68, 68, 68) })
		texto(r, "Você é o visitante nº <font face=\"RobotoMono\" color=\"#44ff44\"><b> " .. (E.fim and "000014" or P.CONTADOR[E.ch]) .. " </b></font>", { tam = 14, alinhar = Enum.TextXAlignment.Center })
	end

	-- ================================================================= navegação
	local SITE = { inicio = true, mural = true, galeria = true, aovivo = true, contato = true, modlogin = true }
	local paradas = {}
	local function pararTudo()
		for _, f in paradas do pcall(f) end
		table.clear(paradas)
		env.pararSons()
	end

	local function limpar()
		for _, c in pag:GetChildren() do c:Destroy() end
		lista(pag, 10)
		margem(pag, 8, 8)
		ordem = 0
	end

	function UI.ir(id)
		pararTudo()
		UI.fecharModal()
		local dados, nome = nil, id
		if id == "diario" then
			dados = { tema = "diario", fonte = "<!-- este caderno é seu -->", blocos = { { "widget", "diario" } } }
		elseif P.PAGINAS[id] and id ~= "modlogin" then
			dados = P.PAGINAS[id]
		else
			dados = chamar("pagina", id)
			if not dados and id == "moderacao" then
				dados, nome = P.PAGINAS.modlogin, "modlogin"
			end
		end
		if not dados then
			dados, nome = P.PAGINAS["404"], "404"
		end
		paginaAtual = nome
		urlAtual = id == "inicio" and "" or id
		fonteAtual = dados.fonte or ""
		tema = TEMAS[dados.tema] or TEMAS.site
		nav.BackgroundColor3 = tema.fundo
		pag.BackgroundColor3 = tema.fundo
		barraTxt.Text = "<b><font color=\"#7a1010\">Arquivo da Rede</font></b> · captura de 14 ago 2006 · "
			.. (E.fim and "03:17 · fim da captura" or P.HORA[E.ch]) .. "\nwww.radiopedrafunda.com.br/" .. urlAtual
		limpar()
		if SITE[nome] then
			topoSite(pag)
		elseif dados.titulo then
			local t = texto(pag, "<b>" .. dados.titulo .. "</b>", { fundo = tema.cab, cor = tema.cabTinta, tam = 16 })
			margem(t, 8, 6)
		end
		local corpo = bloco(pag, nil, 1)
		lista(corpo, 10)
		margem(corpo, 6, 4)
		UI._dados = dados
		render(corpo, dados.blocos)
		if SITE[nome] then rodapeSite(pag) end
		pag.CanvasPosition = Vector2.new(0, 0)
		-- pistas de quem só visita a página
		if dados.pista then UI.pista(dados.pista, true) end
		for _, p in dados.pistasAoAbrir or {} do UI.pista(p) end
		if env.aoIr then env.aoIr(nome) end
		return nome
	end

	function UI.abrir(id)
		tela.Visible = true
		hud.Visible = true
		if env.travar then env.travar(true) end
		UI.ir(id or paginaAtual or "inicio")
	end
	function UI.fechar()
		pararTudo()
		tela.Visible = false
		UI.fecharModal()
		if env.travar then env.travar(false) end
	end
	function UI.aberto()
		return tela.Visible
	end
	function UI.pagina()
		return paginaAtual
	end
	function UI.estado()
		return E
	end

	function UI.pista(id, quieto)
		if temPista(id) then return end
		local v = chamar("pista", id)
		if type(v) ~= "table" then return end
		local nova = nil
		for _, c in v.clues do
			if c.id == id then nova = c.nota end
		end
		atualizar(v)
		if nova and not quieto then
			UI.aviso("<b>Anotado no diário:</b> " .. (string.len(nova) > 120 and (string.sub(nova, 1, 117) .. "…") or nova))
			env.som("Papel")
		end
	end

	function UI.mostrarFonte()
		local s = escapar(fonteAtual)
		s = string.gsub(s, "&lt;!%-%-.-%-%-&gt;", function(m)
			return "<font color=\"#008000\">" .. m .. "</font>"
		end)
		UI.abrirModal("Código-fonte — www.radiopedrafunda.com.br/" .. urlAtual, function(m)
			texto(m, s, { fonte = F.mono, tam = 13 })
		end)
		if paginaAtual == "inicio" then UI.pista("c1-codigo") end
	end

	-- ================================================================= widgets
	local function msgLabel(pai)
		return texto(pai, "", { tam = 14, cor = VERM })
	end

	WIDGETS.login = function(pai)
		texto(pai, "Usuário", { tam = 14 })
		local u = caixaTexto(pai, "usuário")
		u.Name = "Usuario"
		texto(pai, "Senha", { tam = 14 })
		local s = caixaTexto(pai, "senha")
		s.Name = "Senha"
		local msg = msgLabel(pai)
		local b = botao(pai, "Entrar", function()
			local ok = chamar("responder", "painel", u.Text .. "\n" .. s.Text)
			if ok then
				atualizar(chamar("estado"))
				msg.TextColor3 = rgb(10, 122, 47)
				msg.Text = "Acesso liberado. Carregando painel..."
				env.som("Bip")
				env.delay(0.6, function() UI.ir("painel") end)
			else
				msg.TextColor3 = VERM
				msg.Text = "Usuário ou senha inválidos."
				env.som("Erro")
			end
		end)
		b.Name = "Entrar"
	end

	WIDGETS.enquete = function(pai)
		local nomes = { "Bom Dia, Vale!", "Manhã Feliz", "Tarde Sertaneja", "Noite Romântica", "Madrugada Funda" }
		local area = bloco(pai, nil, 1)
		lista(area, 6)
		local function resultado(v)
			for _, c in area:GetChildren() do
				if not c:IsA("UIListLayout") then c:Destroy() end
			end
			local base = { 34, 51, 47, 29, 13 }
			base[v + 1] += 1
			local maior = 52
			for i, n in nomes do
				texto(area, n .. " — " .. base[i] .. " votos" .. (i == 5 and " <font color=\"#c8102e\">(todos às 03:17)</font>" or ""), { tam = 13 })
				novo("Frame", { Parent = area, Size = UDim2.new(base[i] / maior, 0, 0, 10), BackgroundColor3 = rgb(35, 64, 122), BorderSizePixel = 0, LayoutOrder = prox() })
			end
		end
		if E.voto ~= nil then
			resultado(E.voto)
			return
		end
		texto(area, "Qual o seu programa favorito?", { tam = 15 })
		for i, n in nomes do
			botao(area, n, function()
				chamar("voto", i - 1)
				E.voto = i - 1
				resultado(i - 1)
			end, { tam = 14, fonte = F.corpo })
		end
	end

	WIDGETS.albumSenha = function(pai)
		local t = caixaTexto(pai, "senha do álbum")
		t.Name = "SenhaAlbum"
		local msg = msgLabel(pai)
		botao(pai, "Abrir álbum", function()
			if chamar("responder", "album", t.Text) then
				atualizar(chamar("estado"))
				msg.TextColor3 = rgb(10, 122, 47)
				msg.Text = "Senha correta. Abrindo álbum..."
				env.som("Sino")
				env.delay(0.8, function() UI.ir("album") end)
			else
				msg.Text = "Senha incorreta."
				env.som("Erro")
			end
		end).Name = "AbrirAlbum"
	end

	WIDGETS.modSenha = function(pai)
		UI.pista("c2-link", true)
		local t = caixaTexto(pai, "senha da moderação")
		t.Name = "SenhaMod"
		local msg = msgLabel(pai)
		botao(pai, "Entrar", function()
			if chamar("responder", "moderacao", t.Text) then
				atualizar(chamar("estado"))
				env.som("Bip")
				UI.ir("moderacao")
			else
				msg.Text = "Senha incorreta."
				env.som("Erro")
			end
		end).Name = "EntrarMod"
	end

	WIDGETS.contato = function(pai)
		texto(pai, "Seu nome", { tam = 14 })
		caixaTexto(pai, "nome")
		texto(pai, "Mensagem", { tam = 14 })
		local m = caixaTexto(pai, "mensagem")
		local msg = msgLabel(pai)
		botao(pai, "Enviar", function()
			m.Text = ""
			if E.ch < 3 then
				msg.TextColor3 = rgb(10, 122, 47)
				msg.Text = "Mensagem enviada! Responderemos em breve."
			else
				msg.TextColor3 = VERM
				msg.Text = "Mensagem devolvida: a caixa de lucio@radiopedrafunda.com.br está cheia. 1.987 mensagens não lidas."
			end
		end)
	end

	-- -------------------------------------------------- player / sintonizador
	WIDGETS.player = function(pai)
		local caixa = bloco(pai, rgb(40, 43, 50))
		novo("UICorner", { Parent = caixa, CornerRadius = UDim.new(0, 12) })
		lista(caixa, 8)
		margem(caixa, 12, 12)
		texto(caixa, "<b>RádioNet Player 2.0</b> beta", { tam = 14, cor = rgb(159, 210, 255) })
		local visor = bloco(caixa, rgb(16, 32, 16))
		lista(visor, 2)
		margem(visor, 10, 8)
		local vFreq = texto(visor, "", { fonte = F.mono, tam = 40, cor = rgb(125, 255, 125) })
		vFreq.Name = "Frequencia"
		local vStatus = texto(visor, "Parado", { fonte = F.mono, tam = 14, cor = rgb(125, 255, 125) })
		vStatus.Name = "Status"
		local barras = novo("Frame", { Parent = visor, Size = UDim2.new(1, 0, 0, 28), BackgroundTransparency = 1, LayoutOrder = prox() })
		local listaB = lista(barras, 2, true)
		listaB.Wraps = false
		listaB.VerticalAlignment = Enum.VerticalAlignment.Bottom
		local bs = {}
		for i = 1, 24 do
			bs[i] = novo("Frame", { Parent = barras, Size = UDim2.new(1 / 24, -2, 0.05, 0), BackgroundColor3 = rgb(63, 191, 63), BorderSizePixel = 0, LayoutOrder = i })
		end
		local freq = 879
		local tocando = false
		local msg = texto(caixa, "", { tam = 14, cor = rgb(255, 210, 122) })
		local sinal
		local function pegou()
			return freq == 987 and E.keys.album
		end
		local animN = 0
		local function atualizarVisor()
			vFreq.Text = string.format("%d,%d <font size=\"16\">MHz</font>", freq // 10, freq % 10)
			msg.Text = ""
			sinal.Visible = false
			if freq == 879 then
				vStatus.Text = "Rádio Pedra Funda — fora do ar desde 14/08/2006"
			elseif pegou() then
				vStatus.Text = "SINAL DETECTADO · origem desconhecida"
				msg.Text = "Tem alguém falando debaixo do chiado."
				sinal.Visible = true
			else
				vStatus.Text = tocando and "Sem sinal" or "Parado"
			end
			if tocando then
				env.pararSons()
				if pegou() then
					env.som("Chiado", 0.3); env.som("Murmurio"); env.som("Sino")
				else
					env.som("Chiado", freq == 879 and 0.4 or 0.8)
				end
			end
		end
		local function animar()
			animN += 1
			local meu = animN
			if not env.animar then return end
			env.spawn(function()
				while animN == meu and tocando and caixa.Parent do
					local alto = pegou() and 1 or 0.45
					for _, b in bs do
						b.Size = UDim2.new(1 / 24, -2, 0.05 + math.random() * 0.9 * alto, 0)
					end
					env.esperar(0.12)
				end
				for _, b in bs do b.Size = UDim2.new(1 / 24, -2, 0.05, 0) end
			end)
		end
		local dial = linha(caixa)
		local function mudar(d)
			freq = math.clamp(freq + d, 760, 1080)
			atualizarVisor()
		end
		botao(dial, "◀◀", function() mudar(-10) end, { mx = 10 })
		botao(dial, "◀", function() mudar(-1) end, { mx = 12 }).Name = "Menos"
		botao(dial, "▶", function() mudar(1) end, { mx = 12 }).Name = "Mais"
		botao(dial, "▶▶", function() mudar(10) end, { mx = 10 })
		texto(caixa, "Frequência (76,0 a 108,0)", { tam = 14, cor = rgb(204, 204, 204) })
		local campo = caixaTexto(caixa, "ex.: 87,9")
		campo.Name = "CampoFreq"
		local controles = linha(caixa)
		botao(controles, "Sintonizar", function()
			local t = string.gsub(string.gsub(campo.Text, ",", "."), "[^%d%.]", "")
			local n = tonumber(t)
			local x = nil
			if n then
				if string.find(t, "%.") then x = math.floor(n * 10 + 0.5)
				elseif n >= 760 then x = math.floor(n)
				else x = math.floor(n * 10 + 0.5) end
			end
			if not x or x < 760 or x > 1080 then
				msg.Text = "Frequência fora da faixa (76,0 a 108,0)."
				return
			end
			freq = x
			if not tocando then
				tocando = true
				animar()
			end
			atualizarVisor()
		end).Name = "Sintonizar"
		botao(controles, "▶ Tocar", function()
			tocando = true
			animar()
			atualizarVisor()
		end)
		botao(controles, "■ Parar", function()
			tocando = false
			env.pararSons()
			atualizarVisor()
		end)
		sinal = botao(caixa, "Ouvir o sinal", function()
			if chamar("responder", "transmissao", "987") then
				atualizar(chamar("estado"))
				msg.Text = "sintonizando..."
				env.pararSons()
				env.som("Sino")
				UI.falha(true)
				env.delay(0.9, function() UI.ir("transmissao") end)
			end
		end, { fundo = rgb(90, 0, 0), cor = rgb(255, 255, 255), corBorda = rgb(170, 51, 51), tamanho = UDim2.new(1, 0, 0, 48), auto = Enum.AutomaticSize.None })
		sinal.Name = "OuvirSinal"
		table.insert(paradas, function() tocando = false; animN += 1 end)
		atualizarVisor()
	end

	-- -------------------------------------------------- painel: arquivos
	WIDGETS.arquivos = function(pai)
		local dados = UI._dados.arquivos
		local vista = bloco(pai, rgb(0, 0, 0))
		local corrida = 0
		local function limparVista()
			for _, c in vista:GetChildren() do c:Destroy() end
			lista(vista, 6)
			margem(vista, 10, 10)
		end
		local function abrir(id)
			corrida += 1
			local minha = corrida
			env.pararSons()
			limparVista()
			local verde = rgb(125, 255, 125)
			if id == "vinheta" then
				texto(vista, "▶ vinheta_madrugada.wav", { fonte = F.mono, tam = 14, cor = verde })
				texto(vista, dados.vinheta, { cor = rgb(220, 220, 220) })
				env.som("Vinheta")
			elseif id == "notas" then
				texto(vista, "notas_lucio.txt — aberto com erros", { fonte = F.mono, tam = 14, cor = verde })
				texto(vista, escapar(dados.notas), { fonte = F.mono, tam = 13, cor = rgb(207, 207, 207) })
				UI.pista("c2-notas")
			elseif id == "gravacao" then
				texto(vista, "▶ gravacao_0317_noite12.wav <font color=\"#ff5555\">[setores danificados]</font>", { fonte = F.mono, tam = 14, cor = verde })
				local trilho = novo("Frame", { Parent = vista, Size = UDim2.new(1, 0, 0, 10), BackgroundTransparency = 1, LayoutOrder = prox() })
				borda(trilho, verde, 1)
				local prog = novo("Frame", { Parent = trilho, Size = UDim2.new(0, 0, 1, 0), BackgroundColor3 = verde, BorderSizePixel = 0 })
				texto(vista, "<b>Transcrição automática — VozTexto 2.0 (beta)</b>", { tam = 13, cor = rgb(255, 210, 122) })
				local alvo = texto(vista, "", { cor = rgb(255, 255, 255), fonte = F.mono, tam = 15, rico = false })
				alvo.Name = "Transcricao"
				env.som("Chiado", 0.6); env.som("Murmurio"); env.som("Sino")
				env.spawn(function()
					local txt = dados.gravacao
					local partes = {}
					for _, cp in utf8.codes(txt) do table.insert(partes, utf8.char(cp)) end
					for i = 1, #partes do
						if minha ~= corrida or not alvo.Parent then return end
						alvo.Text = table.concat(partes, "", 1, i)
						prog.Size = UDim2.new(i / #partes, 0, 1, 0)
						if math.random() < 0.03 then UI.falha() end
						env.esperar(0.08)
					end
					env.pararSons()
					texto(vista, "[fim do arquivo — 00:14 — idioma detectado: português (invertido?)]", { tam = 13, cor = rgb(255, 85, 85), fonte = F.mono })
					UI.pista("c2-transc")
				end)
			end
		end
		local itens = {
			{ "vinheta", "[wav] vinheta_madrugada.wav", "212 KB" },
			{ "gravacao", "[wav] gravacao_0317_noite12.wav", "arquivo corrompido" },
			{ "notas", "[txt] notas_lucio.txt", "arquivo corrompido" },
		}
		for _, it in itens do
			local l = linha(pai)
			botao(l, it[2], function() abrir(it[1]) end, { fonte = F.mono, tam = 14, mx = 8 }).Name = "Arq_" .. it[1]
			texto(l, it[3], { tam = 13, cor = it[3] == "212 KB" and rgb(60, 60, 60) or VERM, auto = Enum.AutomaticSize.XY, tamanho = UDim2.new() })
		end
		vista.LayoutOrder = prox()
		limparVista()
		texto(vista, "Selecione um arquivo.", { tam = 13, cor = rgb(150, 150, 150), fonte = F.mono })
		table.insert(paradas, function() corrida += 1 end)
	end

	-- -------------------------------------------------- álbum: FotoVisor
	WIDGETS.fotovisor = function(pai)
		local fotos = UI._dados.fotos
		local palco = bloco(pai, rgb(13, 13, 13))
		margem(palco, 8, 8)
		local area = novo("Frame", { Parent = palco, Size = UDim2.new(1, 0, 0, 0), AutomaticSize = Enum.AutomaticSize.Y, BackgroundTransparency = 1 })
		novo("UISizeConstraint", { Parent = area, MaxSize = Vector2.new(560, math.huge) })
		local leg = texto(pai, "", { cor = rgb(221, 221, 221) })
		local navL = linha(pai)
		local ajuste = linha(pai)
		local i, brilho, verso = 1, 1, false
		local pintar, versoF
		local num
		local function mostrarSegredo()
			local f = fotos[i]
			if f.segredo and brilho >= 6 and not verso and not temPista(f.pista) then
				env.som("Sino")
				UI.falha(true)
				UI.pista(f.pista)
			end
		end
		local function desenhar()
			for _, c in area:GetChildren() do
				if not c:IsA("UISizeConstraint") then c:Destroy() end
			end
			local f = fotos[i]
			local q
			q, pintar = desenharFoto(area, f.formas, f.frio)
			q.SizeConstraint = Enum.SizeConstraint.RelativeXX
			q.Size = UDim2.fromScale(1, 0.75)
			q.Name = "Foto"
			versoF = novo("TextLabel", {
				Parent = q, Name = "Verso", Size = UDim2.fromScale(1, 1), BackgroundColor3 = rgb(233, 225, 203), TextColor3 = rgb(42, 42, 122),
				Font = F.mao, TextScaled = true, TextWrapped = true, Text = f.verso, Visible = verso, ZIndex = 300, BorderSizePixel = 0,
			})
			margem(versoF, 24, 24)
			novo("UITextSizeConstraint", { Parent = versoF, MaxTextSize = 34 })
			pintar(brilho)
			leg.Text = f.legenda
			num.Text = i .. " / " .. #fotos
			mostrarSegredo()
		end
		botao(navL, "◀", function()
			i = i == 1 and #fotos or i - 1
			verso = false
			desenhar()
		end, { mx = 14 }).Name = "Anterior"
		num = texto(navL, "1 / 4", { cor = rgb(221, 221, 221), auto = Enum.AutomaticSize.XY, tamanho = UDim2.new() })
		botao(navL, "▶", function()
			i = i % #fotos + 1
			verso = false
			desenhar()
		end, { mx = 14 }).Name = "Proxima"
		local bVerso
		bVerso = botao(navL, "Ver o verso", function()
			verso = not verso
			versoF.Visible = verso
			bVerso.Text = verso and "Ver a frente" or "Ver o verso"
			env.som("Papel")
			if verso and fotos[i].pista and not fotos[i].segredo then UI.pista(fotos[i].pista) end
			if not verso then mostrarSegredo() end
		end)
		bVerso.Name = "VirarFoto"
		local lb = texto(ajuste, "Brilho: 1", { cor = rgb(204, 204, 204), auto = Enum.AutomaticSize.XY, tamanho = UDim2.new() })
		local function mudarBrilho(d)
			brilho = math.clamp(brilho + d, 1, 10)
			lb.Text = "Brilho: " .. brilho
			pintar(brilho)
			mostrarSegredo()
		end
		botao(ajuste, "−", function() mudarBrilho(-1) end, { mx = 16 }).Name = "BrilhoMenos"
		botao(ajuste, "+", function() mudarBrilho(1) end, { mx = 16 }).Name = "BrilhoMais"
		botao(ajuste, "máx.", function() mudarBrilho(10) end, { mx = 10 }).Name = "BrilhoMax"
		botao(ajuste, "normal", function() mudarBrilho(-10) end, { mx = 10 })
		desenhar()
		UI._album = { ir = function(k) i = k; verso = false; desenhar() end }
	end

	-- -------------------------------------------------- transmissão
	WIDGETS.transmissao = function(pai)
		local dados = UI._dados
		texto(pai, "98,7 <font size=\"18\">MHz</font>", { fonte = F.maquina, tam = 54, cor = rgb(232, 244, 255), alinhar = Enum.TextXAlignment.Center })
		texto(pai, "sinal fraco · origem desconhecida · 1987?", { tam = 14, cor = rgb(109, 138, 163), alinhar = Enum.TextXAlignment.Center })
		local bOuvir = botao(pai, "Ouvir", nil, { fundo = rgb(14, 34, 54), cor = rgb(232, 244, 255), corBorda = rgb(74, 122, 168), fonte = F.maquina, tam = 20 })
		bOuvir.Name = "Ouvir"
		local caixa = bloco(pai, nil, 1)
		caixa.Name = "Texto"
		lista(caixa, 6)
		local f1 = bloco(pai, nil, 1)
		f1.Name = "Form1"
		lista(f1, 6)
		f1.Visible = false
		texto(f1, "Quem falta na lista?", { cor = rgb(232, 244, 255) })
		local r = caixaTexto(f1, "o nome que falta")
		r.Name = "Resposta"
		local msg1 = texto(f1, "", { tam = 14, cor = rgb(255, 138, 138) })
		local bDizer = botao(f1, "Dizer o nome", nil, { fundo = rgb(14, 34, 54), cor = rgb(232, 244, 255), corBorda = rgb(74, 122, 168) })
		bDizer.Name = "Dizer"
		local f2 = bloco(pai, nil, 1)
		f2.Name = "Form2"
		lista(f2, 6)
		f2.Visible = false
		texto(f2, "E você? Quem está ouvindo agora?", { cor = rgb(232, 244, 255), tam = 19 })
		local bMeu = botao(f2, "Dizer meu nome", nil, { fundo = rgb(14, 34, 54), cor = rgb(232, 244, 255), corBorda = rgb(74, 122, 168) })
		bMeu.Name = "MeuNome"
		if E.fim then
			BLOCOS.link(pai, { "link", "fim", "ler o que aconteceu" })
		end

		local rodando = false
		local corrida = 0
		local function ouvir(roteiro, depois)
			if rodando then return end
			rodando = true
			corrida += 1
			local minha = corrida
			bOuvir.Visible = false
			for _, c in caixa:GetChildren() do
				if not c:IsA("UIListLayout") then c:Destroy() end
			end
			env.som("Chiado", 0.25); env.som("Murmurio"); env.som("Sino")
			env.spawn(function()
				env.esperar(1.8)
				for _, l in roteiro do
					if minha ~= corrida or not caixa.Parent then return end
					local op = { cor = l.vazio and rgb(74, 106, 134) or (l.nome and rgb(255, 255, 255) or nil), tam = l.nome and 21 or 17, rico = false }
					local t = texto(caixa, l[1], op)
					if l.nome then margem(t, 12, 0) end
					t.TextTransparency = 1
					env.spawn(function()
						for k = 10, 0, -1 do
							t.TextTransparency = k / 10
							env.esperar(0.08)
						end
					end)
					if math.random() < 0.3 then UI.falha() end
					env.esperar(l.nome and 2.3 or 3.2)
				end
				env.pararSons()
				rodando = false
				bOuvir.Text = "Ouvir de novo"
				bOuvir.Visible = true
				depois()
			end)
		end
		local function abrirF1()
			UI.pista("c5-nomes")
			f1.Visible = true
		end
		local function abrirF2()
			f1.Visible = false
			f2.Visible = true
		end
		env.on(bOuvir, "Activated", function()
			if E.keys.fim then
				local tudo = table.clone(dados.roteiro)
				for _, l in dados.roteiro2 do table.insert(tudo, l) end
				ouvir(tudo, abrirF2)
			else
				ouvir(dados.roteiro, abrirF1)
			end
		end)
		local erradas = { "chiado...", "não é esse.", "ela espera.", "esse nome não estava lá.", "tente de novo. ela tem tempo." }
		local n = 0
		env.on(bDizer, "Activated", function()
			if chamar("responder", "fim", r.Text) then
				atualizar(chamar("estado"))
				msg1.Text = ""
				f1.Visible = false
				UI.falha(true)
				ouvir(dados.roteiro2, abrirF2)
			else
				n += 1
				msg1.Text = erradas[(n - 1) % #erradas + 1]
				env.som("Erro")
			end
		end)
		env.on(bMeu, "Activated", function()
			local ok, v = chamar("terminar")
			if not ok then return end
			atualizar(v)
			env.pararSons()
			env.som("Sino")
			if env.aoFinal then env.aoFinal() end
			env.delay(1.5, function() UI.ir("fim") end)
		end)
		table.insert(paradas, function() corrida += 1; rodando = false end)
	end

	WIDGETS.fimBotoes = function(pai)
		local l = linha(pai)
		botao(l, "Desligar o rádio", function() UI.fechar() end, { fundo = AZUL, cor = rgb(255, 255, 255) })
		botao(l, "Abrir o diário", function() UI.ir("diario") end, { fundo = AZUL, cor = rgb(255, 255, 255) })
	end

	-- -------------------------------------------------- diário
	WIDGETS.diario = function(pai)
		local total = 0
		local achadas = 0
		for _, ids in P.PISTAS do
			total += #ids
			for _, id in ids do
				if temPista(id) then achadas += 1 end
			end
		end
		texto(pai, "Diário de investigação", { fonte = F.mao, tam = 40, cor = rgb(42, 42, 122) })
		texto(pai, achadas .. " de " .. total .. " pistas anotadas.")
		local function resolvido(n)
			return n < E.ch or (n == 5 and E.fim)
		end
		for _, c in P.CAPITULOS do
			local aberto = c.n <= E.ch
			local estado = not aberto and "<font color=\"#888888\">[trancado]</font>"
				or (resolvido(c.n) and "<font color=\"#0a7a2f\">[resolvido]</font>" or "<font color=\"#2a2a7a\">[em andamento]</font>")
			texto(pai, "Capítulo " .. c.n .. " — " .. (aberto and c.titulo or "???") .. "  " .. estado, { fonte = F.mao, tam = 28, cor = rgb(42, 42, 122) })
			if not aberto then
				texto(pai, "<i>Ainda não chegamos aqui.</i>", { cor = rgb(138, 127, 106) })
			else
				local faltam = 0
				for _, id in P.PISTAS[c.n] do
					local achou = nil
					for _, x in E.clues do
						if x.id == id then achou = x.nota end
					end
					if achou then
						texto(pai, "• " .. escapar(achou), { tam = 16 })
					else
						faltam += 1
					end
				end
				if faltam > 0 then
					texto(pai, "<i>• " .. faltam .. (faltam > 1 and " pistas ainda escondidas…" or " pista ainda escondida…") .. "</i>", { cor = rgb(138, 127, 106) })
				end
				if not resolvido(c.n) then
					local dica = E.hints[tostring(c.n)]
					if dica then
						local d = texto(pai, c.n == 1 and P.DICA1 or dica, { fundo = rgb(255, 246, 194), tam = 16 })
						margem(d, 10, 8)
					else
						local b
						b = botao(pai, "Preciso de uma dica", function()
							if b.Text == "Preciso de uma dica" then
								b.Text = "Tem certeza? Toque de novo para ver a dica"
								return
							end
							local _, v = chamar("dica", c.n)
							atualizar(v)
							UI.ir("diario")
						end, { tam = 14, fonte = F.corpo })
						b.Name = "Dica" .. c.n
					end
				end
			end
		end
		texto(pai, "Páginas descobertas", { fonte = F.mao, tam = 28, cor = rgb(42, 42, 122) })
		local l = linha(pai)
		local paginas = { { "inicio", "Início" }, { "mural", "Mural" }, { "galeria", "Galeria" }, { "aovivo", "Ouça ao Vivo" } }
		for _, c in P.CAPITULOS do
			if c.n > 1 and E.keys[c.pagina] then table.insert(paginas, { c.pagina, c.nomePagina }) end
		end
		if E.fim then table.insert(paginas, { "fim", "O que aconteceu" }) end
		for _, p in paginas do
			botao(l, "<u>" .. p[2] .. "</u>", function() UI.ir(p[1]) end, { semBorda = true, fundo = tema.fundo, cor = tema.link, fonte = F.corpo, tam = 15, mx = 6 })
		end
		if E.fim then
			local usadas = 0
			for _ in E.hints do usadas += 1 end
			local f = texto(pai, "A lista dos catorze está completa. Quem escreveu: <b>" .. escapar(E.nome) .. "</b>. Dicas usadas: " .. usadas .. " de 5.", { fundo = rgb(17, 17, 17), cor = rgb(238, 238, 238) })
			f.Name = "Final"
			margem(f, 10, 8)
		end
		texto(pai, "Quer começar do zero? Isto apaga o seu progresso salvo.", { tam = 14 })
		local z
		z = botao(pai, "Apagar progresso", function()
			if z.Text == "Apagar progresso" then
				z.Text = "Toque de novo para confirmar"
				return
			end
			atualizar(chamar("zerar"))
			UI.ir("inicio")
			UI.aviso("Progresso apagado. A rádio voltou ao ar.")
		end, { tam = 14, fonte = F.corpo })
		z.Name = "Zerar"
	end

	-- ================================================================= falhas
	function UI.falha(forte)
		env.som("Falha")
		if env.falhaMundo then env.falhaMundo(forte) end
		if not tela.Visible then return end
		estatica.Visible = true
		estatica.BackgroundTransparency = forte and 0.55 or 0.8
		nav.Position = navPos + UDim2.fromOffset(math.random(-6, 6), math.random(-3, 3))
		nav.Rotation = math.random(-10, 10) / 10
		-- troca rápida de um texto
		local candidatos = {}
		for _, d in pag:GetDescendants() do
			if d:IsA("TextLabel") or d:IsA("TextButton") then
				local s = string.gsub(d.Text, "</?b>", "")
				if P.ALTERNATIVAS[s] then table.insert(candidatos, { d, d.Text, P.ALTERNATIVAS[s] }) end
			end
		end
		local peso = E.fim and 1 or E.ch
		local trocado = nil
		if #candidatos > 0 and math.random() < 0.3 + peso * 0.12 then
			trocado = candidatos[math.random(1, #candidatos)]
			trocado[1].Text = "<font color=\"#c8102e\">" .. trocado[3] .. "</font>"
		end
		env.delay(0.35, function()
			estatica.Visible = false
			nav.Position = navPos
			nav.Rotation = 0
		end)
		if trocado then
			env.delay(0.75, function()
				if trocado[1].Parent then trocado[1].Text = trocado[2] end
			end)
		end
	end

	-- ================================================================= abertura
	local intro = novo("Frame", { Parent = gui, Name = "Intro", Size = UDim2.fromScale(1, 1), BackgroundColor3 = rgb(5, 7, 11), BackgroundTransparency = 0.05, ZIndex = 50, Visible = false, BorderSizePixel = 0 })
	local ic = novo("ScrollingFrame", { Parent = intro, AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(0.5, 0.5), Size = UDim2.new(1, -32, 1, -40), BackgroundTransparency = 1, BorderSizePixel = 0, CanvasSize = UDim2.new(), AutomaticCanvasSize = Enum.AutomaticSize.Y, ScrollBarThickness = 6, ZIndex = 51 })
	novo("UISizeConstraint", { Parent = ic, MaxSize = Vector2.new(560, math.huge) })
	do
		local antes = tema
		tema = TEMAS.tx
		lista(ic, 12)
		texto(ic, "ARQUIVO DA REDE", { fonte = F.mono, tam = 13, cor = rgb(204, 85, 85) })
		texto(ic, "Esta rádio saiu do ar em 2006.", { fonte = F.titulo, tam = 28, cor = rgb(255, 255, 255) })
		texto(ic, "Você está no estúdio vazio da Rádio Pedra Funda FM 87,9, numa madrugada de agosto. O computador da mesa ainda mostra o site da rádio, exatamente como estava em <b>14 de agosto de 2006</b>.", { fonte = F.titulo, cor = rgb(221, 221, 221) })
		texto(ic, "Use o <b>computador</b> e o <b>rádio</b> da mesa. Explore o site como se fosse real: <b>toque e segure</b> textos, leia o <b>código-fonte</b>, abra arquivos, digite senhas. O que você descobrir fica no <b>Diário</b> (canto da tela). Se travar, o diário tem uma dica por capítulo.", { fonte = F.titulo, cor = rgb(221, 221, 221) })
		texto(ic, "Seu progresso fica salvo na sua conta.", { tam = 14, cor = rgb(153, 153, 153) })
		local b = botao(ic, "Entrar no estúdio", function()
			intro.Visible = false
			chamar("intro")
			E.intro = true
			env.som("Chiado", 0.4, 1.2)
		end, { fundo = rgb(246, 240, 220), tam = 18 })
		b.Name = "Comecar"
		for _, d in ic:GetDescendants() do
			if d:IsA("GuiObject") then d.ZIndex = 52 end
		end
		tema = antes
	end
	UI.intro = intro

	env.on(hud, "Activated", function()
		if tela.Visible and paginaAtual == "diario" then
			UI.fechar()
		else
			UI.abrir("diario")
		end
	end)

	-- ================================================================= início
	function UI.iniciar()
		atualizar(chamar("estado"))
		intro.Visible = not E.intro
		if env.animar then
			env.spawn(function()
				while gui.Parent do
					local peso = E.fim and 1 or E.ch
					env.esperar((34 - peso * 5) * (0.5 + math.random()))
					UI.falha()
				end
			end)
		end
	end

	return UI
end
