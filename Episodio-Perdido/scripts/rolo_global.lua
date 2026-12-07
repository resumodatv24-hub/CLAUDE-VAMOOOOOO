-- Script global do mod Vs. Rolo (roda nas músicas do mod)
-- * música de pause própria (a fita rodando)
-- * BF, GF e o ícone do BF em preto e branco (shader, se o jogador deixar Shaders ligados)
-- * marca d'água
-- * conquistas

local MOD_SONGS = { ['rua-sem-fim'] = true, ['fita-velha'] = true, ['quadro-final'] = true }

local function setting(name, default)
	local v = getModSetting(name)
	if v == nil then return default end
	return v
end

local function songKey()
	return string.lower(string.gsub(songName, ' ', '-'))
end

function onCreate()
	if not MOD_SONGS[songKey()] then return end
	setPropertyFromClass('substates.PauseSubState', 'songName', 'rolo-fita')
	setVar('roloEstaticaHits', 0)
end

local function pretoEBranco()
	if not setting('pretoEBranco', true) then return end
	if not initLuaShader('preto-e-branco') then return end   -- Shaders desligados nas opções
	for _, obj in ipairs({'boyfriend', 'gf', 'iconP1'}) do
		setSpriteShader(obj, 'preto-e-branco')
	end
end

function onCreatePost()
	if not MOD_SONGS[songKey()] then return end
	pretoEBranco()
	if setting('marca', true) then
		makeLuaText('roloMarca', 'ROLO - EPISÓDIO PERDIDO (1931)  •  ' .. songName .. ' [' .. difficultyName .. ']', 0, 12, 0)
		setTextSize('roloMarca', 18)
		setTextBorder('roloMarca', 2, '000000')
		setTextColor('roloMarca', 'E6E6E0')
		setTextAlignment('roloMarca', 'left')
		setObjectCamera('roloMarca', 'hud')
		setProperty('roloMarca.y', downscroll and 8 or (screenHeight - 30))
		setProperty('roloMarca.alpha', 0.7)
		addLuaText('roloMarca')
	end
end

-- a forma distorcida troca o personagem: reaplica o filtro no BF por garantia
function onEvent(name, value1, value2)
	if name == 'Change Character' and MOD_SONGS[songKey()] then
		pretoEBranco()
	end
end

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
	if checked or not MOD_SONGS[key] or cheated() then return Function_Continue end
	checked = true
	if key == 'rua-sem-fim' and misses == 0 then
		unlock('rolo_primeiro_passo')
	end
	if key == 'quadro-final' then
		local hits = getVar('roloEstaticaHits') or 0
		if hits == 0 and string.lower(difficultyName) ~= 'easy' then unlock('rolo_sem_estatica') end
		if isStoryMode then unlock('rolo_fim_da_fita') end
	end
	return Function_Continue
end
