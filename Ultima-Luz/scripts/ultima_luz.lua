-- Script global do mod Última Luz (só age nas músicas do mod)
-- * música do pause
-- * glitch (shader) no Pompom
-- * TELA DE MORTE da dupla: câmera parada nos dois, tremor quando a Escuridão passa e
--   clarão quando a luz volta (a animação em si está no personagem 'dupla-corrompida')
-- * marca d'água e conquistas

local MOD_SONGS = { ['sinal-fraco'] = true, ['desbotado'] = true, ['fim-da-transmissao'] = true }
local GO = 'substates.GameOverSubstate'
local ativo = false
local tempo = 0
local shaderOk = false

local function setting(name, default)
	local v = getModSetting(name)
	if v == nil then return default end
	return v
end

local function songKey()
	return string.lower(string.gsub(songName, ' ', '-'))
end

function onCreate()
	ativo = MOD_SONGS[songKey()] == true
	if not ativo then return end
	setPropertyFromClass('substates.PauseSubState', 'songName', 'luz-pausa')
	setVar('luzCorrompidasApertadas', 0)
	precacheSound('escuridao-passa')
	precacheMusic('escuridao-loop')
	precacheMusic('luz-volta')
end

-- ---------------------------------------------------------------- glitch no Pompom

local function aplicarGlitch()
	if not setting('glitchShader', true) then return end
	if not shaderOk then shaderOk = initLuaShader('glitch-rgb') end
	if not shaderOk then return end      -- Shaders desligados nas opções
	setSpriteShader('dad', 'glitch-rgb')
	local forte = getProperty('dad.curCharacter') == 'pompom-corrompido'
	setShaderFloat('dad', 'uAmount', forte and 1.0 or 0.35)
	setShaderFloat('dad', 'uTime', tempo)
end

function onCreatePost()
	if not ativo then return end
	aplicarGlitch()
	if setting('marca', true) then
		makeLuaText('luzMarca', 'ÚLTIMA LUZ  •  ' .. songName .. ' [' .. difficultyName .. ']', 0, 12, 0)
		setTextSize('luzMarca', 18)
		setTextBorder('luzMarca', 2, '1A0C30')
		setTextColor('luzMarca', 'FFE68C')
		setTextAlignment('luzMarca', 'left')
		setObjectCamera('luzMarca', 'hud')
		setProperty('luzMarca.y', downscroll and 8 or (screenHeight - 30))
		setProperty('luzMarca.alpha', 0.75)
		addLuaText('luzMarca')
	end
end

function onEvent(name, value1, value2)
	-- 'Change Character' troca o objeto do dad: o shader precisa ser aplicado de novo
	if ativo and name == 'Change Character' then
		aplicarGlitch()
	end
end

function onUpdate(elapsed)
	if not ativo then return end
	tempo = tempo + elapsed
	if shaderOk and not inGameOver then
		setShaderFloat('dad', 'uTime', tempo)
	end
end

-- ---------------------------------------------------------------- tela de morte

function onGameOverStart()
	if not ativo then return end
	-- Durante a morte, getProperty('boyfriend.x') ainda lê o BF da fase.
	-- O personagem da tela de morte é GameOverSubstate.instance.boyfriend:
	local x = getPropertyFromClass(GO, 'instance.boyfriend.x')
	local y = getPropertyFromClass(GO, 'instance.boyfriend.y')
	local w = getPropertyFromClass(GO, 'instance.boyfriend.width')
	local h = getPropertyFromClass(GO, 'instance.boyfriend.height')
	local cx, cy = 10, 40          -- camera_position de characters/dupla-corrompida.json
	if x ~= nil and w ~= nil then
		-- mesmo alvo que o jogo usa (meio do quadro + camera_position): a câmera já começa nele e não desliza
		local fx, fy = x + w / 2 + cx, y + h / 2 + cy
		setPropertyFromClass('flixel.FlxG', 'camera.zoom', 0.95)
		setPropertyFromClass('flixel.FlxG', 'camera.scroll.x', fx - screenWidth / 2)
		setPropertyFromClass('flixel.FlxG', 'camera.scroll.y', fy - screenHeight / 2)
	end
	-- a onda passa pelos dois entre ~0.2s e ~1.2s da animação
	runTimer('luzOndaTreme', 0.2)
end

function onTimerCompleted(tag)
	if tag == 'luzOndaTreme' and setting('tremor', true) then
		cameraShake('game', 0.008, 1.0)
	end
end

function onGameOverConfirm(retry)
	if not ativo or not retry then return end
	-- a luz da lanterna volta (casa com o anel de luz do deathConfirm)
	if flashingLights then
		cameraFlash('game', 'FFF6C8', 0.9, true)
	end
end

-- ---------------------------------------------------------------- conquistas

local function cheated()
	return getProperty('cpuControlled') or getProperty('practiceMode') or getPropertyFromClass('states.PlayState', 'chartingMode')
end

local function unlock(name)
	if achievementExists(name) and not isAchievementUnlocked(name) then
		unlockAchievement(name)
	end
end

local checked = false
function onEndSong()
	local key = songKey()
	if checked or not ativo or cheated() then return Function_Continue end
	checked = true
	if key == 'sinal-fraco' and misses == 0 then
		unlock('luz_primeiro_sinal')
	end
	if (key == 'desbotado' or key == 'fim-da-transmissao') and string.lower(difficultyName) ~= 'easy'
		and (getVar('luzCorrompidasApertadas') or 0) == 0 then
		unlock('luz_lanterna_acesa')
	end
	if key == 'fim-da-transmissao' and isStoryMode then
		unlock('luz_fim_da_transmissao')
	end
	return Function_Continue
end
