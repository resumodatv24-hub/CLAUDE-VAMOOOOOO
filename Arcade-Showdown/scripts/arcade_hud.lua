-- Script global do mod Vs. B1-T (roda em todas as músicas do mod)
-- * música de pause própria
-- * marca d'água com nome da música/dificuldade
-- * conquistas do mod

local MOD_SONGS = { ['insert-coin'] = true, ['power-up'] = true, ['final-boss'] = true }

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
	setPropertyFromClass('substates.PauseSubState', 'songName', 'arcade-lobby')
	setVar('arcadeGlitchHits', 0)
end

function onCreatePost()
	if not MOD_SONGS[songKey()] or not setting('watermark', true) then return end
	makeLuaText('arcadeWatermark', 'VS. B1-T  •  ' .. songName .. ' [' .. difficultyName .. ']', 0, 12, 0)
	setTextSize('arcadeWatermark', 18)
	setTextBorder('arcadeWatermark', 2, '000000')
	setTextColor('arcadeWatermark', '9AF6FF')
	setTextAlignment('arcadeWatermark', 'left')
	setObjectCamera('arcadeWatermark', 'hud')
	setProperty('arcadeWatermark.y', downscroll and 8 or (screenHeight - 30))
	setProperty('arcadeWatermark.alpha', 0.75)
	addLuaText('arcadeWatermark')
end

local function cheated()
	return getProperty('cpuControlled') or getProperty('practiceMode') or getPropertyFromClass('states.PlayState', 'chartingMode')
end

local function unlock(name)
	if unlockAchievement == nil or achievementExists == nil then return end
	if achievementExists(name) and not isAchievementUnlocked(name) then
		unlockAchievement(name)
	end
end

function onEndSong()
	local key = songKey()
	if not MOD_SONGS[key] or cheated() then return Function_Continue end

	if key == 'insert-coin' and misses == 0 then
		unlock('arcade_perfect_coin')
	end
	if key == 'final-boss' then
		local hits = getVar('arcadeGlitchHits') or 0
		if hits == 0 and string.lower(difficultyName) ~= 'easy' then unlock('arcade_glitchfree') end
		if isStoryMode then unlock('arcade_champion') end
	end
	return Function_Continue
end
