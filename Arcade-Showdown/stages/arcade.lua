-- Fase "Fliperama Neon" (Vs. B1-T)
-- Camadas com parallax + placa de neon piscando + luzes de alarme do modo Overdrive.

local overdrive = false

function onCreate()
	makeLuaSprite('arcadeWall', 'arcade/wall', -750, -560)
	setScrollFactor('arcadeWall', 0.6, 0.6)
	addLuaSprite('arcadeWall', false)

	makeAnimatedLuaSprite('arcadeSign', 'arcade/sign', 240, 20)
	scaleObject('arcadeSign', 0.8, 0.8)
	addAnimationByPrefix('arcadeSign', 'on', 'sign on', 24, true)
	addAnimationByPrefix('arcadeSign', 'flicker', 'sign flicker', 24, false)
	setScrollFactor('arcadeSign', 0.6, 0.6)
	playAnim('arcadeSign', 'on')
	addLuaSprite('arcadeSign', false)

	makeLuaSprite('arcadeCabinets', 'arcade/cabinets', -850, 190)
	setScrollFactor('arcadeCabinets', 0.85, 0.85)
	addLuaSprite('arcadeCabinets', false)

	makeLuaSprite('arcadeFloor', 'arcade/floor', -1100, 790)
	addLuaSprite('arcadeFloor', false)

	-- luzes de alarme (só aparecem no Overdrive)
	for i, pos in ipairs({{-500, -300}, {1300, -300}}) do
		local tag = 'arcadeAlarm' .. i
		makeLuaSprite(tag, 'arcade/alarm', pos[1], pos[2])
		scaleObject(tag, 2.2, 2.2)
		setScrollFactor(tag, 0.7, 0.7)
		setBlendMode(tag, 'add')
		setProperty(tag .. '.alpha', 0)
		addLuaSprite(tag, false)
	end

	if not lowQuality then
		makeLuaSprite('arcadeLights', 'arcade/lights', -750, -420)
		setScrollFactor('arcadeLights', 1.3, 1.3)
		setBlendMode('arcadeLights', 'add')
		setProperty('arcadeLights.alpha', 0.55)
		addLuaSprite('arcadeLights', true)
	end
end

function onBeatHit()
	local beat = getPropertyFromClass('backend.Conductor', 'crochet') / 1000
	-- a placa falha de vez em quando
	if curBeat % 8 == 6 and getRandomBool(60) then
		playAnim('arcadeSign', 'flicker', true)
	end
	if not lowQuality and luaSpriteExists('arcadeLights') then
		setProperty('arcadeLights.alpha', overdrive and 0.75 or 0.6)
		doTweenAlpha('arcadeLightsFade', 'arcadeLights', overdrive and 0.35 or 0.45, beat, 'quadOut')
	end
	if overdrive then
		local on = curBeat % 2 == 0
		setProperty('arcadeAlarm1.alpha', on and 0.85 or 0.2)
		setProperty('arcadeAlarm2.alpha', on and 0.2 or 0.85)
		doTweenAlpha('arcadeAlarm1Fade', 'arcadeAlarm1', 0.15, beat, 'quadOut')
		doTweenAlpha('arcadeAlarm2Fade', 'arcadeAlarm2', 0.15, beat, 'quadOut')
	end
end

function onUpdate(elapsed)
	if getProperty('arcadeSign.animation.curAnim.name') == 'flicker' and getProperty('arcadeSign.animation.curAnim.finished') then
		playAnim('arcadeSign', 'on')
	end
end

-- chamado pelo evento "Overdrive"
function arcadeSetOverdrive(on, duration)
	overdrive = on
	local col = on and 'FF6070' or 'FFFFFF'
	for _, tag in ipairs({'arcadeWall', 'arcadeCabinets', 'arcadeFloor', 'arcadeSign'}) do
		doTweenColor(tag .. 'Color', tag, col, duration, 'quadInOut')
	end
	if not on then
		doTweenAlpha('arcadeAlarm1Fade', 'arcadeAlarm1', 0, duration, 'quadOut')
		doTweenAlpha('arcadeAlarm2Fade', 'arcadeAlarm2', 0, duration, 'quadOut')
	end
end

function onEvent(name, value1, value2)
	if name == 'Overdrive' then
		local d = tonumber(value2) or 1
		arcadeSetOverdrive(string.lower(value1) ~= 'off', d)
	end
end
