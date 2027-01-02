-- Todas as telas, montadas por código: um painel de menu reaproveitado e o HUD da corrida.
local Players = game:GetService("Players")
local UIS = game:GetService("UserInputService")
local TweenService = game:GetService("TweenService")
local Shared = game:GetService("ReplicatedStorage"):WaitForChild("Shared")
local GameConfig = require(Shared.Config.GameConfig)
local Cars = require(Shared.Config.CarConfig)
local Tracks = require(Shared.Config.TrackConfig)
local Powerups = require(Shared.Config.PowerupConfig)
local TrackMath = require(Shared.Modules.TrackMath)
local Input = require(script.Parent.InputController)

local UI = { send = nil, onCar = nil, choice = { track = Tracks[1].id, car = Cars[1].id, diff = "normal" } }
local camera = workspace.CurrentCamera
local rgb = Color3.fromRGB
local NAVY, CARD, ACCENT, TEXT, DIM = rgb(14, 18, 32), rgb(32, 40, 64), rgb(255, 196, 40), rgb(245, 247, 255), rgb(165, 175, 200)
local BOLD, BODY = Enum.Font.GothamBold, Enum.Font.Gotham

local function new(class, props, parent)
	local o = Instance.new(class)
	for k, v in props do
		o[k] = v
	end
	if o:IsA("GuiObject") then
		o.BorderSizePixel = 0
	end
	o.Parent = parent
	return o
end

local function round(o, r)
	new("UICorner", { CornerRadius = UDim.new(0, r or 12) }, o)
	return o
end

local function label(parent, text, size, props)
	local l = new("TextLabel", {
		BackgroundTransparency = 1, Text = text, TextSize = size, Font = BOLD, TextColor3 = TEXT,
		Size = UDim2.new(1, 0, 0, size * 1.35), TextXAlignment = Enum.TextXAlignment.Left, TextWrapped = true,
	}, parent)
	for k, v in props or {} do
		l[k] = v
	end
	return l
end

local function outlined(l)
	l.TextStrokeTransparency, l.TextStrokeColor3 = 0.35, rgb(0, 0, 0)
	return l
end

local function button(parent, text, size, props, onClick)
	local b = round(new("TextButton", {
		Text = text, TextSize = 20, Font = BOLD, TextColor3 = TEXT, BackgroundColor3 = CARD, Size = size, AutoButtonColor = true, Selectable = true,
	}, parent))
	for k, v in props or {} do
		b[k] = v
	end
	b.Activated:Connect(onClick)
	return b
end

