--[[
	V-Slice Camera Editor para Psych Engine 1.0.x
	------------------------------------------------
	Recria o fluxo de câmera do Funkin' V-Slice (eventos Focus Camera, Zoom Camera e
	Set Camera Bop, com easing e duração em steps) e um editor visual com linha do tempo.

	* Durante uma música, aperte F6 para abrir o editor.
	* Os keyframes ficam num JSON por música (veja LEIA-ME.txt).
	* Os mesmos eventos também podem ser colocados no Chart Editor do Psych
	  (eventos "Focus Camera", "Zoom Camera" e "Set Camera Bop").

	Tudo é calculado de forma determinística a partir do tempo da música, então o que
	você vê no editor é exatamente o que acontece no jogo.
]]

local OPEN_KEY = 'F6'
local SUB = 'VSliceCameraEditor'
local DATA_FILE = 'vslice-camera.json'
local FORMAT = 'psych-vslice-camera-1'

local floor, abs, min, max = math.floor, math.abs, math.min, math.max
local exp, sqrt, sin, cos, log, pi = math.exp, math.sqrt, math.sin, math.cos, math.log, math.pi

---------------------------------------------------------------------------
-- Pequenos utilitários
---------------------------------------------------------------------------
local function num(v, d)
	v = tonumber(v)
	if v == nil or v ~= v then return d end
	return v
