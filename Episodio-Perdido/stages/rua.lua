-- Fase "Rua Sem Fim" (Vs. Rolo: Episódio Perdido)
-- Os prédios e os postes passam sem parar, sempre os mesmos: a rua nunca acaba.
-- Filme antigo: grão, arranhões, tremulação de projetor e vinheta.

local TILE_P, TILE_L = 1800, 2000
local START_P, START_L = -1500, -1800
local SPEED_P, SPEED_L = 38, 66      -- pixels por segundo
local mult = 1
local film = true
local rasgada = false

local function setting(name, default)
	local v = getModSetting(name)
	if v == nil then return default end
	return v
end

function onCreate()
	film = setting('filmeAntigo', true)

	makeLuaSprite('ruaCeu', 'rua/ceu', -700, -650)
	setScrollFactor('ruaCeu', 0.2, 0.2)
	addLuaSprite('ruaCeu', false)

	for i = 1, 3 do
		local t = 'ruaPredios' .. i
		makeLuaSprite(t, 'rua/predios', START_P + (i - 1) * TILE_P, -380)
		setScrollFactor(t, 0.6, 0.6)
		addLuaSprite(t, false)
	end

	makeLuaSprite('ruaCalcada', 'rua/calcada', -1100, 580)
	addLuaSprite('ruaCalcada', false)

	for i = 1, 3 do
		local t = 'ruaPostes' .. i
		makeLuaSprite(t, 'rua/postes', START_L + (i - 1) * TILE_L, -260)
		setScrollFactor(t, 0.85, 0.85)
		addLuaSprite(t, false)
	end

	if film then
		makeAnimatedLuaSprite('ruaGrao', 'rua/grao', -352, -198)
		addAnimationByPrefix('ruaGrao', 'g', 'grao', 18, true)
		scaleObject('ruaGrao', 3.1, 3.1)
		setScrollFactor('ruaGrao', 0, 0)
		setProperty('ruaGrao.alpha', 0.35)
		playAnim('ruaGrao', 'g')
		addLuaSprite('ruaGrao', true)

		makeLuaSprite('ruaPisca', '', -400, -300)
		makeGraphic('ruaPisca', 2100, 1300, '000000')
		setScrollFactor('ruaPisca', 0, 0)
		setProperty('ruaPisca.alpha', 0)
		addLuaSprite('ruaPisca', true)
	end

	makeLuaSprite('ruaVinheta', 'rua/vinheta', -360, -240)
	setScrollFactor('ruaVinheta', 0, 0)
	addLuaSprite('ruaVinheta', true)
end

local function slide(prefix, tile, start, speed)
	for i = 1, 3 do
		local t = prefix .. i
		local x = getProperty(t .. '.x') - speed
		if x < start - tile then x = x + tile * 3 end
		setProperty(t .. '.x', x)
	end
end

function onUpdate(elapsed)
	slide('ruaPredios', TILE_P, START_P, SPEED_P * mult * elapsed)
	slide('ruaPostes', TILE_L, START_L, SPEED_L * mult * elapsed)
	if film and luaSpriteExists('ruaPisca') then
		-- tremulação do projetor
		if getRandomBool(rasgada and 35 or 15) then
			setProperty('ruaPisca.alpha', getRandomFloat(0, rasgada and 0.22 or 0.07))
		end
	end
end

-- chamado pelo evento "Fita Rasgada"
function onEvent(name, value1, value2)
	if name == 'Fita Rasgada' then
		local on = string.lower(value1 or '') ~= 'off'
		local d = tonumber(value2) or 1
		rasgada = on
		mult = on and 5 or 1
		local cor = on and '707070' or 'FFFFFF'
		for _, tag in ipairs({'ruaCeu', 'ruaPredios1', 'ruaPredios2', 'ruaPredios3', 'ruaCalcada',
		                       'ruaPostes1', 'ruaPostes2', 'ruaPostes3'}) do
			doTweenColor(tag .. 'Cor', tag, cor, d, 'quadInOut')
		end
		if film and luaSpriteExists('ruaGrao') then
			doTweenAlpha('ruaGraoForte', 'ruaGrao', on and 0.7 or 0.35, d, 'quadOut')
		end
	elseif name == 'Queima de Filme' and film and luaSpriteExists('ruaPisca') then
		-- um quadro queimado: escuro e volta
		setProperty('ruaPisca.alpha', 0.45)
		doTweenAlpha('ruaPiscaVolta', 'ruaPisca', 0, tonumber(value2) or 0.5, 'quadOut')
	end
end
