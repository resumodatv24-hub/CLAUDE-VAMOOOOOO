-- Fase "Cidade Desbotada" (Última Luz) -- camadas geradas por gerador/ultima-luz/dados.py
-- A cidade do Show do Pompom, sendo comida pela Escuridão.

function onCreate()
	makeLuaSprite('luzCeu', 'cidade/ceu', -700, -420)
	setScrollFactor('luzCeu', 0.15, 0.15)
	addLuaSprite('luzCeu', false)
	makeAnimatedLuaSprite('luzRasgo', 'cidade/rasgo', 520, -420)
	addAnimationByPrefix('luzRasgo', 'a', 'estatica', 12, true)
	playAnim('luzRasgo', 'a')
	setScrollFactor('luzRasgo', 0.15, 0.15)
	addLuaSprite('luzRasgo', false)
	makeLuaSprite('luzCasas', 'cidade/casas', -1000, 60)
	setScrollFactor('luzCasas', 0.45, 0.45)
	addLuaSprite('luzCasas', false)
	makeLuaSprite('luzEstudio', 'cidade/estudio', -1300, -110)
	setScrollFactor('luzEstudio', 0.75, 0.75)
	addLuaSprite('luzEstudio', false)
	makeLuaSprite('luzChao', 'cidade/chao', -1300, 780)
	addLuaSprite('luzChao', false)
	makeLuaSprite('luzGosmaFrente', 'cidade/gosma_frente', -650, -330)
	setScrollFactor('luzGosmaFrente', 1.2, 1.2)
	addLuaSprite('luzGosmaFrente', true)
	criarEfeitos()   -- definida em lua_fase.lua
end

-- Efeitos da fase (escritos à mão): pedacinhos de glitch flutuando, rasgo do céu piscando,
-- moldura de Escuridão (evento Escuridao) e o facho da lanterna da Lumi (evento Lanterna).

local PIXELS = 14
local pix = {}
local escura = false

local function setting(name, default)
	local v = getModSetting(name)
	if v == nil then return default end
	return v
end

function criarEfeitos()
	-- escurece só o cenário (fica atrás dos personagens)
	makeLuaSprite('luzSombra', '', -900, -600)
	makeGraphic('luzSombra', 3200, 2200, '1A0C30')
	setScrollFactor('luzSombra', 0, 0)
	setProperty('luzSombra.alpha', 0)
	addLuaSprite('luzSombra', false)

	-- pedacinhos de glitch subindo do chão
	local cores = {'00F0FF', 'FF28C8', 'FFFFFF', '0E0A16'}
	for i = 1, PIXELS do
		local t = 'luzPixel' .. i
		local s = getRandomInt(8, 22)
		makeLuaSprite(t, '', getRandomFloat(-400, 1700), getRandomFloat(100, 900))
		makeGraphic(t, s, math.floor(s * 0.6), cores[(i % 4) + 1])
		setScrollFactor(t, 0.9, 0.9)
		setProperty(t .. '.alpha', 0.75)
		addLuaSprite(t, false)
		pix[i] = {t = t, v = getRandomFloat(30, 90), w = getRandomFloat(0, 6.28)}
	end

	-- facho da lanterna: sai da Lumi em direção ao Pompom (aditivo)
	makeLuaSprite('luzFacho', 'cidade/facho', 680 - 900 + 30, 650 - 260)
	setProperty('luzFacho.flipX', true)
	setScrollFactor('luzFacho', 0.95, 0.95)
	setBlendMode('luzFacho', 'add')
	setProperty('luzFacho.alpha', 0)
	addLuaSprite('luzFacho', true)

	-- moldura de Escuridão (presa na tela, maior que ela por causa do zoom)
	makeLuaSprite('luzEscuridao', 'cidade/escuridao', 0, 0)
	setScrollFactor('luzEscuridao', 0, 0)
	scaleObject('luzEscuridao', 1.55, 1.55)
	screenCenter('luzEscuridao')
	setProperty('luzEscuridao.alpha', 0)
	addLuaSprite('luzEscuridao', true)
end

function onUpdate(elapsed)
	if inGameOver then return end
	for i = 1, PIXELS do
		local p = pix[i]
		if p then
			local y = getProperty(p.t .. '.y') - p.v * elapsed
			p.w = p.w + elapsed * 2
			setProperty(p.t .. '.x', getProperty(p.t .. '.x') + math.sin(p.w) * 0.6)
			if y < -300 then
				y = getRandomFloat(850, 1000)
				setProperty(p.t .. '.x', getRandomFloat(-400, 1700))
			end
			setProperty(p.t .. '.y', y)
		end
	end
end

function onBeatHit()
	-- o rasgo do céu pisca no tempo
	setProperty('luzRasgo.alpha', curBeat % 4 == 0 and 1 or getRandomFloat(0.55, 0.9))
	if escura and curBeat % 2 == 0 then
		setProperty('luzEscuridao.alpha', 1)
		doTweenAlpha('luzEscuridaoPulsa', 'luzEscuridao', 0.82, crochet / 1000 * 1.6, 'quadOut')
	end
end

local function lanterna(cor, dur)
	if flashingLights then
		cameraFlash('game', cor, dur, true)
	end
	setProperty('luzFacho.alpha', 0.95)
	doTweenAlpha('luzFachoSome', 'luzFacho', 0, dur * 1.6, 'quadOut')
	-- a luz empurra a Escuridão um pouco para trás
	if escura then
		setProperty('luzEscuridao.alpha', 0.45)
		doTweenAlpha('luzEscuridaoVolta', 'luzEscuridao', 0.82, dur * 2, 'quadIn')
	end
end

function onEvent(name, value1, value2)
	if name == 'Lanterna' then
		local cor = (value1 ~= nil and value1 ~= '') and value1 or 'FFF6C8'
		local dur = tonumber(value2) or 0.6
		local r = tonumber(string.sub(cor, 1, 2), 16) or 255
		local g = tonumber(string.sub(cor, 3, 4), 16) or 255
		if r > 200 and g < 80 then
			-- clarão vermelho = a Escuridão atacando, não a lanterna
			if flashingLights then cameraFlash('game', cor, dur, true) end
			if setting('tremor', true) then cameraShake('game', 0.01, dur) end
		else
			lanterna(cor, dur)
			if getProperty('gf.animation.curAnim.name') ~= nil and not string.find(getProperty('gf.animation.curAnim.name'), 'sing') then
				playAnim('gf', 'cheer', true)
				setProperty('gf.specialAnim', true)
			end
		end
	elseif name == 'Escuridao' then
		local on = string.lower(value1 or 'on') ~= 'off'
		local dur = tonumber(value2) or 1
		escura = on
		if setting('escuridao', true) then
			doTweenAlpha('luzEscuridaoTw', 'luzEscuridao', on and 0.82 or 0, dur, 'quadInOut')
		end
		doTweenAlpha('luzSombraTw', 'luzSombra', on and 0.38 or 0, dur, 'quadInOut')
		for _, t in ipairs({'luzCasas', 'luzEstudio', 'luzChao'}) do
			doTweenColor(t .. 'Cor', t, on and 'A090C8' or 'FFFFFF', dur, 'quadInOut')
		end
	end
end