local function clock(t)
	if not t then
		return "--"
	end
	return string.format("%d:%05.2f", t // 60, t % 60)
end

local gui = new("ScreenGui", { Name = "TurboCircuit", ResetOnSpawn = false, IgnoreGuiInset = true }, Players.LocalPlayer:WaitForChild("PlayerGui"))

---------------------------------------------------------------- traçado em miniatura
local function miniMap(parent, track, size, dot)
	local path = TrackMath.get(track)
	local lo, hi = Vector2.new(math.huge, math.huge), Vector2.new(-math.huge, -math.huge)
	for _, p in path.pts do
		lo, hi = Vector2.new(math.min(lo.X, p.X), math.min(lo.Y, p.Z)), Vector2.new(math.max(hi.X, p.X), math.max(hi.Y, p.Z))
	end
	local scale = (size - 12) / math.max(hi.X - lo.X, hi.Y - lo.Y)
	local mid = (lo + hi) / 2
	local function at(pos)
		return UDim2.new(0.5, (pos.X - mid.X) * scale, 0.5, (pos.Z - mid.Y) * scale)
	end
	for i = 1, path.n, 3 do
		round(new("Frame", { Size = UDim2.fromOffset(dot, dot), AnchorPoint = Vector2.new(0.5, 0.5), Position = at(path.pts[i]), BackgroundColor3 = i == 1 and ACCENT or TEXT }, parent), 4)
	end
	return at
end

---------------------------------------------------------------- menus
local shade = new("Frame", { Name = "Menu", BackgroundColor3 = NAVY, BackgroundTransparency = 0.12, Visible = false }, gui)
round(shade, 18)
local content

local function place()
	local v = camera.ViewportSize
	if v.X < v.Y then
		shade.Position, shade.Size = UDim2.new(0, 10, 0.36, 0), UDim2.new(1, -20, 0.64, -14)
	else
		shade.Position, shade.Size = UDim2.new(0, 12, 0, 12), UDim2.new(0, math.min(v.X * 0.56, 560), 1, -24)
	end
end

local function screen(title, subtitle, back)
	if content then
		content:Destroy()
	end
	shade.Visible = true
	content = new("Frame", { BackgroundTransparency = 1, Size = UDim2.fromScale(1, 1) }, shade)
	local left = back and 66 or 18
	if back then
		button(content, "<", UDim2.fromOffset(44, 44), { Position = UDim2.fromOffset(12, 12), TextSize = 24 }, back)
	end
	label(content, title, 24, { Position = UDim2.fromOffset(left, 10), Size = UDim2.new(1, -left - 12, 0, 28), TextScaled = true })
	label(content, subtitle, 14, { Position = UDim2.fromOffset(left, 39), Size = UDim2.new(1, -left - 12, 0, 20), Font = BODY, TextColor3 = DIM })
	local list = new("ScrollingFrame", {
		BackgroundTransparency = 1, Position = UDim2.fromOffset(12, 68), Size = UDim2.new(1, -24, 1, -80),
		ScrollBarThickness = 5, CanvasSize = UDim2.new(), AutomaticCanvasSize = Enum.AutomaticSize.Y,
	}, content)
	new("UIListLayout", { Padding = UDim.new(0, 9), SortOrder = Enum.SortOrder.LayoutOrder }, list)
	return list
end

local function big(list, text, onClick, primary)
	return button(list, text, UDim2.new(1, -8, 0, 56), primary and { BackgroundColor3 = ACCENT, TextColor3 = NAVY, TextSize = 24 } or nil, onClick)
end

local function card(list, height, title, desc, selected, inset, onClick)
	local b = button(list, "", UDim2.new(1, -8, 0, height), { BackgroundColor3 = selected and rgb(58, 74, 120) or CARD }, onClick)
	if selected then
		new("UIStroke", { Color = ACCENT, Thickness = 2, ApplyStrokeMode = Enum.ApplyStrokeMode.Border }, b)
	end
	label(b, title, 19, { Position = UDim2.fromOffset(inset, 8), Size = UDim2.new(1, -inset - 8, 0, 24) })
	label(b, desc, 14, { Position = UDim2.fromOffset(inset, 33), Size = UDim2.new(1, -inset - 8, 0, 36), Font = BODY, TextColor3 = DIM, TextYAlignment = Enum.TextYAlignment.Top })
	return b
end

function UI.main()
	UI.hud(false)
	local list = screen(GameConfig.Nome, "Protótipo • Fase 1")
	big(list, "JOGAR", UI.trackMenu, true)
	big(list, "COMO JOGAR", UI.help)
end

function UI.help()
	local list = screen("Como jogar", "Vença " .. GameConfig.Bots .. " bots em " .. GameConfig.Laps .. " voltas", UI.main)
	for _, line in {
		"Toque: direção no canto esquerdo, acelerar e frear no direito.",
		"Teclado: WASD ou setas. Espaço usa o item, P pausa e R volta à pista.",
		"Caixas verdes dão um item. Você leva um por vez.",
		"Nitro: impulso. Escudo: ignora areia e lama e te deixa pesado nas batidas. Ímã: puxa fichas.",
		"Cada ficha aumenta um pouco a velocidade máxima, até " .. GameConfig.CoinMax .. ".",
	} do
		label(list, line, 16, { Font = BODY, Size = UDim2.new(1, -8, 0, 46) })
	end
end

function UI.trackMenu()
	local list = screen("Escolha a pista", "1 de 3", UI.main)
	for _, t in Tracks do
		local b = card(list, 104, t.nome, t.desc, t.id == UI.choice.track, 112, function()
			UI.choice.track = t.id
			UI.carMenu()
		end)
		local box = round(new("Frame", { Size = UDim2.fromOffset(92, 92), Position = UDim2.fromOffset(6, 6), BackgroundColor3 = t.color }, b), 10)
		miniMap(box, t, 92, 4)
	end
end

local function stat(parent, name, value, x, y)
	label(parent, name, 12, { Position = UDim2.new(x, 12, 0, y), Size = UDim2.new(0.5, -20, 0, 15), Font = BODY, TextColor3 = DIM })
	local bar = round(new("Frame", { Position = UDim2.new(x, 12, 0, y + 16), Size = UDim2.new(0.5, -24, 0, 7), BackgroundColor3 = NAVY }, parent), 4)
	round(new("Frame", { Size = UDim2.fromScale(math.clamp(value, 0.08, 1), 1), BackgroundColor3 = ACCENT }, bar), 4)
end

function UI.carMenu()
	local list = screen("Escolha o carro", "2 de 3", UI.trackMenu)
	for _, c in Cars do
		local b = card(list, 124, c.nome, c.desc, c.id == UI.choice.car, 12, function()
			UI.choice.car = c.id
			UI.onCar(c.id)
			UI.carMenu()
		end)
		stat(b, "Velocidade", (c.max - 85) / 22, 0, 62)
		stat(b, "Aceleração", (c.accel - 28) / 22, 0.5, 62)
		stat(b, "Controle", (c.steer - 1.2) / 0.95, 0, 92)
		stat(b, "Peso", c.density / 1.7, 0.5, 92)
	end
	big(list, "CONTINUAR", UI.diffMenu, true)
end

function UI.diffMenu()
	local list = screen("Dificuldade", "3 de 3", UI.carMenu)
	for _, d in GameConfig.Difficulty do
		card(list, 72, d.nome, d.desc, d.id == UI.choice.diff, 14, function()
			UI.choice.diff = d.id
			UI.send("start", UI.choice.track, UI.choice.car, d.id)
			screen("Carregando...", "Preparando a pista")
		end)
	end
end

local function toMenu(target)
	UI.send("menu")
	UI.hud(false)
	UI.onLeave()
	target()
end

function UI.pauseMenu()
	local list = screen("Pausa", "A corrida está parada")
	big(list, "CONTINUAR", function()
		UI.send("pause", false)
	end, true)
	local b
	b = big(list, "", function()
		Input.analog = not Input.analog
		b.Text = Input.analog and "DIREÇÃO: VOLANTE" or "DIREÇÃO: BOTÕES"
		UI.refreshTouch()
	end)
	b.Text = Input.analog and "DIREÇÃO: VOLANTE" or "DIREÇÃO: BOTÕES"
	big(list, "REINICIAR CORRIDA", function()
		UI.send("restart")
	end)
	big(list, "SAIR PARA O MENU", function()
		toMenu(UI.main)
	end)
end

function UI.results(rows)
	local me
	for _, r in rows do
		if r.you then
			me = r
		end
	end
	UI.hud(false)
	local list = screen(me.pos == 1 and "VITÓRIA!" or "Você chegou em " .. me.pos .. "º", "Tempo " .. clock(me.time) .. "  •  melhor volta " .. clock(me.best))
	for _, r in rows do
		local f = round(new("Frame", { Size = UDim2.new(1, -8, 0, 46), BackgroundColor3 = r.you and rgb(58, 74, 120) or CARD }, list), 10)
		label(f, r.pos .. "º", 20, { Position = UDim2.fromOffset(12, 0), Size = UDim2.new(0, 40, 1, 0), TextColor3 = r.pos == 1 and ACCENT or TEXT })
		label(f, r.name, 16, { Position = UDim2.fromOffset(54, 4), Size = UDim2.new(1, -160, 0, 20), TextTruncate = Enum.TextTruncate.AtEnd, TextWrapped = false })
		label(f, r.car, 12, { Position = UDim2.fromOffset(54, 24), Size = UDim2.new(1, -160, 0, 16), Font = BODY, TextColor3 = DIM })
		label(f, r.time and clock(r.time) or "volta " .. r.lap .. "...", 16, { Position = UDim2.new(1, -104, 0, 0), Size = UDim2.new(0, 94, 1, 0), TextXAlignment = Enum.TextXAlignment.Right })
	end
	big(list, "CORRER DE NOVO", function()
		UI.send("restart")
	end, true)
	big(list, "OUTRA PISTA", function()
		toMenu(UI.trackMenu)
	end)
	big(list, "MENU PRINCIPAL", function()
		toMenu(UI.main)
	end)
end

---------------------------------------------------------------- HUD
local hud = new("Frame", { Name = "HUD", BackgroundTransparency = 1, Size = UDim2.fromScale(1, 1), Visible = false }, gui)
local posLabel = outlined(label(hud, "", 40, { Position = UDim2.fromOffset(16, 10), Size = UDim2.fromOffset(150, 46), TextColor3 = ACCENT }))
local lapLabel = outlined(label(hud, "", 18, { Position = UDim2.fromOffset(16, 56), Size = UDim2.fromOffset(160, 22) }))
local coinLabel = outlined(label(hud, "", 16, { Position = UDim2.fromOffset(16, 79), Size = UDim2.fromOffset(160, 20), TextColor3 = rgb(255, 220, 90) }))
local timeLabel = outlined(label(hud, "", 22, { AnchorPoint = Vector2.new(1, 0), Position = UDim2.new(1, -74, 0, 12), Size = UDim2.fromOffset(130, 26), TextXAlignment = Enum.TextXAlignment.Right }))
local lapTimeLabel = outlined(label(hud, "", 14, { AnchorPoint = Vector2.new(1, 0), Position = UDim2.new(1, -74, 0, 38), Size = UDim2.fromOffset(130, 18), TextXAlignment = Enum.TextXAlignment.Right, TextColor3 = DIM }))
button(hud, "II", UDim2.fromOffset(50, 50), { AnchorPoint = Vector2.new(1, 0), Position = UDim2.new(1, -14, 0, 10), BackgroundTransparency = 0.25 }, function()
	Input.onPause()
end)
button(hud, "R", UDim2.fromOffset(50, 40), { AnchorPoint = Vector2.new(1, 0), Position = UDim2.new(1, -14, 0, 66), BackgroundTransparency = 0.45, TextSize = 18 }, function()
	Input.onReset()
end)
local mapFrame = round(new("Frame", { BackgroundColor3 = NAVY, BackgroundTransparency = 0.5, Size = UDim2.fromOffset(104, 104), Position = UDim2.fromOffset(14, 104) }, hud), 10)
local mapAt, dots = nil, {}

local speedLabel = outlined(label(hud, "0", 38, { AnchorPoint = Vector2.new(0.5, 1), Size = UDim2.fromOffset(130, 42), TextXAlignment = Enum.TextXAlignment.Center }))
local unit = outlined(label(speedLabel, "km/h", 13, { AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.new(0.5, 0, 1, -4), Size = UDim2.fromOffset(80, 16), TextXAlignment = Enum.TextXAlignment.Center }))
unit.Font = BODY

local notice = outlined(label(hud, "", 30, { AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.fromScale(0.5, 0.2), Size = UDim2.new(0.9, 0, 0, 40), TextXAlignment = Enum.TextXAlignment.Center, TextTransparency = 1 }))
local countLabel = outlined(label(hud, "", 120, { AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(0.5, 0.34), Size = UDim2.fromOffset(340, 140), TextXAlignment = Enum.TextXAlignment.Center, TextColor3 = ACCENT, Visible = false }))

-- controles de toque: cada dedo fica preso ao controle em que começou
local touch = new("Frame", { Name = "Touch", BackgroundTransparency = 1, Size = UDim2.fromScale(1, 1) }, hud)
local function control(text, color)
	return round(new("TextButton", { Text = text, TextSize = 20, Font = BOLD, TextColor3 = TEXT, BackgroundColor3 = color, BackgroundTransparency = 0.4, AutoButtonColor = false, AnchorPoint = Vector2.new(0, 1) }, touch), 20)
end
local wheel = control("", CARD)
local leftArrow = label(wheel, "<", 44, { Size = UDim2.fromScale(0.5, 1), TextXAlignment = Enum.TextXAlignment.Center })
local rightArrow = label(wheel, ">", 44, { Size = UDim2.fromScale(0.5, 1), Position = UDim2.fromScale(0.5, 0), TextXAlignment = Enum.TextXAlignment.Center })
local knob = round(new("Frame", { Size = UDim2.fromOffset(44, 44), AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(0.5, 0.5), BackgroundColor3 = ACCENT, Visible = false }, wheel), 22)
local gas = control("ACELERA", rgb(40, 150, 80))
local brake = control("FREIA", rgb(180, 50, 50))
local itemButton = round(new("TextButton", { Text = "", TextSize = 16, Font = BOLD, TextColor3 = TEXT, BackgroundColor3 = CARD, BackgroundTransparency = 0.3, AnchorPoint = Vector2.new(0, 1) }, hud), 20)
local itemStroke = new("UIStroke", { Color = TEXT, Thickness = 3, Transparency = 0.6, ApplyStrokeMode = Enum.ApplyStrokeMode.Border }, itemButton)
itemButton.Activated:Connect(function()
	Input.onUse()
end)

local held = {} -- InputObject -> controle
local function steerFrom(x)
	local rel = (x - wheel.AbsolutePosition.X) / wheel.AbsoluteSize.X * 2 - 1
	local value = Input.analog and math.clamp(rel * 1.3, -1, 1) or (rel < 0 and -1 or 1)
	Input.touch.steer = value
	knob.Position = UDim2.fromScale(0.5 + value * 0.38, 0.5)
	leftArrow.TextColor3 = value < 0 and ACCENT or TEXT
	rightArrow.TextColor3 = value > 0 and ACCENT or TEXT
end
local function isPress(input)
	return input.UserInputType == Enum.UserInputType.Touch or input.UserInputType == Enum.UserInputType.MouseButton1
end
for _, c in { wheel, gas, brake } do
	c.InputBegan:Connect(function(input)
		if not isPress(input) then
			return
		end
		held[input] = c
		c.BackgroundTransparency = 0.1
		if c == wheel then
			steerFrom(input.Position.X)
		elseif c == gas then
			Input.touch.gas = true
		else
			Input.touch.brake = true
		end
	end)
end
UIS.InputChanged:Connect(function(input)
	for down, c in held do
		if c == wheel and (input == down or input.UserInputType == Enum.UserInputType.MouseMovement and down.UserInputType == Enum.UserInputType.MouseButton1) then
			steerFrom(input.Position.X)
		end
	end
end)
local function release(c)
	c.BackgroundTransparency = 0.4
	if c == wheel then
		Input.touch.steer = 0
		knob.Position = UDim2.fromScale(0.5, 0.5)
		leftArrow.TextColor3, rightArrow.TextColor3 = TEXT, TEXT
	elseif c == gas then
		Input.touch.gas = false
	else
		Input.touch.brake = false
	end
end
UIS.InputEnded:Connect(function(input)
	local c = held[input]
	if c then
		held[input] = nil
		release(c)
	end
end)

function UI.refreshTouch()
	knob.Visible = Input.analog
	leftArrow.Visible, rightArrow.Visible = not Input.analog, not Input.analog
end

local function layout()
	place()
	local v = camera.ViewportSize
	local size = math.clamp(math.min(v.X * 0.215, v.Y * 0.27), 70, 130)
	local m = math.clamp(v.X * 0.025, 10, 30)
	local bottom = v.X < v.Y and -42 or -18 -- no retrato, longe da barra de gestos
	local showTouch = UIS.TouchEnabled
	touch.Visible = showTouch
	wheel.Size, wheel.Position = UDim2.fromOffset(size * 2.05, size), UDim2.new(0, m, 1, bottom)
	gas.Size, gas.Position = UDim2.fromOffset(size, size * 1.25), UDim2.new(1, -m - size, 1, bottom)
	brake.Size, brake.Position = UDim2.fromOffset(size * 0.88, size * 0.88), UDim2.new(1, -m - size * 1.95, 1, bottom)
	local isize = size * 0.9
	itemButton.Size = UDim2.fromOffset(isize, isize)
	itemButton.Position = UDim2.new(1, -m - isize, 1, bottom - (showTouch and size * 1.25 + 14 or 0))
	speedLabel.Position = v.X < v.Y and UDim2.new(0, m + size, 1, bottom - size - 26) or UDim2.new(0.5, 0, 1, -28)
end

function UI.hud(on)
	hud.Visible = on
	if on then
		shade.Visible = false
	end
	for input, c in held do
		held[input] = nil
		release(c)
	end
	Input.clear()
end

function UI.raceStart(trackId)
	for _, t in Tracks do
		if t.id == trackId then
			mapFrame:ClearAllChildren()
			round(mapFrame, 10)
			dots = {}
			mapAt = miniMap(mapFrame, t, 104, 3)
		end
	end
	posLabel.Text, lapLabel.Text, coinLabel.Text = "", "", ""
	timeLabel.Text, lapTimeLabel.Text = clock(0), ""
	UI.item(nil)
	UI.hud(true)
end

function UI.count(n)
	countLabel.Text = n == 0 and "VAI!" or tostring(n)
	countLabel.Visible = true
	countLabel.TextSize = 130
	TweenService:Create(countLabel, TweenInfo.new(0.5, Enum.EasingStyle.Back), { TextSize = 100 }):Play()
	if n == 0 then
		task.delay(0.8, function()
			countLabel.Visible = false
		end)
	end
end

local noticeTween
function UI.notice(text, color)
	if noticeTween then
		noticeTween:Cancel()
	end
	notice.Text, notice.TextColor3, notice.TextTransparency, notice.TextStrokeTransparency = text, color or TEXT, 0, 0.35
	noticeTween = TweenService:Create(notice, TweenInfo.new(0.5, Enum.EasingStyle.Linear, Enum.EasingDirection.Out, 0, false, 1.1), { TextTransparency = 1, TextStrokeTransparency = 1 })
	noticeTween:Play()
end

function UI.item(kind, effect, left, wait)
	local shown = effect or kind
	local cfg = shown and Powerups[shown]
	itemButton.BackgroundColor3 = cfg and cfg.color or CARD
	itemButton.BackgroundTransparency = effect and 0.55 or cfg and 0.1 or 0.5
	itemStroke.Transparency = kind and not effect and 0 or 0.7
	if effect then
		itemButton.Text = cfg.nome .. "\n" .. string.format("%.1f", math.max(left, 0)) .. (kind and "\n+" .. Powerups[kind].nome or "")
	elseif kind then
		itemButton.Text = wait > 0 and cfg.nome .. "\n..." or cfg.nome .. "\nUSAR"
	else
		itemButton.Text = "sem\nitem"
	end
end

local lastPos
function UI.state(s)
	posLabel.Text = s.pos .. "º / " .. s.total .. "º"
	lapLabel.Text = "Volta " .. s.lap .. " / " .. s.laps
	coinLabel.Text = "Fichas " .. s.coins
	timeLabel.Text, lapTimeLabel.Text = clock(s.time), "volta " .. clock(s.lapTime)
	UI.item(s.item, s.effect, s.left, s.wait)
	if s.wrong then
		UI.notice("CONTRAMÃO!", rgb(255, 90, 90))
	elseif lastPos and s.time > 3 and s.pos ~= lastPos then
		UI.notice(s.pos < lastPos and "Ultrapassagem! " .. s.pos .. "º" or "Você caiu para " .. s.pos .. "º", s.pos < lastPos and rgb(120, 240, 150) or rgb(255, 170, 90))
	end
	lastPos = s.pos
end

function UI.frame(speed)
	speedLabel.Text = tostring(math.floor(speed * 2 + 0.5)) -- 1 stud/s mostrado como 2 km/h
end

function UI.mapDots(cars, mine)
	if not hud.Visible or not mapAt then
		return
	end
	for _, car in cars do
		local d = dots[car]
		if not d then
			local size = car == mine and 10 or 7
			d = round(new("Frame", { Size = UDim2.fromOffset(size, size), AnchorPoint = Vector2.new(0.5, 0.5), ZIndex = car == mine and 5 or 4, BackgroundColor3 = car == mine and ACCENT or rgb(255, 80, 80) }, mapFrame), 5)
			dots[car] = d
		end
		if car.PrimaryPart then
			d.Position = mapAt(car.PrimaryPart.Position)
		end
	end
end

camera:GetPropertyChangedSignal("ViewportSize"):Connect(layout)
layout()
UI.refreshTouch()
return UI
