--[[
	Vozes estilo PaRappa  (script original: skellix)
	Corrigido para a Psych Engine 1.0.x (PC e ports de celular)

	O QUE FAZ
	  Quando você aperta uma tecla SEM nota (ghost tap), o BF "canta" o pedacinho
	  da voz da última nota que você acertou naquela direção, igual ao PaRappa
	  the Rapper. Acertar as notas continua normal.

	PRECISA
	  - A opção "Ghost Tapping" ligada (sem ela, apertar sem nota é erro).
	  - A música com a voz do jogador separada: songs/<música>/Voices-Player.ogg
	    (ou Voices-<vocals_file do personagem>.ogg). Se só existir Voices.ogg,
	    ela é usada, mas aí a voz do oponente também aparece no pedacinho.

	ONDE COLOCAR
	  mods/<seu mod>/scripts/parappa_vocals.lua       (todas as músicas)
	  mods/<seu mod>/data/<música>/parappa_vocals.lua (só uma música)
]]

local MAX_SNIPPET = 1500   -- duração máxima de um pedacinho de voz (ms)
local MIN_SNIPPET = 80     -- mínima, para notas muito juntas
local ANIMS = { 'singLEFT', 'singDOWN', 'singUP', 'singRIGHT' }

local times = {}       -- tempo de cada nota do jogador (em ordem, sem repetir)
local lastByDir = {}   -- última nota acertada em cada direção (posição em "times")
local lastAny = nil    -- última nota acertada em qualquer direção
local ready = false
local playing = false
local left = 0         -- quanto falta do pedacinho atual (ms)

-- posição da última nota com tempo <= t (busca binária)
local function indexAt(t)
	local lo, hi, best = 1, #times, nil
	while lo <= hi do
		local mid = math.floor((lo + hi) / 2)
		if times[mid] <= t + 1 then best = mid lo = mid + 1 else hi = mid - 1 end
	end
	return best
end

local function stopSnippet()
	if playing then
		playing = false
		runHaxeFunction('ppvStop')
	end
end

function onCreatePost()
	-- guarda o tempo das notas do jogador (sem as partes de nota longa)
	local seen = {}
	for i = 0, getProperty('unspawnNotes.length') - 1 do
		if getPropertyFromGroup('unspawnNotes', i, 'mustPress') == true
			and getPropertyFromGroup('unspawnNotes', i, 'isSustainNote') ~= true then
			local t = getPropertyFromGroup('unspawnNotes', i, 'strumTime')
			local key = math.floor(t + 0.5)
			if not seen[key] then
				seen[key] = true
				times[#times + 1] = t
			end
		end
	end
	table.sort(times)
	if #times == 0 then return end

	-- a voz é carregada pelo próprio jogo (Paths.voices), igual ele faz com a música
	runHaxeCode([[
		function ppvLoad(list:String) {
			var song = PlayState.SONG.song;
			for (p in list.split(',')) {
				var snd = null;
				try { snd = Paths.voices(song, (p == '') ? null : p); } catch (e:Dynamic) { snd = null; }
				if (snd != null) {
					setVar('ppvSound', FlxG.sound.load(snd, 0));
					return (p == '') ? 'Voices' : 'Voices-' + p;
				}
			}
			return null;
		}
		function ppvPlay(t:Float) {
			var s = getVar('ppvSound');
			if (s == null) return false;
			s.volume = 1;
			try { s.pitch = game.playbackRate; } catch (e:Dynamic) {}
			s.play(true, t);
			return true;
		}
		function ppvStop() {
			var s = getVar('ppvSound');
			if (s != null) s.stop();
			return true;
		}
	]])

	-- mesma ordem que o jogo usa: vocals_file do BF, depois "Player", depois Voices.ogg
	local list = {}
	local bfFile = getProperty('boyfriend.vocalsFile')
	if type(bfFile) == 'string' and bfFile ~= '' then list[#list + 1] = bfFile end
	list[#list + 1] = 'Player'
	list[#list + 1] = ''
	local found = runHaxeFunction('ppvLoad', { table.concat(list, ',') })
	if type(found) ~= 'string' then
		debugPrint('[parappa_vocals] Não achei a voz do jogador em songs/' .. tostring(songPath) .. '/ (Voices-Player.ogg ou Voices.ogg)')
		return
	end
	ready = true
end

-- acertou: guarda qual nota foi (para o ghost tap repetir essa voz) e para o pedacinho
function goodNoteHit(id, dir, noteType, isSustainNote)
	if not ready then return end
	stopSnippet()
	if isSustainNote then return end
	local idx = indexAt(getPropertyFromGroup('notes', id, 'strumTime'))
	if idx then
		lastByDir[dir] = idx
		lastAny = idx
	end
end

function noteMiss(id, dir, noteType, isSustainNote)
	stopSnippet()
end

-- apertou sem nota: toca a voz da última nota daquela direção
function onGhostTap(dir)
	if not ready then return end
	local idx = lastByDir[dir] or lastAny or indexAt(getSongPosition()) or 1
	local startT = times[idx]
	local nextT = times[idx + 1] or (startT + MAX_SNIPPET)
	left = math.max(MIN_SNIPPET, math.min(nextT - startT, MAX_SNIPPET))
	runHaxeFunction('ppvPlay', { startT })
	playing = true
	local anim = ANIMS[(dir % 4) + 1]
	playAnim('boyfriend', anim, true)
	setProperty('boyfriend.holdTimer', 0)
end

-- o pedacinho para sozinho quando chega na próxima nota
function onUpdate(elapsed)
	if playing then
		left = left - elapsed * 1000 * (playbackRate or 1)
		if left <= 0 then stopSnippet() end
	end
end

function onPause() stopSnippet() end
function onGameOver() stopSnippet() end
function onEndSong() stopSnippet() end