end
local function clamp(v, a, b) if v < a then return a elseif v > b then return b end return v end
local function round(v, step) step = step or 1 return floor(v / step + 0.5) * step end
local function trim(s) return (tostring(s or ''):gsub('^%s+', ''):gsub('%s+$', '')) end
local function split(s, sep)
	local out = {}
	for part in (tostring(s or '') .. sep):gmatch('(.-)' .. sep) do out[#out + 1] = trim(part) end
	return out
end
local function fmtNum(v)
	if v == floor(v) and abs(v) < 1e12 then return string.format('%d', v) end
	local s = string.format('%.4f', v):gsub('0+$', ''):gsub('%.$', '')
	return s
end
local function fmtTime(ms)
	local neg = ms < 0
	ms = abs(ms)
	local m = floor(ms / 60000)
	local s = (ms - m * 60000) / 1000
	return string.format('%s%d:%06.3f', neg and '-' or '', m, s)
end
local function indexOf(list, v)
	for i = 1, #list do if list[i] == v then return i end end
	return nil
end

---------------------------------------------------------------------------
-- JSON (mínimo, suficiente para os nossos dados)
---------------------------------------------------------------------------
local json = {}
local function jsonStr(s)
	return '"' .. tostring(s):gsub('[%c"\\]', function(c)
		if c == '"' then return '\\"' elseif c == '\\' then return '\\\\'
		elseif c == '\n' then return '\\n' elseif c == '\t' then return '\\t' end
		return string.format('\\u%04x', c:byte())
	end) .. '"'
end
function json.encode(v)
	local t = type(v)
	if t == 'number' then return fmtNum(v)
	elseif t == 'string' then return jsonStr(v)
	elseif t == 'boolean' then return v and 'true' or 'false'
	elseif t == 'table' then
		if next(v) == nil then return '[]' end
		if #v > 0 then
			local parts = {}
			for i = 1, #v do parts[i] = json.encode(v[i]) end
			return '[' .. table.concat(parts, ', ') .. ']'
		end
		local ks = {}
		for k in pairs(v) do ks[#ks + 1] = tostring(k) end
		table.sort(ks)
		local parts = {}
		for _, k in ipairs(ks) do parts[#parts + 1] = jsonStr(k) .. ': ' .. json.encode(v[k]) end
		return '{' .. table.concat(parts, ', ') .. '}'
	end
	return 'null'
end
function json.decode(s)
	if type(s) ~= 'string' then return nil end
	local pos = 1
	local function ws() pos = s:find('[^%s]', pos) or (#s + 1) end
	local parseValue
	local function parseString()
		pos = pos + 1
		local out = {}
		while true do
			local c = s:sub(pos, pos)
			if c == '' then error('string sem fim') end
			if c == '"' then pos = pos + 1 break end
			if c == '\\' then
				local e = s:sub(pos + 1, pos + 1)
				local map = { n = '\n', t = '\t', r = '\r', b = '\b', f = '\f', ['/'] = '/', ['\\'] = '\\', ['"'] = '"' }
				if e == 'u' then
					local code = tonumber(s:sub(pos + 2, pos + 5), 16) or 63
					out[#out + 1] = code < 128 and string.char(code) or '?'
					pos = pos + 6
				else
					out[#out + 1] = map[e] or e
					pos = pos + 2
				end
			else
				out[#out + 1] = c
				pos = pos + 1
			end
		end
		return table.concat(out)
	end
	function parseValue()
		ws()
		local c = s:sub(pos, pos)
		if c == '{' then
			local obj = {}
			pos = pos + 1
			ws()
			if s:sub(pos, pos) == '}' then pos = pos + 1 return obj end
			while true do
				ws()
				if s:sub(pos, pos) ~= '"' then error('chave esperada') end
				local k = parseString()
				ws()
				if s:sub(pos, pos) ~= ':' then error('":" esperado') end
				pos = pos + 1
				obj[k] = parseValue()
				ws()
				local d = s:sub(pos, pos)
				pos = pos + 1
				if d == '}' then return obj end
				if d ~= ',' then error('"," esperado') end
			end
		elseif c == '[' then
			local arr = {}
			pos = pos + 1
			ws()
			if s:sub(pos, pos) == ']' then pos = pos + 1 return arr end
			while true do
				arr[#arr + 1] = parseValue()
				ws()
				local d = s:sub(pos, pos)
				pos = pos + 1
				if d == ']' then return arr end
				if d ~= ',' then error('"," esperado') end
			end
		elseif c == '"' then return parseString()
		elseif s:sub(pos, pos + 3) == 'true' then pos = pos + 4 return true
		elseif s:sub(pos, pos + 4) == 'false' then pos = pos + 5 return false
		elseif s:sub(pos, pos + 3) == 'null' then pos = pos + 4 return nil
		else
			local n = s:match('^-?%d+%.?%d*[eE]?[-+]?%d*', pos)
			if not n or n == '' then error('valor inválido na posição ' .. pos) end
			pos = pos + #n
			return tonumber(n)
		end
	end
	local ok, res = pcall(parseValue)
	if ok then return res end
	return nil, res
end

---------------------------------------------------------------------------
-- Easing (mesmas fórmulas do FlxEase usadas pela V-Slice)
---------------------------------------------------------------------------
local E = {}
local function bounceOut(t)
	local B1, B2, B3, B4, B5, B6 = 1 / 2.75, 2 / 2.75, 1.5 / 2.75, 2.5 / 2.75, 2.25 / 2.75, 2.625 / 2.75
	if t < B1 then return 7.5625 * t * t end
	if t < B2 then return 7.5625 * (t - B3) * (t - B3) + .75 end
	if t < B4 then return 7.5625 * (t - B5) * (t - B5) + .9375 end
	return 7.5625 * (t - B6) * (t - B6) + .984375
end
local function smoothStepInOut(t) return t * t * (t * -2 + 3) end
local EA, EP = 1, 0.4
local ESHIFT = EP / (2 * pi) * math.asin(1 / EA)
E.quadIn = function(t) return t * t end
E.quadOut = function(t) return -t * (t - 2) end
E.quadInOut = function(t) if t <= .5 then return t * t * 2 end t = t - 1 return 1 - t * t * 2 end
E.cubeIn = function(t) return t * t * t end
E.cubeOut = function(t) t = t - 1 return 1 + t * t * t end
E.cubeInOut = function(t) if t <= .5 then return t * t * t * 4 end t = t - 1 return 1 + t * t * t * 4 end
E.quartIn = function(t) return t * t * t * t end
E.quartOut = function(t) t = t - 1 return 1 - t * t * t * t end
E.quartInOut = function(t) if t <= .5 then return t * t * t * t * 8 end t = t * 2 - 2 return (1 - t * t * t * t) / 2 + .5 end
E.quintIn = function(t) return t * t * t * t * t end
E.quintOut = function(t) t = t - 1 return t * t * t * t * t + 1 end
E.quintInOut = function(t) t = t * 2 if t < 1 then return t * t * t * t * t / 2 end t = t - 2 return (t * t * t * t * t + 2) / 2 end
E.sineIn = function(t) return -cos(pi / 2 * t) + 1 end
E.sineOut = function(t) return sin(pi / 2 * t) end
E.sineInOut = function(t) return -cos(pi * t) / 2 + .5 end
E.expoIn = function(t) return 2 ^ (10 * (t - 1)) end
E.expoOut = function(t) return -(2 ^ (-10 * t)) + 1 end
E.expoInOut = function(t) if t < .5 then return 2 ^ (10 * (t * 2 - 1)) / 2 end return (-(2 ^ (-10 * (t * 2 - 1))) + 2) / 2 end
E.smoothStepIn = function(t) return 2 * smoothStepInOut(t / 2) end
E.smoothStepOut = function(t) return 2 * smoothStepInOut(t / 2 + 0.5) - 1 end
E.smoothStepInOut = smoothStepInOut
E.elasticIn = function(t) t = t - 1 return -(EA * 2 ^ (10 * t) * sin((t - ESHIFT) * (2 * pi) / EP)) end
E.elasticOut = function(t) return EA * 2 ^ (-10 * t) * sin((t - ESHIFT) * (2 * pi) / EP) + 1 end
E.elasticInOut = function(t)
	if t < 0.5 then t = t - 0.5 return -0.5 * (2 ^ (10 * t) * sin((t - EP / 4) * (2 * pi) / EP)) end
	t = t - 0.5
	return 2 ^ (-10 * t) * sin((t - EP / 4) * (2 * pi) / EP) * 0.5 + 1
end
E.backIn = function(t) return t * t * (2.70158 * t - 1.70158) end
E.backOut = function(t) t = t - 1 return 1 - t * t * (-2.70158 * t - 1.70158) end
E.backInOut = function(t)
	t = t * 2
	if t < 1 then return t * t * (2.70158 * t - 1.70158) / 2 end
	t = t - 2
	return (1 - t * t * (-2.70158 * t - 1.70158)) / 2 + .5
end
E.bounceIn = function(t) return 1 - bounceOut(1 - t) end
E.bounceOut = bounceOut
E.bounceInOut = function(t) if t < 0.5 then return (1 - bounceOut(1 - 2 * t)) / 2 end return (1 + bounceOut(2 * t - 1)) / 2 end
E.circIn = function(t) return -(sqrt(1 - t * t) - 1) end
E.circOut = function(t) return sqrt(1 - (t - 1) * (t - 1)) end
E.circInOut = function(t) if t <= .5 then return (sqrt(1 - t * t * 4) - 1) / -2 end t = t * 2 - 2 return (sqrt(1 - t * t) + 1) / 2 end

local function easeApply(ease, dir, p)
	if p <= 0 then return 0 end
	if p >= 1 then return 1 end
	if ease == 'linear' then return p end
	local f = E[ease .. (dir or 'InOut')]
	if not f then return p end
	return f(p)
end

local EASES_FOCUS = { 'CLASSIC', 'INSTANT', 'linear', 'sine', 'quad', 'cube', 'quart', 'quint', 'expo', 'smoothStep', 'elastic', 'back', 'bounce', 'circ' }
local EASES_ZOOM = { 'INSTANT', 'linear', 'sine', 'quad', 'cube', 'quart', 'quint', 'expo', 'smoothStep', 'elastic', 'back', 'bounce', 'circ' }
local EASE_LABEL = {
	CLASSIC = 'Classic', INSTANT = 'Instant', linear = 'Linear', sine = 'Sine', quad = 'Quad', cube = 'Cube',
	quart = 'Quart', quint = 'Quint', expo = 'Expo', smoothStep = 'Smooth Step', elastic = 'Elastic',
	back = 'Back', bounce = 'Bounce', circ = 'Circ'
}
local DIRS = { 'In', 'Out', 'InOut' }
local CHARS = { -1, 0, 1, 2 }
local CHAR_LABEL = { [-1] = 'Posição', [0] = 'Player (BF)', [1] = 'Oponente (Dad)', [2] = 'Girlfriend' }
local CHAR_SHORT = { [-1] = 'POS', [0] = 'BF', [1] = 'DAD', [2] = 'GF' }

-- "sineInOut" -> "sine", "InOut"   |  "CLASSIC" -> "CLASSIC"
local function parseEase(s, allowClassic)
	s = trim(s)
	if s == '' then return nil end
	local up = s:upper()
	if up == 'CLASSIC' then return allowClassic and 'CLASSIC' or 'linear', 'InOut' end
	if up == 'INSTANT' then return 'INSTANT', 'InOut' end
	local lower = s:lower()
	if lower == 'linear' then return 'linear', 'InOut' end
	for _, name in ipairs(EASES_FOCUS) do
		local ln = name:lower()
		if lower:sub(1, #ln) == ln and ln ~= 'classic' and ln ~= 'instant' then
			local rest = lower:sub(#ln + 1)
			local dir = 'InOut'
			if rest == 'in' then dir = 'In' elseif rest == 'out' then dir = 'Out' end
			return name, dir
		end
	end
	return 'linear', 'InOut'
end

local function parseChar(s)
	s = trim(s):lower()
	if s == '' then return 0 end
	if s == 'dad' or s == 'opponent' or s == 'oponente' or s == '1' or s == 'p2' then return 1 end
	if s == 'gf' or s == 'girlfriend' or s == '2' then return 2 end
	if s == 'pos' or s == 'position' or s == 'posicao' or s == 'posição' or s == '-1' then return -1 end
	return 0
end

---------------------------------------------------------------------------
-- Estado
---------------------------------------------------------------------------
local ourMod = 'VSliceCameraEditor'
local keys = { focus = {}, zoom = {}, bop = {} }
local uid = 0
local stageZoom = 1
local rate = 1
local lerpK = 2.449
local bpmMap = {}
local sections = {}
local initialChar = 1
local applyRuntime, useHotkey, saveInSongMod = true, true, true
local loadedFrom = nil
local bopMult = 1
local bases = { [-1] = { 0, 0 }, [0] = { 0, 0 }, [1] = { 0, 0 }, [2] = { 0, 0 } }
local camOfs = { dad = { 0, 0 }, bf = { 0, 0 }, gf = { 0, 0 }, sDad = { 0, 0 }, sBf = { 0, 0 }, sGf = { 0, 0 }, hasGf = true }
local ready = false
local editorOpen = false

local function nextId() uid = uid + 1 return uid end
local function sortList(list)
	table.sort(list, function(a, b)
		if a.t ~= b.t then return a.t < b.t end
		return a.id < b.id
	end)
end
local function sortAll() sortList(keys.focus) sortList(keys.zoom) sortList(keys.bop) end

---------------------------------------------------------------------------
-- Tempo (BPM / steps)
---------------------------------------------------------------------------
local function readSections()
	sections = {}
	local raw = nil
	if runHaxeCode then
		raw = runHaxeCode([[
			var out = [];
			for (s in PlayState.SONG.notes) {
				out.push(s.mustHitSection ? 1 : 0);
				out.push(s.gfSection ? 1 : 0);
				out.push(s.sectionBeats != null ? s.sectionBeats : 4);
				out.push(s.changeBPM ? 1 : 0);
				out.push(s.bpm != null ? s.bpm : 0);
			}
			return out;
		]])
	end
	local list = {}
	if type(raw) == 'table' and #raw >= 5 then
		for i = 1, #raw - 4, 5 do
			list[#list + 1] = { must = raw[i] == 1, gf = raw[i + 1] == 1, beats = num(raw[i + 2], 4), change = raw[i + 3] == 1, bpm = num(raw[i + 4], 0) }
		end
	else
		local n = num(getPropertyFromClass('states.PlayState', 'SONG.notes.length'), 0)
		for i = 0, n - 1 do
			local p = 'SONG.notes[' .. i .. ']'
			local function g(f) return getPropertyFromClass('states.PlayState', p .. '.' .. f) end
			list[#list + 1] = { must = g('mustHitSection') == true, gf = g('gfSection') == true, beats = num(g('sectionBeats'), 4),
				change = g('changeBPM') == true, bpm = num(g('bpm'), 0) }
		end
	end
	-- mesmo cálculo do Conductor.mapBPMChanges do Psych
	local songBpm = num(getPropertyFromClass('states.PlayState', 'SONG.bpm'), num(bpm, 100))
	if songBpm <= 0 then songBpm = 100 end
	local curBpm = songBpm
	local steps, pos = 0, 0
	bpmMap = { { stepTime = 0, songTime = 0, stepCrochet = 60000 / curBpm / 4 } }
	for _, s in ipairs(list) do
		if s.change and s.bpm > 0 and s.bpm ~= curBpm then
			curBpm = s.bpm
			bpmMap[#bpmMap + 1] = { stepTime = steps, songTime = pos, stepCrochet = 60000 / curBpm / 4 }
		end
		sections[#sections + 1] = { t = pos, char = s.gf and 2 or (s.must and 0 or 1) }
		local d = floor(s.beats * 4 + 0.5)
		steps = steps + d
		pos = pos + (60000 / curBpm / 4) * d
	end
	initialChar = sections[1] and sections[1].char or 1
end

local function mapAtTime(t)
	local e = bpmMap[1]
	for i = 2, #bpmMap do
		if bpmMap[i].songTime <= t then e = bpmMap[i] else break end
	end
	return e
end
local function mapAtStep(s)
	local e = bpmMap[1]
	for i = 2, #bpmMap do
		if bpmMap[i].stepTime <= s then e = bpmMap[i] else break end
	end
	return e
end
local function stepAt(t) local e = mapAtTime(t) return e.stepTime + (t - e.songTime) / e.stepCrochet end
local function timeAtStep(s) local e = mapAtStep(s) return e.songTime + (s - e.stepTime) * e.stepCrochet end
local function stepLenAt(t) return mapAtTime(t).stepCrochet end

---------------------------------------------------------------------------
-- Pontos de foco dos personagens (mesma conta do PlayState.moveCamera)
---------------------------------------------------------------------------
local function readCamOffsets()
	local raw = nil
	if runHaxeCode then
		raw = runHaxeCode([[
			function a(arr, i) { return (arr != null && arr.length > i && arr[i] != null) ? arr[i] : 0; }
			var d = game.dad; var b = game.boyfriend; var g = game.gf;
			return [
				d != null ? a(d.cameraPosition, 0) : 0, d != null ? a(d.cameraPosition, 1) : 0,
				b != null ? a(b.cameraPosition, 0) : 0, b != null ? a(b.cameraPosition, 1) : 0,
				g != null ? a(g.cameraPosition, 0) : 0, g != null ? a(g.cameraPosition, 1) : 0,
				a(game.opponentCameraOffset, 0), a(game.opponentCameraOffset, 1),
				a(game.boyfriendCameraOffset, 0), a(game.boyfriendCameraOffset, 1),
				a(game.girlfriendCameraOffset, 0), a(game.girlfriendCameraOffset, 1),
				g != null ? 1 : 0
			];
		]])
	end
	if type(raw) == 'table' and #raw >= 13 then
		camOfs.dad = { num(raw[1], 0), num(raw[2], 0) }
		camOfs.bf = { num(raw[3], 0), num(raw[4], 0) }
		camOfs.gf = { num(raw[5], 0), num(raw[6], 0) }
		camOfs.sDad = { num(raw[7], 0), num(raw[8], 0) }
		camOfs.sBf = { num(raw[9], 0), num(raw[10], 0) }
		camOfs.sGf = { num(raw[11], 0), num(raw[12], 0) }
		camOfs.hasGf = raw[13] == 1
	else
		local function g(p) return num(getProperty(p), 0) end
		camOfs.dad = { g('dad.cameraPosition[0]'), g('dad.cameraPosition[1]') }
		camOfs.bf = { g('boyfriend.cameraPosition[0]'), g('boyfriend.cameraPosition[1]') }
		camOfs.gf = { g('gf.cameraPosition[0]'), g('gf.cameraPosition[1]') }
		camOfs.sDad = { g('opponentCameraOffset[0]'), g('opponentCameraOffset[1]') }
		camOfs.sBf = { g('boyfriendCameraOffset[0]'), g('boyfriendCameraOffset[1]') }
		camOfs.sGf = { g('girlfriendCameraOffset[0]'), g('girlfriendCameraOffset[1]') }
		camOfs.hasGf = getProperty('gf.x') ~= nil
	end
end

local function refreshBases()
	local dmx, dmy = num(getMidpointX('dad'), 0), num(getMidpointY('dad'), 0)
	local bmx, bmy = num(getMidpointX('boyfriend'), 0), num(getMidpointY('boyfriend'), 0)
	local dx = dmx + 150 + camOfs.dad[1] + camOfs.sDad[1]
	local dy = dmy - 100 + camOfs.dad[2] + camOfs.sDad[2]
	local bx = bmx - 100 - camOfs.bf[1] + camOfs.sBf[1]
	local by = bmy - 100 + camOfs.bf[2] + camOfs.sBf[2]
	local gx, gy
	if camOfs.hasGf then
		gx = num(getMidpointX('gf'), 0) + camOfs.gf[1] + camOfs.sGf[1]
		gy = num(getMidpointY('gf'), 0) + camOfs.gf[2] + camOfs.sGf[2]
	else
		gx, gy = (dx + bx) / 2, (dy + by) / 2
	end
	bases[0][1], bases[0][2] = bx, by
	bases[1][1], bases[1][2] = dx, dy
	bases[2][1], bases[2][2] = gx, gy
end

---------------------------------------------------------------------------
-- Avaliação da câmera num instante (usada pelo jogo E pelo editor)
---------------------------------------------------------------------------
local function focusTarget(k)
	local b = bases[k.char] or bases[-1]
	return b[1] + k.x, b[2] + k.y
end

local function evalFocus(t)
	local list = keys.focus
	local b0 = bases[initialChar] or bases[1]
	local px, py = b0[1], b0[2]
	for i = 1, #list do
		local k = list[i]
		if k.t > t then break end
		local nxt = list[i + 1]
		local segEnd = t
		if nxt and nxt.t <= t then segEnd = nxt.t end
		local dt = segEnd - k.t
		local tx, ty = focusTarget(k)
		if k.ease == 'INSTANT' then
			px, py = tx, ty
		elseif k.ease == 'CLASSIC' then
			local f = exp(-lerpK * dt / 1000 / rate)
			px, py = tx + (px - tx) * f, ty + (py - ty) * f
		else
			local dur = k.dur * stepLenAt(k.t)
			local p = (dur <= 0) and 1 or min(dt / dur, 1)
			local e = easeApply(k.ease, k.dir, p)
			px, py = px + (tx - px) * e, py + (ty - py) * e
		end
	end
	return px, py
end

local function zoomTarget(k)
	if k.mode == 'direct' then return k.zoom end
	return k.zoom * stageZoom
end

local function evalZoom(t)
	local list = keys.zoom
	local z = stageZoom
	for i = 1, #list do
		local k = list[i]
		if k.t > t then break end
		local nxt = list[i + 1]
		local segEnd = t
		if nxt and nxt.t <= t then segEnd = nxt.t end
		local dt = segEnd - k.t
		local tz = zoomTarget(k)
		if k.ease == 'INSTANT' then
			z = tz
		else
			local dur = k.dur * stepLenAt(k.t)
			local p = (dur <= 0) and 1 or min(dt / dur, 1)
			z = z + (tz - z) * easeApply(k.ease, k.dir, p)
		end
	end
	return z
end

local function evalBop(t)
	local r, i = 4, 1
	for _, k in ipairs(keys.bop) do
		if k.t > t then break end
		r, i = k.rate, k.intensity
	end
	return r, i
end

---------------------------------------------------------------------------
-- Keyframes
---------------------------------------------------------------------------
local function newFocus(t, char, x, y, ease, dir, dur, locked)
	return { kind = 'focus', id = nextId(), t = t, char = char or 0, x = x or 0, y = y or 0,
		ease = ease or 'CLASSIC', dir = dir or 'InOut', dur = dur or 4, locked = locked or false }
end
local function newZoom(t, zoom, mode, ease, dir, dur, locked)
	return { kind = 'zoom', id = nextId(), t = t, zoom = zoom or 1, mode = mode or 'stage',
		ease = ease or 'linear', dir = dir or 'InOut', dur = dur or 4, locked = locked or false }
end
local function newBop(t, r, intensity, locked)
	return { kind = 'bop', id = nextId(), t = t, rate = r or 4, intensity = intensity or 1, locked = locked or false }
end

local function serialize()
	local out = { '{', '\t"format": ' .. jsonStr(FORMAT) .. ',', '\t"song": ' .. jsonStr(songName or '') .. ',' }
	local function block(name, list, fields, last)
		local items = {}
		for _, k in ipairs(list) do
			if not k.locked then
				local obj = {}
				for _, f in ipairs(fields) do obj[f] = k[f] end
				items[#items + 1] = '\t\t' .. json.encode(obj)
			end
		end
		if #items == 0 then
			out[#out + 1] = '\t' .. jsonStr(name) .. ': []' .. (last and '' or ',')
		else
			out[#out + 1] = '\t' .. jsonStr(name) .. ': ['
			out[#out + 1] = table.concat(items, ',\n')
			out[#out + 1] = '\t]' .. (last and '' or ',')
		end
	end
	block('focus', keys.focus, { 't', 'char', 'x', 'y', 'ease', 'dir', 'dur' })
	block('zoom', keys.zoom, { 't', 'zoom', 'mode', 'ease', 'dir', 'dur' })
	block('bop', keys.bop, { 't', 'rate', 'intensity' }, true)
	out[#out + 1] = '}'
	return table.concat(out, '\n') .. '\n'
end

local function dropUnlocked()
	for _, name in ipairs({ 'focus', 'zoom', 'bop' }) do
		local keep = {}
		for _, k in ipairs(keys[name]) do if k.locked then keep[#keep + 1] = k end end
		keys[name] = keep
	end
end

local function validEase(e, list)
	if indexOf(list, e) then return e end
	return list[1] == 'CLASSIC' and 'CLASSIC' or 'linear'
end
local function validDir(d) return indexOf(DIRS, d) and d or 'InOut' end

-- Lê um JSON nosso e põe os keyframes (não travados) no lugar dos atuais
local function applyData(data)
	if type(data) ~= 'table' then return false end
	dropUnlocked()
	for _, o in ipairs(type(data.focus) == 'table' and data.focus or {}) do
		if type(o) == 'table' then
			local c = num(o.char, 0)
			if c ~= -1 and c ~= 0 and c ~= 1 and c ~= 2 then c = 0 end
			table.insert(keys.focus, newFocus(num(o.t, 0), c, num(o.x, 0), num(o.y, 0),
				validEase(o.ease, EASES_FOCUS), validDir(o.dir), max(0, num(o.dur, 4))))
		end
	end
	for _, o in ipairs(type(data.zoom) == 'table' and data.zoom or {}) do
		if type(o) == 'table' then
			table.insert(keys.zoom, newZoom(num(o.t, 0), max(0.01, num(o.zoom, 1)), o.mode == 'direct' and 'direct' or 'stage',
				validEase(o.ease, EASES_ZOOM), validDir(o.dir), max(0, num(o.dur, 4))))
		end
	end
	for _, o in ipairs(type(data.bop) == 'table' and data.bop or {}) do
		if type(o) == 'table' then
			table.insert(keys.bop, newBop(num(o.t, 0), max(0, floor(num(o.rate, 4))), num(o.intensity, 1)))
		end
	end
	sortAll()
	return true
end

-- Eventos colocados no Chart Editor viram keyframes travados (só leitura no editor)
local function readChartEvents()
	local n = num(getProperty('eventNotes.length'), 0)
	for i = 0, n - 1 do
		local name = getPropertyFromGroup('eventNotes', i, 'event')
		if name == 'Focus Camera' or name == 'Zoom Camera' or name == 'Set Camera Bop' then
			local t = num(getPropertyFromGroup('eventNotes', i, 'strumTime'), 0)
			local v1 = tostring(getPropertyFromGroup('eventNotes', i, 'value1') or '')
			local v2 = tostring(getPropertyFromGroup('eventNotes', i, 'value2') or '')
			if name == 'Focus Camera' then
				local a = split(v1, ',')
				local b = split(v2, ',')
				local ease, dir = parseEase(b[1] or '', true)
				table.insert(keys.focus, newFocus(t, parseChar(a[1]), num(a[2], 0), num(a[3], 0),
					ease or 'CLASSIC', dir or 'InOut', max(0, num(b[2], 4)), true))
			elseif name == 'Zoom Camera' then
				local a = split(v1, ',')
				local b = split(v2, ',')
				local ease, dir = parseEase(b[1] or '', false)
				local mode = (a[2] or ''):lower() == 'direct' and 'direct' or 'stage'
				table.insert(keys.zoom, newZoom(t, max(0.01, num(a[1], 1)), mode, ease or 'linear', dir or 'InOut',
					max(0, num(b[2], 4)), true))
			else
				table.insert(keys.bop, newBop(t, max(0, floor(num(trim(v1), 4))), num(trim(v2), 1), true))
			end
		elseif name == 'FocusCamera' or name == 'ZoomCamera' or name == 'SetCameraBop' then
			-- eventos com o nome/valor da V-Slice (ex.: chart da V-Slice importado no Psych)
			local t = num(getPropertyFromGroup('eventNotes', i, 'strumTime'), 0)
			local v1 = trim(getPropertyFromGroup('eventNotes', i, 'value1') or '')
			local o = json.decode(v1)
			if type(o) ~= 'table' then o = { char = tonumber(v1), zoom = tonumber(v1), rate = tonumber(v1) } end
			local function easeOf(allowClassic, default)
				local e = o.ease
				if type(e) ~= 'string' or e == '' then return default, 'InOut' end
				local base, dir = parseEase(e, allowClassic)
				if type(o.easeDir) == 'string' and indexOf(DIRS, o.easeDir) then dir = o.easeDir end
				return base, dir
			end
			if name == 'FocusCamera' then
				local c = num(o.char, 0)
				if c ~= -1 and c ~= 0 and c ~= 1 and c ~= 2 then c = 0 end
				local ease, dir = easeOf(true, 'CLASSIC')
				table.insert(keys.focus, newFocus(t, c, num(o.x, 0), num(o.y, 0), ease, dir, max(0, num(o.duration, 4)), true))
			elseif name == 'ZoomCamera' then
				local ease, dir = easeOf(false, 'linear')
				table.insert(keys.zoom, newZoom(t, max(0.01, num(o.zoom, 1)), o.mode == 'direct' and 'direct' or 'stage',
					ease, dir, max(0, num(o.duration, 4)), true))
			else
				table.insert(keys.bop, newBop(t, max(0, floor(num(o.rate, 4))), num(o.intensity, 1), true))
			end
		end
	end
	sortAll()
end

---------------------------------------------------------------------------
-- Arquivos
---------------------------------------------------------------------------
-- nome da pasta da música (igual ao Paths.formatToSongPath)
local function songKey()
	if type(songPath) == 'string' and songPath ~= '' then return songPath end
	local s = tostring(songName or 'song'):lower():gsub('[ ~&;:<>#]', '-'):gsub('[%.,\'"%%%?!]', '')
	return s
end

local function candidatePaths()
	local list = {}
	local cm = currentModDirectory
	if type(cm) == 'string' and cm ~= '' and cm ~= ourMod then
		list[#list + 1] = { path = cm .. '/data/' .. songKey() .. '/' .. DATA_FILE, kind = 'song' }
	end
	list[#list + 1] = { path = ourMod .. '/camera-data/' .. songKey() .. '.json', kind = 'ours' }
	return list
end

local function loadFile()
	for _, c in ipairs(candidatePaths()) do
		if checkFileExists('mods/' .. c.path, true) == true then
			local txt = getTextFromFile(c.path)
			local data, err = json.decode(txt)
			if type(data) == 'table' then
				applyData(data)
				loadedFrom = c.path
				return true
			else
				debugPrint('[Camera Editor] Erro lendo ' .. c.path .. ': ' .. tostring(err))
			end
		end
	end
	return false
end

local function songDataDirExists(cm)
	local list = directoryFileList('mods/' .. cm .. '/data/' .. songKey())
	return type(list) == 'table' and #list > 0
end

local function savePath()
	if loadedFrom then return loadedFrom end
	local cm = currentModDirectory
	if saveInSongMod and type(cm) == 'string' and cm ~= '' and cm ~= ourMod and songDataDirExists(cm) then
		return cm .. '/data/' .. songKey() .. '/' .. DATA_FILE
	end
	return ourMod .. '/camera-data/' .. songKey() .. '.json'
end

local function saveData()
	local p = savePath()
	local ok = saveFile(p, serialize())
	if ok == false then return false, p end
	loadedFrom = p
	return true, p
end

---------------------------------------------------------------------------
-- Jogo (runtime)
---------------------------------------------------------------------------
local function setting(name, default)
	local v = getModSetting(name)
	if v == nil then return default end
	return v
end

function onCreatePost()
	local fromScript = tostring(scriptName or ''):match('mods[/\\]([^/\\]+)[/\\]scripts[/\\]')
	if type(modFolder) == 'string' and modFolder ~= '' then ourMod = modFolder
	elseif fromScript then ourMod = fromScript end

	applyRuntime = setting('applyRuntime', true) ~= false
	useHotkey = setting('editorHotkey', true) ~= false
	saveInSongMod = setting('saveInSongMod', true) ~= false

	rate = num(playbackRate, 1)
	if rate <= 0 then rate = 1 end
	stageZoom = num(getProperty('defaultCamZoom'), 1)
	if stageZoom <= 0 then stageZoom = 1 end
	local speed = num(getProperty('cameraSpeed'), 1)
	local l = 0.04 * speed * rate
	if l >= 1 then lerpK = 1e6 else lerpK = -60 * log(1 - l) end

	readSections()
	readCamOffsets()
	refreshBases()
	loadFile()
	readChartEvents()
	ready = true
end

function onEvent(name, v1, v2)
	if name == 'Change Character' then
		readCamOffsets()
	elseif name == 'Add Camera Zoom' and ready and applyRuntime and (#keys.zoom > 0 or #keys.bop > 0) then
		-- o Psych soma no camGame.zoom, mas nós reescrevemos o zoom a cada frame: soma no "bop"
		if getPropertyFromClass('backend.ClientPrefs', 'data.camZooms') ~= false and num(getProperty('camGame.zoom'), 1) < 1.35 then
			local z = max(0.01, num(getProperty('defaultCamZoom'), 1))
			bopMult = bopMult + num(v1, 0.015) / z
		end
	end
end

local function zoomControlled() return #keys.zoom > 0 or #keys.bop > 0 end

local function applyCamera(t, elapsed)
	refreshBases()
	if #keys.focus > 0 and t >= keys.focus[1].t then
		local x, y = evalFocus(t)
		setProperty('isCameraOnForcedPos', true)
		setProperty('camFollow.x', x)
		setProperty('camFollow.y', y)
		-- followLerp = 0.04 * cameraSpeed * playbackRate = 1  -> a câmera "gruda" no ponto calculado
		setProperty('cameraSpeed', 1 / (0.04 * rate))
	end
	if zoomControlled() then
		local z
		if #keys.zoom > 0 and t >= keys.zoom[1].t then
			z = evalZoom(t)
			setProperty('defaultCamZoom', z)
		else
			z = num(getProperty('defaultCamZoom'), stageZoom)
		end
		bopMult = 1 + (bopMult - 1) * (0.95 ^ (elapsed * 60))
		setProperty('camZoomingMult', 0)
		setProperty('camZooming', true)
		setProperty('camGame.zoom', z * bopMult)
	end
end

local function canOpenEditor()
	return useHotkey and ready and not editorOpen and getProperty('paused') ~= true and getProperty('inCutscene') ~= true
		and getProperty('endingSong') ~= true and not inGameOver
end

local openEditor -- definida mais abaixo

function onUpdatePost(elapsed)
	if not ready then return end
	if canOpenEditor() and keyboardJustPressed(OPEN_KEY) then
		openEditor()
		return
	end
	if applyRuntime and not editorOpen and not inGameOver then
		local t = num(getSongPosition(), 0)
		if t >= 0 then applyCamera(t, elapsed) end
	end
end

function onBeatHit()
	if not ready or not applyRuntime or not zoomControlled() then return end
	local t = num(getSongPosition(), 0)
	if t < 0 then return end
	local r, intensity = evalBop(t)
	if r > 0 and num(curBeat, 0) % r == 0 and getPropertyFromClass('backend.ClientPrefs', 'data.camZooms') ~= false
		and num(getProperty('camGame.zoom'), 1) < 1.35 then
		bopMult = 1 + 0.015 * intensity
		setProperty('camHUD.zoom', num(getProperty('camHUD.zoom'), 1) + 0.03 * intensity)
	end
end

---------------------------------------------------------------------------
-- EDITOR
---------------------------------------------------------------------------
local W, H = 1280, 720
local C = {} -- cores (FlxColor int), preenchidas na criação da interface
local uiMade = false
local made = {}
local cache = {}

-- layout
local TOP_H = 44
local PX, PY, PW = 925, 52, 345                -- painel de propriedades
local ROW_Y0, ROW_H = 96, 26
local TL_Y = 556                                -- linha do tempo
local RULER_Y = 560
local LANE_Y = { focus = 596, zoom = 636, bop = 676 }
local LANE_H = 34
local TRACK_X0, TRACK_X1 = 110, 1270
local PLAYHEAD_X = floor((TRACK_X0 + TRACK_X1) / 2)
local N_MARK, N_TICK, N_LABEL = 90, 80, 14
local BTN = {
	{ id = 'addFocus', label = '+ Foco [1]', x = 935, y = 352 },
	{ id = 'addZoom', label = '+ Zoom [2]', x = 1047, y = 352 },
	{ id = 'addBop', label = '+ Bop [3]', x = 1159, y = 352 },
	{ id = 'delete', label = 'Apagar [Del]', x = 935, y = 386 },
	{ id = 'save', label = 'Salvar [^S]', x = 1047, y = 386 },
	{ id = 'import', label = 'Seções [I]', x = 1159, y = 386 },
	{ id = 'play', label = 'Tocar [Espaço]', x = 935, y = 420 },
	{ id = 'snap', label = 'Snap: Step', x = 1047, y = 420 },
	{ id = 'help', label = 'Ajuda [H]', x = 1159, y = 420 },
}
local BTN_W, BTN_H = 104, 28

-- estado do editor
local ed = {
	ph = 0, playing = false, audio = false, msPerPx = 2, snap = 1,
	sel = nil, row = 1, freeX = 0, freeY = 0, viewZoom = 1, free = false,
	help = true, msg = '', msgT = 0, dirty = false, warnedExit = false,
	undo = {}, redo = {}, clip = nil, drag = nil, lastClick = -10, clock = 0,
	importArmed = 0, rep = {},
	orig = {}, lastMouseX = 0, lastMouseY = 0
}
local SNAP_NAMES = { 'Step', 'Beat', '1/4 Step', 'Livre' }

local function sp(tag, prop, v)
	local k = tag .. '|' .. prop
	if cache[k] ~= v then
		cache[k] = v
		setProperty(tag .. '.' .. prop, v)
	end
end
local function setText(tag, s)
	local k = tag .. '|text'
	if cache[k] ~= s then cache[k] = s setTextString(tag, s) end
end

local function box(tag, x, y, w, h, color, alpha)
	makeLuaSprite(tag, '', x, y)
	makeGraphic(tag, 1, 1, 'FFFFFF')
	setObjectCamera(tag, 'other')
	setProperty(tag .. '.origin.x', 0)
	setProperty(tag .. '.origin.y', 0)
	addLuaSprite(tag, true)
	made[#made + 1] = tag
	sp(tag, 'scale.x', w) sp(tag, 'scale.y', h)
	sp(tag, 'color', color) sp(tag, 'alpha', alpha or 1)
end
local function place(tag, x, y, w, h, color, alpha)
	sp(tag, 'x', x) sp(tag, 'y', y)
	if w then sp(tag, 'scale.x', w) end
	if h then sp(tag, 'scale.y', h) end
	if color then sp(tag, 'color', color) end
	if alpha then sp(tag, 'alpha', alpha) end
	sp(tag, 'visible', true)
end
local function hide(tag) sp(tag, 'visible', false) end
local function label(tag, s, w, x, y, size, align)
	makeLuaText(tag, s, w, x, y)
	setTextSize(tag, size or 16)
	setTextBorder(tag, 1, '000000')
	setTextAlignment(tag, align or 'left')
	setObjectCamera(tag, 'other')
	addLuaText(tag)
	made[#made + 1] = tag
	cache[tag .. '|text'] = s
end

local HELP_TEXT = table.concat({
	'CAMERA EDITOR (estilo V-Slice)',
	'',
	'ESC / F6 ........ fechar',
	'Espaço .......... tocar / pausar a prévia',
	'A / D ........... voltar / avançar (Shift = 1 beat)',
	'Roda do mouse ... rolar a linha do tempo',
	'Ctrl + roda, - / + ... zoom da linha do tempo',
	'[ / ] ........... keyframe anterior / próximo',
	'Home / End ...... início / fim da música',
	'',
	'1 / 2 / 3 ....... novo Foco / Zoom / Bop',
	'Cima / Baixo .... escolher propriedade',
	'Esq. / Dir. ..... mudar valor (Shift x10, Ctrl fino)',
	'Del / Backspace . apagar keyframe',
	'C / V ........... copiar / colar no cursor',
	'R ............... zerar X/Y do foco',
	'Ctrl+Z / Ctrl+Y . desfazer / refazer',
	'Ctrl+S .......... salvar',
	'T ............... trocar snap',
	'I (2x) .......... criar focos a partir das seções',
	'',
	'MOUSE: clique na régua para pular o cursor (arraste a',
	'régua para rolar); arraste um keyframe para mudar o tempo; a',
	'ponta da barra muda a duração; duplo clique',
	'numa faixa cria um keyframe. Arraste no palco para',
	'mover o ponto do Foco selecionado. Botão direito',
	'arrasta a vista livre (F volta).',
}, '\n')

local function makeUI()
	if uiMade then return end
	uiMade = true
	W, H = num(screenWidth, 1280), num(screenHeight, 720)
	C.panel = getColorFromHex('1C1C22')
	C.panel2 = getColorFromHex('2A2A33')
	C.line = getColorFromHex('3D3D4A')
	C.white = getColorFromHex('FFFFFF')
	C.grey = getColorFromHex('8A8A99')
	C.dark = getColorFromHex('101014')
	C.sel = getColorFromHex('FFFFFF')
	C.row = getColorFromHex('3A5BD9')
	C.play = getColorFromHex('FF3B3B')
	C.zoom = getColorFromHex('FFD34D')
	C.bop = getColorFromHex('5BE37D')
	C.btn = getColorFromHex('34343F')
	C.btnOn = getColorFromHex('4A6CF0')
	C.char = {
		[-1] = getColorFromHex('E6E6E6'), [0] = getColorFromHex('31B0D1'),
		[1] = getColorFromHex('AF66CE'), [2] = getColorFromHex('E0446B')
	}

	-- marcadores no palco
	for _, c in ipairs({ 0, 1, 2 }) do
		box('vce_mk' .. c, 0, 0, 14, 14, C.char[c], 0.9)
		label('vce_mkt' .. c, CHAR_SHORT[c], 60, 0, 0, 14, 'left')
	end
	box('vce_tgtH', 0, 0, 44, 3, C.white, 1)
	box('vce_tgtV', 0, 0, 3, 44, C.white, 1)
	label('vce_tgtT', '', 200, 0, 0, 13, 'left')
	box('vce_cenH', 0, 0, 20, 1, C.grey, 0.8)
	box('vce_cenV', 0, 0, 1, 20, C.grey, 0.8)

	-- barra de cima
	box('vce_top', 0, 0, W, TOP_H, C.panel, 0.92)
	label('vce_title', 'CAMERA EDITOR', 600, 10, 3, 20, 'left')
	label('vce_status', '', 700, 10, 25, 13, 'left')
	label('vce_time', '', 560, W - 570, 12, 16, 'right')

	-- ajuda
	box('vce_helpBg', 10, 52, 470, 430, C.panel, 0.88)
	label('vce_help', HELP_TEXT, 450, 20, 60, 14, 'left')

	-- painel de propriedades
	box('vce_panel', PX, PY, PW, 404, C.panel, 0.92)
	label('vce_pTitle', '', PW - 20, PX + 10, PY + 6, 18, 'left')
	label('vce_pSub', '', PW - 20, PX + 10, PY + 28, 13, 'left')
	box('vce_rowSel', PX + 4, ROW_Y0, PW - 8, ROW_H - 2, C.row, 0.55)
	for i = 1, 7 do
		local y = ROW_Y0 + (i - 1) * ROW_H + 3
		label('vce_rl' .. i, '', 125, PX + 10, y, 15, 'left')
		label('vce_rv' .. i, '', 205, PX + 132, y, 15, 'center')
	end
	label('vce_info', '', PW - 20, PX + 10, 284, 13, 'left')
	for _, b in ipairs(BTN) do
		box('vce_b_' .. b.id, b.x, b.y, BTN_W, BTN_H, C.btn, 1)
		label('vce_bt_' .. b.id, b.label, BTN_W, b.x, b.y + 7, 13, 'center')
	end

	-- linha do tempo
	box('vce_tl', 0, TL_Y, W, H - TL_Y, C.panel, 0.94)
	box('vce_ruler', TRACK_X0, RULER_Y, TRACK_X1 - TRACK_X0, 30, C.dark, 1)
	for _, ln in ipairs({ 'focus', 'zoom', 'bop' }) do
		box('vce_lane_' .. ln, TRACK_X0, LANE_Y[ln], TRACK_X1 - TRACK_X0, LANE_H, C.panel2, 1)
	end
	label('vce_lf', 'FOCO', 95, 10, LANE_Y.focus + 9, 15, 'left')
	label('vce_lz', 'ZOOM', 95, 10, LANE_Y.zoom + 9, 15, 'left')
	label('vce_lb', 'BOP', 95, 10, LANE_Y.bop + 9, 15, 'left')
	label('vce_lr', 'STEP', 95, 10, RULER_Y + 7, 13, 'left')
	for i = 1, N_TICK do box('vce_tk' .. i, 0, RULER_Y, 1, 10, C.line, 1) end
	for i = 1, N_LABEL do label('vce_tl' .. i, '', 80, 0, RULER_Y + 2, 12, 'left') end
	for i = 1, N_MARK do
		box('vce_md' .. i, 0, 0, 1, 6, C.white, 0.5)   -- barra da duração
		box('vce_mo' .. i, 0, 0, 14, 28, C.white, 1)   -- contorno de seleção
		box('vce_m' .. i, 0, 0, 10, 24, C.white, 1)    -- corpo
	end
	box('vce_dh', 0, 0, 4, 14, C.white, 1)            -- alça de duração do selecionado
	box('vce_ph', PLAYHEAD_X - 1, RULER_Y, 2, H - RULER_Y - 6, C.play, 1)
	box('vce_phTop', PLAYHEAD_X - 6, RULER_Y, 12, 8, C.play, 1)
end

local function setUIVisible(v)
	for _, tag in ipairs(made) do sp(tag, 'visible', v) end
end

local function status(s, secs)
	ed.msg = s
	ed.msgT = secs or 3
end

-- snapshot para desfazer
local function pushUndo()
	ed.undo[#ed.undo + 1] = serialize()
	if #ed.undo > 60 then table.remove(ed.undo, 1) end
	ed.redo = {}
	ed.dirty = true
	ed.warnedExit = false
end
local function restoreSnapshot(s)
	local selKind, selT = ed.sel and ed.sel.kind, ed.sel and ed.sel.t
	applyData(json.decode(s))
	ed.sel = nil
	if selKind then
		for _, k in ipairs(keys[selKind]) do if abs(k.t - selT) < 0.5 and not k.locked then ed.sel = k break end end
	end
end

local function snapTime(t)
	local s = stepAt(t)
	if ed.snap == 1 then s = round(s, 1)
	elseif ed.snap == 2 then s = round(s, 4)
	elseif ed.snap == 3 then s = round(s, 0.25)
	else return round(t, 1) end
	return timeAtStep(s)
end

local function songLen() return max(1000, num(getProperty('songLength'), 0)) end

local function allKeysSorted()
	local all = {}
	for _, name in ipairs({ 'focus', 'zoom', 'bop' }) do
		for _, k in ipairs(keys[name]) do all[#all + 1] = k end
	end
	table.sort(all, function(a, b) if a.t ~= b.t then return a.t < b.t end return a.id < b.id end)
	return all
end

local function selectKey(k)
	ed.sel = k
	ed.row = 1
end

local function findAt(kind, t)
	for _, k in ipairs(keys[kind]) do
		if abs(k.t - t) < 1 and not k.locked then return k end
	end
	return nil
end

local function addKey(kind, t)
	t = snapTime(t or ed.ph)
	local existing = findAt(kind, t)
	if existing then selectKey(existing) status('Já existe um keyframe aqui: selecionado.') return end
	pushUndo()
	local k
	if kind == 'focus' then
		-- começa focando quem a seção do Psych focaria
		local char = initialChar
		for _, s in ipairs(sections) do if s.t <= t + 1 then char = s.char else break end end
		k = newFocus(t, char, 0, 0, 'CLASSIC', 'InOut', 4)
	elseif kind == 'zoom' then
		k = newZoom(t, 1, 'stage', 'linear', 'InOut', 4)
	else
		k = newBop(t, 4, 1)
	end
	table.insert(keys[kind], k)
	sortList(keys[kind])
	selectKey(k)
	status('Keyframe de ' .. (kind == 'focus' and 'Foco' or kind == 'zoom' and 'Zoom' or 'Bop') .. ' criado.')
end

local function deleteSel()
	local k = ed.sel
	if not k then status('Nada selecionado.') return end
	if k.locked then status('Esse keyframe é um evento do chart: apague no Chart Editor.') return end
	pushUndo()
	local list = keys[k.kind]
	for i = #list, 1, -1 do if list[i] == k then table.remove(list, i) end end
	ed.sel = nil
	status('Keyframe apagado.')
end

local function copySel()
	if not ed.sel then status('Nada selecionado.') return end
	local c = {}
	for f, v in pairs(ed.sel) do c[f] = v end
	ed.clip = c
	status('Copiado.')
end
local function paste()
	if not ed.clip then status('Nada copiado.') return end
	local t = snapTime(ed.ph)
	local kind = ed.clip.kind
	local old = findAt(kind, t)
	pushUndo()
	if old then
		local list = keys[kind]
		for i = #list, 1, -1 do if list[i] == old then table.remove(list, i) end end
	end
	local k = {}
	for f, v in pairs(ed.clip) do k[f] = v end
	k.id = nextId()
	k.t = t
	k.locked = false
	table.insert(keys[kind], k)
	sortList(keys[kind])
	selectKey(k)
	status('Colado.')
end

local function importSections()
	pushUndo()
	local keep = {}
	for _, k in ipairs(keys.focus) do if k.locked then keep[#keep + 1] = k end end
	keys.focus = keep
	local last = nil
	local count = 0
	for _, s in ipairs(sections) do
		if s.char ~= last then
			table.insert(keys.focus, newFocus(s.t, s.char, 0, 0, 'CLASSIC', 'InOut', 4))
			last = s.char
			count = count + 1
		end
	end
	sortList(keys.focus)
	ed.sel = nil
	status(count .. ' focos criados a partir das seções do chart.')
end

-- ===== propriedades (linhas do painel) =====
local function cycle(list, v, d)
	local i = indexOf(list, v) or 1
	i = ((i - 1 + d) % #list) + 1
	return list[i]
end
local function moveTime(k, d, big, fine)
	local s = stepAt(k.t)
	local stepSize = big and 4 or (fine and 0.25 or 1)
	if ed.snap == 4 and not big and not fine then
		k.t = max(0, round(k.t + d * 10, 1))
	else
		k.t = max(0, timeAtStep(round(s, stepSize) + d * stepSize))
	end
	sortList(keys[k.kind])
end

local function easeless(k) return k.ease == 'CLASSIC' or k.ease == 'INSTANT' end

local function rowsFor(k)
	if not k then return {} end
	local rows = {}
	rows[#rows + 1] = { 'Tempo', string.format('Step %s', fmtNum(round(stepAt(k.t), 0.01))),
		function(d, big, fine) moveTime(k, d, big, fine) end }
	if k.kind == 'focus' then
		rows[#rows + 1] = { 'Alvo', CHAR_LABEL[k.char], function(d) k.char = cycle(CHARS, k.char, d) end }
		rows[#rows + 1] = { 'X', fmtNum(k.x), function(d, big, fine) k.x = round(k.x + d * (big and 50 or (fine and 1 or 5)), 0.01) end }
		rows[#rows + 1] = { 'Y', fmtNum(k.y), function(d, big, fine) k.y = round(k.y + d * (big and 50 or (fine and 1 or 5)), 0.01) end }
		rows[#rows + 1] = { 'Ease', EASE_LABEL[k.ease] or k.ease, function(d) k.ease = cycle(EASES_FOCUS, k.ease, d) end }
	elseif k.kind == 'zoom' then
		rows[#rows + 1] = { 'Zoom', fmtNum(k.zoom), function(d, big, fine) k.zoom = max(0.05, round(k.zoom + d * (big and 0.25 or (fine and 0.01 or 0.05)), 0.001)) end }
		rows[#rows + 1] = { 'Modo', k.mode == 'direct' and 'Direct (absoluto)' or 'Stage (x palco)',
			function() k.mode = (k.mode == 'direct') and 'stage' or 'direct' end }
		rows[#rows + 1] = { 'Ease', EASE_LABEL[k.ease] or k.ease, function(d) k.ease = cycle(EASES_ZOOM, k.ease, d) end }
	else
		rows[#rows + 1] = { 'Rate (beats)', k.rate == 0 and '0 (sem bop)' or fmtNum(k.rate), function(d, big) k.rate = clamp(k.rate + d * (big and 4 or 1), 0, 64) end }
		rows[#rows + 1] = { 'Intensidade', fmtNum(k.intensity), function(d, big, fine) k.intensity = max(0, round(k.intensity + d * (big and 0.5 or (fine and 0.05 or 0.1)), 0.001)) end }
	end
	if k.kind ~= 'bop' then
		if easeless(k) or k.ease == 'linear' then
			rows[#rows + 1] = { 'Direção', '—', nil }
		else
			rows[#rows + 1] = { 'Direção', k.dir, function(d) k.dir = cycle(DIRS, k.dir, d) end }
		end
		if easeless(k) then
			rows[#rows + 1] = { 'Duração', '— (ignorada)', nil }
		else
			rows[#rows + 1] = { 'Duração', fmtNum(k.dur) .. ' steps', function(d, big, fine) k.dur = max(0, round(k.dur + d * (big and 4 or (fine and 0.25 or 1)), 0.01)) end }
		end
	end
	return rows
end

local function changeRow(d)
	local k = ed.sel
	if not k then return end
	if k.locked then status('Evento do chart (só leitura): edite no Chart Editor do Psych.') return end
	local rows = rowsFor(k)
	local r = rows[ed.row]
	if not r or not r[3] then return end
	pushUndo()
	r[3](d, keyboardPressed('SHIFT'), keyboardPressed('CONTROL'))
end

-- ===== câmera da prévia =====
local function previewCamera()
	refreshBases()
	local cx, cy, z
	if #keys.focus > 0 and ed.ph >= keys.focus[1].t then
		cx, cy = evalFocus(ed.ph)
	else
		cx, cy = ed.orig.followX, ed.orig.followY
	end
	if #keys.zoom > 0 then
		z = evalZoom(ed.ph)  -- antes do 1º zoom isso dá o zoom do palco
	elseif zoomControlled() then
		z = stageZoom
	else
		z = ed.orig.defZoom
	end
	return cx, cy, z
end

local function worldToScreen(wx, wy, cam)
	return (wx - cam.x) * cam.z + W / 2, (wy - cam.y) * cam.z + H / 2
end
local function screenToWorld(sx, sy, cam)
	return cam.x + (sx - W / 2) / cam.z, cam.y + (sy - H / 2) / cam.z
end

-- ===== abrir / fechar =====
local function musicTime() return num(getPropertyFromClass('flixel.FlxG', 'sound.music.time'), 0) end

-- áudio da prévia (via HScript, que lida melhor com os métodos do FlxSound)
local function audioPlayFrom(t)
	runHaxeCode('var t:Float = ' .. string.format('%.3f', t) .. '; for (s in [FlxG.sound.music, game.vocals, game.opponentVocals]) if (s != null && s.length > 0) s.play(true, t);')
end
local function audioPause(restoreTo)
	local code = 'for (s in [FlxG.sound.music, game.vocals, game.opponentVocals]) if (s != null) s.pause();'
	if restoreTo then
		code = code .. ' var t:Float = ' .. string.format('%.3f', restoreTo) .. '; for (s in [FlxG.sound.music, game.vocals, game.opponentVocals]) if (s != null) s.time = t;'
	end
	runHaxeCode(code)
end

local function stopPlaying()
	if not ed.playing then return end
	ed.playing = false
	if ed.audio then audioPause() end
	ed.audio = false
end

local function startPlaying()
	if ed.ph >= songLen() - 500 then ed.ph = 0 end
	ed.playing = true
	ed.audio = getProperty('startingSong') ~= true
	if ed.audio then audioPlayFrom(ed.ph) end
end

openEditor = function()
	makeUI()
	editorOpen = true
	ed.orig = {
		followX = num(getProperty('camFollow.x'), 0), followY = num(getProperty('camFollow.y'), 0),
		scrollX = num(getProperty('camGame.scroll.x'), 0), scrollY = num(getProperty('camGame.scroll.y'), 0),
		zoom = num(getProperty('camGame.zoom'), 1), defZoom = num(getProperty('defaultCamZoom'), 1),
		hudVisible = getProperty('camHUD.visible') ~= false,
		mouse = getPropertyFromClass('flixel.FlxG', 'mouse.visible') == true,
		music = musicTime(), starting = getProperty('startingSong') == true,
	}
	ed.ph = max(0, num(getSongPosition(), 0))
	ed.playing, ed.audio, ed.drag = false, false, nil
	ed.free, ed.freeX, ed.freeY, ed.viewZoom = false, 0, 0, 1
	ed.warnedExit = false
	ed.waitRelease = true   -- a mesma tecla F6 não pode fechar o editor no frame em que ele abriu
	ed.undo, ed.redo = {}, {}
	ed.dirty = false
	setUIVisible(true)
	setProperty('camHUD.visible', false)
	setPropertyFromClass('flixel.FlxG', 'mouse.visible', true)
	openCustomSubstate(SUB, true)
	status('Editor aberto. H mostra/esconde a ajuda. Arquivo: ' .. savePath(), 5)
end

local function closeEditor(force)
	if ed.dirty and not force and not ed.warnedExit then
		ed.warnedExit = true
		status('Há mudanças não salvas! Ctrl+S salva. ESC de novo sai mesmo assim (as mudanças valem até sair da música).', 6)
		return
	end
	stopPlaying()
	if not ed.orig.starting then audioPause(ed.orig.music) end
	setUIVisible(false)
	setProperty('camHUD.visible', ed.orig.hudVisible)
	setPropertyFromClass('flixel.FlxG', 'mouse.visible', ed.orig.mouse)
	setProperty('camFollow.x', ed.orig.followX)
	setProperty('camFollow.y', ed.orig.followY)
	setProperty('camGame.scroll.x', ed.orig.scrollX)
	setProperty('camGame.scroll.y', ed.orig.scrollY)
	setProperty('camGame.zoom', ed.orig.zoom)
	setProperty('defaultCamZoom', ed.orig.defZoom)
	editorOpen = false
	closeCustomSubstate()
end

-- ===== entrada =====
local function keyRepeat(key, elapsed)
	if keyboardJustPressed(key) then ed.rep[key] = 0.35 return true end
	if keyboardPressed(key) then
		ed.rep[key] = (ed.rep[key] or 0.35) - elapsed
		if ed.rep[key] <= 0 then ed.rep[key] = 0.045 return true end
	end
	return false
end

local function inRect(mx, my, x, y, w, h) return mx >= x and mx < x + w and my >= y and my < y + h end
local function overPanel(mx, my)
	if my < TOP_H or my >= TL_Y then return true end
	if inRect(mx, my, PX, PY, PW, 404) then return true end
	if ed.help and inRect(mx, my, 10, 52, 470, 430) then return true end
	return false
end
local function timeAtX(x) return ed.ph + (x - PLAYHEAD_X) * ed.msPerPx end
local function xAtTime(t) return PLAYHEAD_X + (t - ed.ph) / ed.msPerPx end
local function laneAtY(y)
	for _, ln in ipairs({ 'focus', 'zoom', 'bop' }) do
		if y >= LANE_Y[ln] and y < LANE_Y[ln] + LANE_H then return ln end
	end
	return nil
end

local function durEndX(k)
	if k.kind == 'bop' or easeless(k) then return nil end
	return xAtTime(k.t + k.dur * stepLenAt(k.t))
end

local function buttonAction(id)
	if id == 'addFocus' then addKey('focus')
	elseif id == 'addZoom' then addKey('zoom')
	elseif id == 'addBop' then addKey('bop')
	elseif id == 'delete' then deleteSel()
	elseif id == 'save' then
		local ok, p = saveData()
		if ok then ed.dirty = false status('Salvo em mods/' .. p) else status('ERRO ao salvar em mods/' .. p) end
	elseif id == 'import' then
		if ed.clock - ed.importArmed < 2.5 then importSections() ed.importArmed = -10
		else ed.importArmed = ed.clock status('Isso troca TODOS os focos do arquivo pelos das seções. Aperte de novo para confirmar.') end
	elseif id == 'play' then if ed.playing then stopPlaying() else startPlaying() end
	elseif id == 'snap' then ed.snap = (ed.snap % #SNAP_NAMES) + 1 status('Snap: ' .. SNAP_NAMES[ed.snap])
	elseif id == 'help' then ed.help = not ed.help
	end
end

local function handleMouse(cam)
	local mx, my = num(getMouseX('other'), 0), num(getMouseY('other'), 0)
	local wheel = num(getPropertyFromClass('flixel.FlxG', 'mouse.wheel'), 0)
	local ctrl, shift = keyboardPressed('CONTROL'), keyboardPressed('SHIFT')

	if wheel ~= 0 then
		if ctrl then
			ed.msPerPx = clamp(ed.msPerPx * (wheel > 0 and 0.8 or 1.25), 0.25, 40)
		elseif not ed.playing then
			local steps = shift and 4 or 1
			ed.ph = max(0, timeAtStep(round(stepAt(ed.ph), 1) - wheel * steps))
		end
	end

	-- botão direito: vista livre
	if mouseClicked('right') then ed.drag = { mode = 'pan', mx = mx, my = my, fx = ed.freeX, fy = ed.freeY } end
	if ed.drag and ed.drag.mode == 'pan' then
		if mousePressed('right') then
			ed.free = true
			ed.freeX = ed.drag.fx - (mx - ed.drag.mx) / cam.z
			ed.freeY = ed.drag.fy - (my - ed.drag.my) / cam.z
		else
			ed.drag = nil
		end
		return
	end

	if mouseClicked('left') then
		local dbl = (ed.clock - ed.lastClick) < 0.3
		ed.lastClick = ed.clock
		-- botões
		for _, b in ipairs(BTN) do
			if inRect(mx, my, b.x, b.y, BTN_W, BTN_H) then buttonAction(b.id) return end
		end
		-- linhas do painel
		if inRect(mx, my, PX, ROW_Y0, PW, ROW_H * 7) then
			local r = floor((my - ROW_Y0) / ROW_H) + 1
			local rows = rowsFor(ed.sel)
			if rows[r] then
				ed.row = r
				if mx >= PX + 132 and mx < PX + 132 + 60 then changeRow(-1)
				elseif mx >= PX + 132 + 145 then changeRow(1) end
			end
			return
		end
		-- linha do tempo
		if my >= RULER_Y and mx >= TRACK_X0 then
			local lane = laneAtY(my)
			if lane then
				-- alça de duração do selecionado
				if ed.sel and ed.sel.kind == lane and not ed.sel.locked then
					local ex = durEndX(ed.sel)
					if ex and abs(mx - ex) <= 7 then
						pushUndo()
						ed.drag = { mode = 'dur', k = ed.sel }
						return
					end
				end
				local best, bestD = nil, 8
				for _, k in ipairs(keys[lane]) do
					local d = abs(xAtTime(k.t) - mx)
					if d < bestD or (d == bestD and best and best.locked) then best, bestD = k, d end
				end
				if best then
					selectKey(best)
					if not best.locked then
						stopPlaying()
						pushUndo()
						ed.drag = { mode = 'key', k = best, dt = timeAtX(mx) - best.t }
					end
					return
				end
				if dbl then addKey(lane, timeAtX(mx)) else ed.sel = nil end
				return
			end
			-- régua: clique = pula para o tempo; arrastar = "puxa a fita"
			stopPlaying()
			ed.drag = { mode = 'scrub', mx = mx, ph = ed.ph, moved = false }
		elseif not overPanel(mx, my) then
			-- palco: arrastar o ponto do foco selecionado
			if ed.sel and ed.sel.kind == 'focus' and not ed.sel.locked then
				pushUndo()
				ed.drag = { mode = 'stage', k = ed.sel, cam = { x = cam.x, y = cam.y, z = cam.z },
					mx = mx, my = my, kx = ed.sel.x, ky = ed.sel.y }
			end
		end
	end

	if ed.drag then
		local d = ed.drag
		if not mousePressed('left') then
			if d.mode == 'key' then sortList(keys[d.k.kind]) end
			if d.mode == 'scrub' then
				if d.moved then ed.ph = clamp(snapTime(ed.ph), 0, songLen())
				else ed.ph = clamp(snapTime(d.ph + (clamp(d.mx, TRACK_X0, TRACK_X1) - PLAYHEAD_X) * ed.msPerPx), 0, songLen()) end
			end
			ed.drag = nil
			return
		end
		if d.mode == 'scrub' then
			if abs(mx - d.mx) > 3 then d.moved = true end
			if d.moved then ed.ph = clamp(d.ph - (mx - d.mx) * ed.msPerPx, 0, songLen()) end
		elseif d.mode == 'key' then
			d.k.t = max(0, snapTime(timeAtX(mx) - d.dt))
			sortList(keys[d.k.kind])
		elseif d.mode == 'dur' then
			local endT = snapTime(timeAtX(mx))
			local steps = stepAt(endT) - stepAt(d.k.t)
			d.k.dur = max(0, round(steps, 0.01))
		elseif d.mode == 'stage' then
			-- move o ponto junto com o mouse (relativo, como arrastar uma mira)
			local g = keyboardPressed('CONTROL') and 1 or 5
			d.k.x = round(d.kx + (mx - d.mx) / d.cam.z, g)
			d.k.y = round(d.ky + (my - d.my) / d.cam.z, g)
		end
	end
end

local function handleKeys(elapsed)
	local ctrl, shift = keyboardPressed('CONTROL'), keyboardPressed('SHIFT')

	if keyboardJustPressed('ESCAPE') or keyboardJustPressed(OPEN_KEY) then closeEditor(false) return true end
	if keyboardJustPressed('SPACE') then if ed.playing then stopPlaying() else startPlaying() end end

	if ctrl and keyboardJustPressed('S') then buttonAction('save') return end
	if ctrl and keyboardJustPressed('Z') then
		if #ed.undo > 0 then
			ed.redo[#ed.redo + 1] = serialize()
			restoreSnapshot(table.remove(ed.undo))
			ed.dirty = true
			status('Desfeito.')
		else status('Nada para desfazer.') end
		return
	end
	if ctrl and keyboardJustPressed('Y') then
		if #ed.redo > 0 then
			ed.undo[#ed.undo + 1] = serialize()
			restoreSnapshot(table.remove(ed.redo))
			ed.dirty = true
			status('Refeito.')
		else status('Nada para refazer.') end
		return
	end

	if not ed.playing then
		local stepSize = shift and 4 or 1
		if keyRepeat('A', elapsed) then ed.ph = max(0, timeAtStep(round(stepAt(ed.ph), stepSize) - stepSize)) end
		if keyRepeat('D', elapsed) then ed.ph = min(songLen(), timeAtStep(round(stepAt(ed.ph), stepSize) + stepSize)) end
		if keyboardJustPressed('HOME') then ed.ph = 0 end
		if keyboardJustPressed('END') then ed.ph = songLen() end
	end
	if keyboardJustPressed('LBRACKET') or keyboardJustPressed('RBRACKET') then
		local fwd = keyboardJustPressed('RBRACKET')
		local all = allKeysSorted()
		local pick = nil
		if fwd then
			for _, k in ipairs(all) do if k.t > ed.ph + 0.5 then pick = k break end end
		else
			for i = #all, 1, -1 do if all[i].t < ed.ph - 0.5 then pick = all[i] break end end
		end
		if pick then stopPlaying() ed.ph = pick.t selectKey(pick) end
	end

	if keyboardJustPressed('ONE') then addKey('focus') end
	if keyboardJustPressed('TWO') then addKey('zoom') end
	if keyboardJustPressed('THREE') then addKey('bop') end
	if keyboardJustPressed('DELETE') or keyboardJustPressed('BACKSPACE') then deleteSel() end
	if not ctrl and keyboardJustPressed('C') then copySel() end
	if not ctrl and keyboardJustPressed('V') then paste() end
	if keyboardJustPressed('H') then ed.help = not ed.help end
	if keyboardJustPressed('T') then buttonAction('snap') end
	if keyboardJustPressed('I') then buttonAction('import') end
	if keyboardJustPressed('F') then ed.free, ed.freeX, ed.freeY, ed.viewZoom = false, 0, 0, 1 status('Vista livre desligada.') end
	if keyboardJustPressed('MINUS') then ed.free = true ed.viewZoom = max(0.1, ed.viewZoom * 0.8) end
	if keyboardJustPressed('PLUS') then ed.free = true ed.viewZoom = min(5, ed.viewZoom * 1.25) end
	if keyboardJustPressed('R') and ed.sel and ed.sel.kind == 'focus' then
		if ed.sel.locked then status('Evento do chart (só leitura).') else pushUndo() ed.sel.x, ed.sel.y = 0, 0 end
	end

	local rows = rowsFor(ed.sel)
	if #rows > 0 then
		if keyRepeat('UP', elapsed) then ed.row = ((ed.row - 2) % #rows) + 1 end
		if keyRepeat('DOWN', elapsed) then ed.row = (ed.row % #rows) + 1 end
		if keyRepeat('LEFT', elapsed) then changeRow(-1) end
		if keyRepeat('RIGHT', elapsed) then changeRow(1) end
	end
	return false
end

-- ===== desenho =====
local function drawTimeline()
	local tStart, tEnd = timeAtX(TRACK_X0), timeAtX(TRACK_X1)
	-- marcas de beat / compasso
	local stepPx = stepLenAt(ed.ph) / ed.msPerPx
	local every = 1
	while stepPx * every < 6 do every = every * 2 end
	local s0 = math.ceil(stepAt(max(0, tStart)) / every) * every
	local ti, li = 1, 1
	local s = s0
	while ti <= N_TICK do
		local t = timeAtStep(s)
		if t > tEnd then break end
		local x = floor(xAtTime(t))
		local isBar = s % 16 == 0
		local isBeat = s % 4 == 0
		local tag = 'vce_tk' .. ti
		if isBar then place(tag, x, RULER_Y, 2, H - RULER_Y - 6, C.grey, 0.55)
		elseif isBeat then place(tag, x, RULER_Y + 14, 1, H - RULER_Y - 20, C.line, 0.9)
		else place(tag, x, RULER_Y + 22, 1, 8, C.line, 0.9) end
		ti = ti + 1
		if isBar and li <= N_LABEL then
			local lt = 'vce_tl' .. li
			sp(lt, 'x', x + 4)
			sp(lt, 'visible', true)
			setText(lt, tostring(floor(s)))
			li = li + 1
		end
		s = s + every
	end
	for i = ti, N_TICK do hide('vce_tk' .. i) end
	for i = li, N_LABEL do hide('vce_tl' .. i) end

	-- keyframes
	local mi = 1
	local selDrawn = false
	hide('vce_dh')
	for _, lane in ipairs({ 'focus', 'zoom', 'bop' }) do
		local y = LANE_Y[lane]
		for _, k in ipairs(keys[lane]) do
			if mi > N_MARK then break end
			local endT = k.t
			if lane ~= 'bop' and not easeless(k) then endT = k.t + k.dur * stepLenAt(k.t) end
			if endT >= tStart - 20 * ed.msPerPx and k.t <= tEnd + 20 * ed.msPerPx then
				local x = xAtTime(k.t)
				local color = lane == 'focus' and C.char[k.char] or (lane == 'zoom' and C.zoom or C.bop)
				local alpha = k.locked and 0.45 or 1
				-- duração
				if endT > k.t then
					local x2 = min(xAtTime(endT), TRACK_X1)
					local x1 = max(x, TRACK_X0)
					if x2 > x1 then place('vce_md' .. mi, x1, y + LANE_H - 8, x2 - x1, 6, color, 0.45 * alpha)
					else hide('vce_md' .. mi) end
				else
					hide('vce_md' .. mi)
				end
				if x >= TRACK_X0 - 6 and x <= TRACK_X1 + 6 then
					place('vce_m' .. mi, x - 5, y + 3, 10, 24, color, alpha)
					if k == ed.sel then
						place('vce_mo' .. mi, x - 7, y + 1, 14, 28, C.sel, 1)
						selDrawn = true
						local ex = durEndX(k)
						if ex and ex >= TRACK_X0 and ex <= TRACK_X1 and not k.locked then
							place('vce_dh', ex - 2, y + LANE_H - 12, 4, 14, C.sel, 1)
						end
					else
						hide('vce_mo' .. mi)
					end
				else
					hide('vce_m' .. mi) hide('vce_mo' .. mi)
				end
				mi = mi + 1
			end
		end
	end
	for i = mi, N_MARK do hide('vce_m' .. i) hide('vce_mo' .. i) hide('vce_md' .. i) end
end

local function drawPanel()
	local k = ed.sel
	local rows = rowsFor(k)
	if not k then
		setText('vce_pTitle', 'Nenhum keyframe')
		setText('vce_pSub', 'Clique num keyframe ou crie um (1, 2, 3).')
	else
		local title = k.kind == 'focus' and 'FOCUS CAMERA' or (k.kind == 'zoom' and 'ZOOM CAMERA' or 'SET CAMERA BOP')
		setText('vce_pTitle', title .. (k.locked and '  (chart)' or ''))
		setText('vce_pSub', fmtTime(k.t) .. '   beat ' .. fmtNum(round(stepAt(k.t) / 4, 0.01)))
	end
	if ed.row > #rows then ed.row = max(1, #rows) end
	for i = 1, 7 do
		local r = rows[i]
		if r then
			setText('vce_rl' .. i, r[1])
			setText('vce_rv' .. i, r[3] and ('<  ' .. r[2] .. '  >') or r[2])
			sp('vce_rl' .. i, 'visible', true)
			sp('vce_rv' .. i, 'visible', true)
			sp('vce_rv' .. i, 'alpha', (r[3] and not k.locked) and 1 or 0.5)
		else
			hide('vce_rl' .. i) hide('vce_rv' .. i)
		end
	end
	if #rows > 0 then place('vce_rowSel', PX + 4, ROW_Y0 + (ed.row - 1) * ROW_H, PW - 8, ROW_H - 2) else hide('vce_rowSel') end

	local info
	if k and k.locked then
		info = 'Evento do Chart Editor: só leitura aqui.'
	elseif k and k.kind == 'focus' then
		info = 'Arraste no palco para mover o ponto. R zera X/Y.'
	elseif k and k.kind == 'zoom' then
		info = 'Stage = multiplica o zoom do palco (' .. fmtNum(round(stageZoom, 0.001)) .. ').'
	elseif k then
		info = 'Rate 4 = um bop por compasso (padrão).'
	else
		info = ''
	end
	setText('vce_info', info)

	for _, b in ipairs(BTN) do
		local on = (b.id == 'play' and ed.playing) or (b.id == 'help' and ed.help)
		sp('vce_b_' .. b.id, 'color', on and C.btnOn or C.btn)
	end
	setText('vce_bt_snap', 'Snap: ' .. SNAP_NAMES[ed.snap])
	setText('vce_bt_play', ed.playing and 'Pausar [Espaço]' or 'Tocar [Espaço]')
end

local function drawStage(cam)
	for _, c in ipairs({ 0, 1, 2 }) do
		local b = bases[c]
		local sx, sy = worldToScreen(b[1], b[2], cam)
		place('vce_mk' .. c, sx - 7, sy - 7, 14, 14)
		sp('vce_mkt' .. c, 'x', sx + 10)
		sp('vce_mkt' .. c, 'y', sy - 8)
		sp('vce_mkt' .. c, 'visible', true)
	end
	local k = ed.sel
	if k and k.kind == 'focus' then
		local tx, ty = focusTarget(k)
		local sx, sy = worldToScreen(tx, ty, cam)
		place('vce_tgtH', sx - 22, sy - 1, 44, 3, C.char[k.char], 1)
		place('vce_tgtV', sx - 1, sy - 22, 3, 44, C.char[k.char], 1)
		sp('vce_tgtT', 'x', sx + 8)
		sp('vce_tgtT', 'y', sy + 16)
		sp('vce_tgtT', 'visible', true)
		setText('vce_tgtT', CHAR_SHORT[k.char] .. ' ' .. fmtNum(k.x) .. ', ' .. fmtNum(k.y))
	else
		hide('vce_tgtH') hide('vce_tgtV') hide('vce_tgtT')
	end
	if ed.free then
		local sx, sy = worldToScreen(cam.realX, cam.realY, cam)
		place('vce_cenH', sx - 10, sy, 20, 1)
		place('vce_cenV', sx, sy - 10, 1, 20)
	else
		hide('vce_cenH') hide('vce_cenV')
	end
	sp('vce_helpBg', 'visible', ed.help)
	sp('vce_help', 'visible', ed.help)
end

function onCustomSubstateUpdate(name, elapsed)
	if name ~= SUB or not editorOpen then return end
	elapsed = num(elapsed, 0.016)
	ed.clock = ed.clock + elapsed
	if ed.msgT > 0 then ed.msgT = ed.msgT - elapsed end

	if ed.playing then
		if ed.audio then ed.ph = musicTime() else ed.ph = ed.ph + elapsed * 1000 * rate end
		-- para antes do fim: se a música terminar, o Psych encerraria a fase
		if ed.ph >= songLen() - 150 then stopPlaying() ed.ph = songLen() - 150 end
	end

	local cx, cy, z = previewCamera()
	local cam = { x = cx, y = cy, z = z, realX = cx, realY = cy }
	if ed.free then cam.x, cam.y, cam.z = cx + ed.freeX, cy + ed.freeY, z * ed.viewZoom end
	if ed.drag and ed.drag.mode == 'stage' then cam = ed.drag.cam end

	if ed.waitRelease and not keyboardPressed(OPEN_KEY) and not keyboardJustPressed(OPEN_KEY) then ed.waitRelease = false end
	if not ed.waitRelease then
		if handleKeys(elapsed) then return end
		handleMouse(cam)
	end
	if not editorOpen then return end

	-- aplica a câmera da prévia (o jogo está pausado, então mexemos direto no scroll)
	setProperty('camGame.followLerp', 0)
	setProperty('camGame.scroll.x', cam.x - W / 2)
	setProperty('camGame.scroll.y', cam.y - H / 2)
	setProperty('camGame.zoom', cam.z)

	drawStage(cam)
	drawTimeline()
	drawPanel()

	local song = tostring(songName or '?')
	setText('vce_title', 'CAMERA EDITOR  -  ' .. song .. (ed.dirty and '  *' or ''))
	local r, i = evalBop(ed.ph)
	setText('vce_time', string.format('%s   Step %s   Beat %s   Zoom %s   Bop %s/%s',
		fmtTime(ed.ph), fmtNum(round(stepAt(ed.ph), 0.01)), fmtNum(round(stepAt(ed.ph) / 4, 0.01)),
		fmtNum(round(z, 0.001)), fmtNum(r), fmtNum(i)))
	setText('vce_status', ed.msgT > 0 and ed.msg or ('Snap: ' .. SNAP_NAMES[ed.snap] .. '  |  F' .. #keys.focus ..
		' Z' .. #keys.zoom .. ' B' .. #keys.bop .. '  |  H = ajuda'))
end

function onCustomSubstateDestroy(name)
	if name == SUB and editorOpen then
		-- fechado por outro motivo (ex.: outro script): restaura o básico
		editorOpen = false
		setUIVisible(false)
		setProperty('camHUD.visible', true)
	end
end

function onDestroy()
	if editorOpen then setPropertyFromClass('flixel.FlxG', 'mouse.visible', false) end
end

-- acesso para testes/depuração (não é usado pelo jogo)
VCE_DEBUG = { ed = ed, keys = keys, xAtTime = xAtTime, easeApply = easeApply, E = E, json = json }
