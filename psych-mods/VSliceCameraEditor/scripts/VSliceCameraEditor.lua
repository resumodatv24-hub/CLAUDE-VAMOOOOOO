--[[
	V-Slice Camera Editor para Psych Engine 1.0.x
	------------------------------------------------
	Recria o fluxo de câmera do Funkin' V-Slice (eventos Focus Camera, Zoom Camera e
	Set Camera Bop, com easing e duração em steps) e um editor visual com linha do tempo.

	* Durante uma música, aperte F6 (PC) ou segure o botão CAM (celular) para abrir o editor.
	* Os keyframes ficam num JSON por música (veja LEIA-ME.txt).
	* "Tocar" roda a fase dentro do editor (sem HUD, só personagens e eventos); qualquer
	  tecla/toque para.
	* Aba Arquivo > "Salvar chart" grava o chart inteiro com a câmera como eventos.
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
	if v ~= v or v == math.huge or v == -math.huge then return '0' end
	if v == floor(v) and abs(v) < 1e15 then return string.format('%d', v) end
	local s = string.format('%.6f', v):gsub('0+$', ''):gsub('%.$', '')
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
json.null = setmetatable({}, { __tostring = function() return 'null' end })  -- mantém os null do chart

local jsonStr
do -- funções internas do JSON
local function utf8char(cp)
	if cp < 0x80 then return string.char(cp) end
	if cp < 0x800 then return string.char(0xC0 + floor(cp / 64), 0x80 + cp % 64) end
	if cp < 0x10000 then return string.char(0xE0 + floor(cp / 4096), 0x80 + floor(cp / 64) % 64, 0x80 + cp % 64) end
	return string.char(0xF0 + floor(cp / 262144), 0x80 + floor(cp / 4096) % 64, 0x80 + floor(cp / 64) % 64, 0x80 + cp % 64)
end
function jsonStr(s)
	return '"' .. tostring(s):gsub('[%c"\\]', function(c)
		if c == '"' then return '\\"' elseif c == '\\' then return '\\\\'
		elseif c == '\n' then return '\\n' elseif c == '\t' then return '\\t' end
		return string.format('\\u%04x', c:byte())
	end) .. '"'
end
function json.encode(v)
	local t = type(v)
	if v == json.null then return 'null' end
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
local function isScalar(x) return type(x) ~= 'table' or x == json.null end
local function inlineable(v)
	if type(v) ~= 'table' or v == json.null then return true end
	if next(v) == nil then return true end
	if #v == 0 then return false end
	for i = 1, #v do
		local e = v[i]
		if not isScalar(e) then
			if #e == 0 and next(e) ~= nil then return false end
			for j = 1, #e do if not isScalar(e[j]) then return false end end
		end
	end
	return true
end
function json.pretty(v, ind)
	ind = ind or ''
	if inlineable(v) then return json.encode(v) end
	local inner = ind .. '\t'
	local parts = {}
	if #v > 0 then
		for i = 1, #v do parts[i] = inner .. json.pretty(v[i], inner) end
		return '[\n' .. table.concat(parts, ',\n') .. '\n' .. ind .. ']'
	end
	local ks = {}
	for k in pairs(v) do ks[#ks + 1] = tostring(k) end
	table.sort(ks)
	for _, k in ipairs(ks) do parts[#parts + 1] = inner .. jsonStr(k) .. ': ' .. json.pretty(v[k], inner) end
	return '{\n' .. table.concat(parts, ',\n') .. '\n' .. ind .. '}'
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
					pos = pos + 6
					if code >= 0xD800 and code <= 0xDBFF and s:sub(pos, pos + 1) == '\\u' then
						local low = tonumber(s:sub(pos + 2, pos + 5), 16) or 0
						code = 0x10000 + (code - 0xD800) * 0x400 + (low - 0xDC00)
						pos = pos + 6
					end
					out[#out + 1] = utf8char(code)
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
		elseif s:sub(pos, pos + 3) == 'null' then pos = pos + 4 return json.null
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
end

---------------------------------------------------------------------------
-- Easing (mesmas fórmulas do FlxEase usadas pela V-Slice)
---------------------------------------------------------------------------
local E = {}
do -- fórmulas internas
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
end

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
	if k.kind == 'zoom' then return k.x, k.y end   -- zoom que move a câmera: X/Y no mundo
	local b = bases[k.char] or bases[-1]
	return b[1] + k.x, b[2] + k.y
end

-- keyframes que mexem na posição: os Focos + os Zooms com "Mover câmera"
local function posKeys()
	local moving = false
	for _, k in ipairs(keys.zoom) do if k.move then moving = true break end end
	if not moving then return keys.focus end
	local list = {}
	for _, k in ipairs(keys.focus) do list[#list + 1] = k end
	for _, k in ipairs(keys.zoom) do if k.move then list[#list + 1] = k end end
	table.sort(list, function(a, b) if a.t ~= b.t then return a.t < b.t end return a.id < b.id end)
	return list
end

-- tempo do primeiro keyframe de posição (nil = a câmera fica com o Psych)
local function posStart()
	local list = posKeys()
	return list[1] and list[1].t or nil
end

local function evalFocus(t, list)
	list = list or posKeys()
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
		ease = ease or 'linear', dir = dir or 'InOut', dur = dur or 4, locked = locked or false,
		move = false, x = 0, y = 0 }
end
local function newBop(t, r, intensity, locked)
	return { kind = 'bop', id = nextId(), t = t, rate = r or 4, intensity = intensity or 1, locked = locked or false }
end

local function serialize()
	local out = { '{', '\t"format": ' .. jsonStr(FORMAT) .. ',', '\t"song": ' .. jsonStr(songName or '') .. ',',
		'\t"chartEvents": "ignore",' }
	local function block(name, list, fields, last)
		local items = {}
		for _, k in ipairs(list) do
			if not k.locked then
				local obj = {}
				for _, f in ipairs(fields) do obj[f] = k[f] end
				if k.kind == 'zoom' and not k.move then obj.move, obj.x, obj.y = nil, nil, nil end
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
	block('zoom', keys.zoom, { 't', 'zoom', 'mode', 'ease', 'dir', 'dur', 'move', 'x', 'y' })
	block('bop', keys.bop, { 't', 'rate', 'intensity' }, true)
	out[#out + 1] = '}'
	return table.concat(out, '\n') .. '\n'
end

local applyData
do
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

-- Lê um JSON nosso e põe os keyframes dele no lugar dos atuais
function applyData(data)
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
			local z = newZoom(num(o.t, 0), max(0.01, num(o.zoom, 1)), o.mode == 'direct' and 'direct' or 'stage',
				validEase(o.ease, EASES_ZOOM), validDir(o.dir), max(0, num(o.dur, 4)))
			if o.move == true then z.move, z.x, z.y = true, num(o.x, 0), num(o.y, 0) end
			table.insert(keys.zoom, z)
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
end

-- Eventos colocados no Chart Editor viram keyframes (editáveis no editor)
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
					ease or 'CLASSIC', dir or 'InOut', max(0, num(b[2], 4))))
			elseif name == 'Zoom Camera' then
				local a = split(v1, ',')
				local b = split(v2, ',')
				local ease, dir = parseEase(b[1] or '', false)
				local mode = (a[2] or ''):lower() == 'direct' and 'direct' or 'stage'
				local z = newZoom(t, max(0.01, num(a[1], 1)), mode, ease or 'linear', dir or 'InOut',
					max(0, num(b[2], 4)))
				-- "zoom, modo, x, y": o zoom também leva a câmera até X/Y
				if tonumber(trim(a[3] or '')) and tonumber(trim(a[4] or '')) then
					z.move, z.x, z.y = true, tonumber(trim(a[3])), tonumber(trim(a[4]))
				end
				table.insert(keys.zoom, z)
			else
				table.insert(keys.bop, newBop(t, max(0, floor(num(trim(v1), 4))), num(trim(v2), 1)))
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
				table.insert(keys.focus, newFocus(t, c, num(o.x, 0), num(o.y, 0), ease, dir, max(0, num(o.duration, 4))))
			elseif name == 'ZoomCamera' then
				local ease, dir = easeOf(false, 'linear')
				table.insert(keys.zoom, newZoom(t, max(0.01, num(o.zoom, 1)), o.mode == 'direct' and 'direct' or 'stage',
					ease, dir, max(0, num(o.duration, 4))))
			else
				table.insert(keys.bop, newBop(t, max(0, floor(num(o.rate, 4))), num(o.intensity, 1)))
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

local chartEventsIgnored = false
local function loadFile()
	chartEventsIgnored = false
	for _, c in ipairs(candidatePaths()) do
		if checkFileExists('mods/' .. c.path, true) == true then
			local txt = getTextFromFile(c.path)
			local data, err = json.decode(txt)
			if type(data) == 'table' then
				applyData(data)
				loadedFrom = c.path
				chartEventsIgnored = data.chartEvents == 'ignore'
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

local mobileUI = false            -- interface grande de toque (celular)
local isMobileDevice = false
local openBtnEnabled = false
local openBtnCorner = 'Topo esquerdo'

-- teste com a gameplay de verdade
local test = { live = false, wait = false, botWas = nil, ended = false, resetStart = false, pendingLive = false }

---------------------------------------------------------------------------
-- Entrada: toque (FlxG.touches, lido via HScript) com o mouse como reserva
---------------------------------------------------------------------------
local inp = {
	x = 0, y = 0, down = false, pressed = false, released = false,
	rdown = false, rpressed = false, wheel = 0,
	n = 0, x2 = 0, y2 = 0, back = false, src = 'mouse', id = -1, touchAvail = false
}
local haxeInput = nil
local hasMouse = getMouseX ~= nil and mousePressed ~= nil and mouseClicked ~= nil

local function initInput()
	if haxeInput ~= nil then return end
	haxeInput = false
	if runHaxeCode == nil or runHaxeFunction == nil then return end
	runHaxeCode([[
		function vceInput() {
			var out = [0, 0];
			try { if (FlxG.android.justReleased.BACK) out[1] = 1; } catch (e:Dynamic) {}
			try {
				var list = FlxG.touches.list;
				out[0] = 1;
				for (t in list) {
					if (!t.pressed) continue;
					var x:Float = t.screenX;
					var y:Float = t.screenY;
					try { var p = t.getScreenPosition(game.camOther); x = p.x; y = p.y; p.put(); } catch (e2:Dynamic) {}
					out.push(t.touchPointID); out.push(x); out.push(y);
				}
			} catch (e:Dynamic) {}
			return out;
		}
		function vceHideCams(hide:Bool) {
			var list = FlxG.cameras.list;
			var idx = list.indexOf(game.camOther);
			if (hide) {
				var hidden:Array<Dynamic> = getVar('vceHiddenCams');
				if (hidden == null) hidden = [];
				if (idx >= 0) for (i in (idx + 1)...list.length) if (list[i].visible) { list[i].visible = false; hidden.push(list[i]); }
				setVar('vceHiddenCams', hidden);
			} else {
				var hidden = getVar('vceHiddenCams');
				if (hidden != null) for (c in hidden) c.visible = true;
				setVar('vceHiddenCams', null);
			}
			return true;
		}
	]])
	local r = runHaxeFunction('vceInput')
	haxeInput = type(r) == 'table'
	if haxeInput then inp.touchAvail = r[1] == 1 end
end

local function readInput()
	local prevDown = inp.down
	inp.pressed, inp.released, inp.rpressed, inp.wheel, inp.back = false, false, false, 0, false

	local touches = {}
	if haxeInput then
		local r = runHaxeFunction('vceInput')
		if type(r) == 'table' then
			inp.touchAvail = r[1] == 1
			inp.back = r[2] == 1
			local i = 3
			while r[i + 2] ~= nil do
				touches[#touches + 1] = { id = r[i], x = num(r[i + 1], 0), y = num(r[i + 2], 0) }
				i = i + 3
			end
		end
	end

	if #touches > 0 or (prevDown and inp.src == 'touch') then
		local prim = nil
		if prevDown and inp.src == 'touch' then
			for _, t in ipairs(touches) do if t.id == inp.id then prim = t end end
			if not prim then inp.down = false inp.released = true end
		elseif #touches > 0 then
			prim = touches[1]
			inp.id = prim.id
			if not prevDown then inp.pressed = true end
			inp.down = true
			inp.src = 'touch'
		end
		if prim then inp.x, inp.y = prim.x, prim.y end
		inp.n = #touches
		if inp.n >= 2 then
			for _, t in ipairs(touches) do
				if t.id ~= inp.id then inp.x2, inp.y2 = t.x, t.y break end
			end
		end
		inp.rdown = false
		return
	end

	inp.n = 0
	if hasMouse then
		inp.src = 'mouse'
		inp.x, inp.y = num(getMouseX('other'), 0), num(getMouseY('other'), 0)
		inp.down = mousePressed('left') == true
		inp.pressed = inp.down and not prevDown
		inp.released = prevDown and not inp.down
		inp.rpressed = mouseClicked('right') == true
		inp.rdown = mousePressed('right') == true
		inp.wheel = num(getPropertyFromClass('flixel.FlxG', 'mouse.wheel'), 0)
		inp.n = inp.down and 1 or 0
	else
		inp.down = false
		inp.released = prevDown
	end
end

---------------------------------------------------------------------------
-- Sessão: guarda as edições não salvas quando o teste reinicia a música
---------------------------------------------------------------------------
local SESSION_FIELD = 'save.data.vceCameraSession'
local function sessionKey() return songKey() .. '|' .. tostring(difficultyName or '') end
local function readSessionRaw()
	local raw = getPropertyFromClass('flixel.FlxG', SESSION_FIELD)
	if type(raw) ~= 'string' or raw == '' then return nil end
	local s = json.decode(raw)
	if type(s) ~= 'table' or s.key ~= sessionKey() then return nil end
	return s
end
local function writeSessionRaw(s) setPropertyFromClass('flixel.FlxG', SESSION_FIELD, json.encode(s)) end
local function clearSession() setPropertyFromClass('flixel.FlxG', SESSION_FIELD, '') end

---------------------------------------------------------------------------
-- Botão "CAM" na tela (abre o editor sem teclado; no teste, volta ao editor)
---------------------------------------------------------------------------
local openBtn = { made = false, hold = 0, x = 10, y = 10, w = 84, h = 84 }
local OPEN_HOLD = 0.5

local function makeOpenButton()
	if openBtn.made then return end
	openBtn.made = true
	local W0, H0 = num(screenWidth, 1280), num(screenHeight, 720)
	local c = openBtnCorner
	openBtn.x = (c == 'Topo direito' or c == 'Baixo direito') and (W0 - openBtn.w - 10) or 10
	openBtn.y = (c == 'Baixo esquerdo' or c == 'Baixo direito') and (H0 - openBtn.h - 10) or 10
	makeLuaSprite('vce_openBg', '', openBtn.x, openBtn.y)
	makeGraphic('vce_openBg', openBtn.w, openBtn.h, '1C1C22')
	setObjectCamera('vce_openBg', 'other')
	setProperty('vce_openBg.alpha', 0.35)
	addLuaSprite('vce_openBg', true)
	makeLuaSprite('vce_openBar', '', openBtn.x, openBtn.y + openBtn.h - 10)
	makeGraphic('vce_openBar', openBtn.w, 10, '4A6CF0')
	setObjectCamera('vce_openBar', 'other')
	setProperty('vce_openBar.origin.x', 0)
	setProperty('vce_openBar.scale.x', 0.001)
	addLuaSprite('vce_openBar', true)
	makeLuaText('vce_openTxt', 'CAM', openBtn.w, openBtn.x, openBtn.y + 22)
	setTextSize('vce_openTxt', 24)
	setTextAlignment('vce_openTxt', 'center')
	setObjectCamera('vce_openTxt', 'other')
	setProperty('vce_openTxt.alpha', 0.6)
	addLuaText('vce_openTxt')
	makeLuaText('vce_openTip', 'segure', openBtn.w, openBtn.x, openBtn.y + 52)
	setTextSize('vce_openTip', 14)
	setTextAlignment('vce_openTip', 'center')
	setObjectCamera('vce_openTip', 'other')
	setProperty('vce_openTip.alpha', 0.5)
	addLuaText('vce_openTip')
end

local function showOpenButton(v)
	if not openBtn.made then return end
	for _, t in ipairs({ 'vce_openBg', 'vce_openBar', 'vce_openTxt', 'vce_openTip' }) do setProperty(t .. '.visible', v) end
end

local function keyAt(list, t)
	local cur = nil
	for _, k in ipairs(list) do if k.t <= t then cur = k else break end end
	return cur
end
local function easeText(k)
	if k.ease == 'CLASSIC' then return 'Classic' end
	if k.ease == 'INSTANT' then return 'Instant' end
	return (EASE_LABEL[k.ease] or k.ease) .. (k.ease == 'linear' and '' or (' ' .. k.dir)) .. ' ' .. fmtNum(k.dur) .. 'st'
end
---------------------------------------------------------------------------
-- Criação
---------------------------------------------------------------------------
local restoreSession, liveUpdate, liveBeginAfterRestart -- definidas no editor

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
	if not chartEventsIgnored then readChartEvents() end

	-- celular?
	initInput()
	local target = tostring(buildTarget or ''):lower()
	isMobileDevice = target == 'android' or target == 'ios' or target == 'iphone'
		or (target == 'unknown' and inp.touchAvail and not hasMouse)
	local uiMode = tostring(setting('uiMode', 'Auto'))
	if uiMode == 'Celular' then mobileUI = true
	elseif uiMode == 'PC' then mobileUI = false
	else mobileUI = isMobileDevice end
	local btn = tostring(setting('openButton', 'Auto'))
	openBtnEnabled = btn == 'Sempre' or (btn ~= 'Nunca' and isMobileDevice)
	openBtnCorner = tostring(setting('openButtonPos', 'Topo esquerdo'))
	if openBtnEnabled then makeOpenButton() end

	ready = true
	restoreSession()
	if test.pendingLive then test.pendingLive = false liveBeginAfterRestart() end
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
	local p0 = posStart()
	if p0 and t >= p0 then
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
	return ready and not editorOpen and getProperty('paused') ~= true and getProperty('inCutscene') ~= true
		and getProperty('endingSong') ~= true and not inGameOver
end

local openEditor -- definida mais abaixo

local function updateOpenButton(elapsed)
	readInput()
	local inside = inp.down and inp.x >= openBtn.x and inp.x < openBtn.x + openBtn.w
		and inp.y >= openBtn.y and inp.y < openBtn.y + openBtn.h
	if inside then openBtn.hold = openBtn.hold + elapsed else openBtn.hold = 0 end
	setProperty('vce_openBar.scale.x', max(0.001, min(1, openBtn.hold / OPEN_HOLD)))
	setProperty('vce_openBg.alpha', inside and 0.7 or 0.35)
	return openBtn.hold >= OPEN_HOLD
end

function onUpdatePost(elapsed)
	if not ready then return end
	if test.live then
		-- teste dentro do editor: a fase roda e o editor fica por cima
		local t = num(getSongPosition(), 0)
		if t >= 0 and not inGameOver then applyCamera(t, elapsed) end
		liveUpdate(elapsed)
		return
	end
	if canOpenEditor() then
		if useHotkey and keyboardJustPressed(OPEN_KEY) then openEditor() return end
		if openBtnEnabled and updateOpenButton(elapsed) then
			openBtn.hold = 0
			setProperty('vce_openBar.scale.x', 0.001)
			openEditor()
			return
		end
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

-- o "Tocar" reiniciou a música num ponto: depois que ela começa, volta ao normal
function onSongStart()
	if test.resetStart then
		test.resetStart = false
		setPropertyFromClass('states.PlayState', 'startOnTime', 0)
	end
end

local liveStop -- definida no editor

-- no teste, o fim da música volta para o editor em vez de sair da fase
function onEndSong()
	if test.live then
		test.ended = true
		liveStop()
		return Function_Stop
	end
	return Function_Continue
end

-- durante o teste não abre o menu de pausa (o editor fica por cima)
function onPause()
	if test.live or editorOpen then return Function_Stop end
	return Function_Continue
end

---------------------------------------------------------------------------
-- EDITOR
---------------------------------------------------------------------------
do -- o editor fica num bloco próprio (limite de 200 variáveis locais do Lua)
local W, H = 1280, 720
local C = {} -- cores (FlxColor int), preenchidas na criação da interface
local uiMade = false
local made = {}       -- todas as tags da interface
local isBtnTag = {}
local cache = {}

-- Dois tamanhos: PC (mouse/teclado) e celular (toque, tudo maior)
local LAYOUTS = {
	pc = {
		TOP_H = 44, TB_Y = 6, TB_H = 32,
		PX = 920, PW = 350, PY = 50, PH = 410,
		PTAB_Y = 54, PTAB_H = 28, PTAB_W = 171,
		P_TITLE_Y = 88, ROW_Y0 = 112, ROW_H = 30, ROWS = 9,
		ROW_MINUS_X = 128, ROW_BTN_W = 34, ROW_VAL_X = 166, ROW_VAL_W = 140,
		INFO_Y = 386, CAP_Y = 424, CAP_H = 30, PAD_KEY_H = 54, PAD_STEP = 61,
		LIST_Y0 = 112, LIST_H = 26, LIST_ROWS = 13,
		TOOL_Y = 468, TOOL_H = 34, TAB_X0 = 10, TAB_W = 84, TAB_STEP = 88, ACT_X0 = 456, ACT_W = 130, ACT_STEP = 136,
		TL_Y = 510, RULER_Y = 512, RULER_H = 28, LANE_Y = { focus = 544, zoom = 588, bop = 632 }, LANE_H = 40,
		OV_Y = 680, OV_H = 26,
		TRACK_X0 = 100, TRACK_X1 = 1270, MARK_W = 10, MARK_H = 28, GRAB = 8, DUR_GRAB = 7,
		TEXT = 15, SMALL = 13, BTN_TEXT = 13, TITLE = 16, LANE_TEXT = 15, LIST_TEXT = 13, HELP_TEXT = 14,
		HELP = { 10, 52, 900, 410 }, TAP_MOVE = 4, MARK_S = 14,
	},
	mobile = {
		TOP_H = 58, TB_Y = 6, TB_H = 46,
		PX = 860, PW = 412, PY = 64, PH = 392,
		PTAB_Y = 68, PTAB_H = 40, PTAB_W = 202,
		P_TITLE_Y = 114, ROW_Y0 = 140, ROW_H = 40, ROWS = 7,
		ROW_MINUS_X = 146, ROW_BTN_W = 54, ROW_VAL_X = 202, ROW_VAL_W = 148,
		INFO_Y = nil, CAP_Y = 422, CAP_H = 32, PAD_KEY_H = 52, PAD_STEP = 58,
		LIST_Y0 = 142, LIST_H = 42, LIST_ROWS = 7,
		TOOL_Y = 462, TOOL_H = 50, TAB_X0 = 8, TAB_W = 96, TAB_STEP = 100, ACT_X0 = 512, ACT_W = 120, ACT_STEP = 126,
		TL_Y = 518, RULER_Y = 520, RULER_H = 30, LANE_Y = { focus = 554, zoom = 600, bop = 646 }, LANE_H = 42,
		OV_Y = 692, OV_H = 24,
		TRACK_X0 = 100, TRACK_X1 = 1272, MARK_W = 16, MARK_H = 34, GRAB = 28, DUR_GRAB = 26,
		TEXT = 18, SMALL = 15, BTN_TEXT = 17, TITLE = 19, LANE_TEXT = 18, LIST_TEXT = 16, HELP_TEXT = 16,
		HELP = { 8, 64, 846, 392 }, TAP_MOVE = 14, MARK_S = 20,
	},
}
local L = LAYOUTS.pc
local PLAYHEAD_X = 690
local K = {} -- constantes do editor
K.N_MARK, K.N_TICK, K.N_LABEL, K.N_OV = 90, 80, 14, 160

K.TABS = { 'keys', 'edit', 'view', 'file', 'test' }
K.PAD_KEYS = { { '7', '7' }, { '8', '8' }, { '9', '9' }, { '4', '4' }, { '5', '5' }, { '6', '6' },
	{ '1', '1' }, { '2', '2' }, { '3', '3' }, { 'minus', '-' }, { '0', '0' }, { 'dot', '.' },
	{ 'back', 'Apagar' }, { 'cancel', 'Cancelar' }, { 'ok', 'OK' } }
K.DIGITS = { [0] = 'ZERO', 'ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT', 'NINE' }
K.TAB_LABEL = { keys = 'Keys', edit = 'Editar', view = 'Vista', file = 'Arquivo', test = 'Teste' }
K.TAB_ACTIONS = {
	keys = { { 'addFocus', '+ Foco', '1' }, { 'addZoom', '+ Zoom', '2' }, { 'addBop', '+ Bop', '3' },
		{ 'delete', 'Apagar', 'Del' }, { 'copy', 'Copiar', 'C' }, { 'paste', 'Colar', 'V' } },
	edit = { { 'prevKey', '< Key', '[' }, { 'nextKey', 'Key >', ']' }, { 'snap', 'Snap', 'T' },
		{ 'stepMode', 'Passo' }, { 'resetXY', 'Zerar XY', 'R' }, { 'import', 'Seções', 'I' } },
	view = { { 'dragMode', 'Ponto' }, { 'resetView', 'Centro', 'F' }, { 'tlOut', 'Linha -', '-', true },
		{ 'tlIn', 'Linha +', '+', true }, { 'hideUI', 'Esconder', 'U' }, { 'help', 'Ajuda', 'H' } },
	file = { { 'save', 'Salvar câmera', '^S' }, { 'saveChart', 'Salvar chart' }, { 'discard', 'Descartar' },
		{ 'where', 'Onde salva?' } },
	test = { { 'playtest', 'Tocar fase', 'Espaço' }, { 'fromStart', 'Do início' }, { 'preview', 'Prévia câm.', 'P' } },
}

-- Botões. rep = segurar repete (para os +/-)
local BTN = {}
local function buildButtons()
	BTN = {}
	local function b(id, label, x, y, w, h, opt)
		opt = opt or {}
		BTN[#BTN + 1] = { id = id, label = label, x = x, y = y, w = w, h = h, rep = opt.rep, tab = opt.tab, group = opt.group,
			tag = 'vce_b' .. (#BTN + 1), ltag = 'vce_bl' .. (#BTN + 1) }
	end
	local m = mobileUI
	local y, h = L.TB_Y, L.TB_H
	-- barra de cima
	if m then
		b('close', 'X Fechar', 8, y, 104, h)
		b('playtest', 'Tocar', 118, y, 150, h)
		b('stepBack', '<', 274, y, 58, h, { rep = true })
		b('stepFwd', '>', 336, y, 58, h, { rep = true })
		b('undo', 'Desfaz', 922, y, 112, h)
		b('redo', 'Refaz', 1040, y, 108, h)
		b('save', 'Salvar', 1154, y, 118, h)
	else
		b('close', 'Fechar [Esc]', 6, y, 110, h)
		b('playtest', 'Tocar [Espaço]', 120, y, 130, h)
		b('stepBack', '< [A]', 254, y, 56, h, { rep = true })
		b('stepFwd', '[D] >', 314, y, 56, h, { rep = true })
		b('undo', 'Desfazer [^Z]', 916, y, 116, h)
		b('redo', 'Refazer [^Y]', 1036, y, 116, h)
		b('save', 'Salvar [^S]', 1156, y, 118, h)
	end
	-- abas das ferramentas + ações de cada aba
	for i, t in ipairs(K.TABS) do
		b('tab_' .. t, K.TAB_LABEL[t], L.TAB_X0 + (i - 1) * L.TAB_STEP, L.TOOL_Y, L.TAB_W, L.TOOL_H, { group = 'tab' })
		for j, a in ipairs(K.TAB_ACTIONS[t]) do
			local lab = a[2]
			if not m and a[3] then lab = lab .. ' [' .. a[3] .. ']' end
			b(a[1], lab, L.ACT_X0 + (j - 1) * L.ACT_STEP, L.TOOL_Y, L.ACT_W, L.TOOL_H, { tab = t, rep = a[4] })
		end
	end
	-- abas do painel
	b('ptab_props', 'Propriedades', L.PX + 4, L.PTAB_Y, L.PTAB_W, L.PTAB_H, { group = 'ptab' })
	b('ptab_list', m and 'Lista' or 'Lista [L]', L.PX + 8 + L.PTAB_W, L.PTAB_Y, L.PTAB_W, L.PTAB_H, { group = 'ptab' })
	-- +/- de cada linha do painel
	for i = 1, L.ROWS do
		local ry = L.ROW_Y0 + (i - 1) * L.ROW_H
		b('rm' .. i, '-', L.PX + L.ROW_MINUS_X, ry + 3, L.ROW_BTN_W, L.ROW_H - 6, { rep = true, group = 'row' })
		b('rp' .. i, '+', L.PX + L.PW - L.ROW_BTN_W - 8, ry + 3, L.ROW_BTN_W, L.ROW_H - 6, { rep = true, group = 'row' })
	end
	-- pegar a posição da câmera do editor
	b('useCam', m and 'Usar câmera atual (X/Y)' or 'Usar câmera atual (X/Y) [G]', L.PX + 8, L.CAP_Y, L.PW - 16, L.CAP_H, { group = 'cap' })
	-- teclado de números (digitar um valor)
	local kw = floor((L.PW - 32) / 3)
	for i, kk in ipairs(K.PAD_KEYS) do
		local col, row = (i - 1) % 3, floor((i - 1) / 3)
		b('pad_' .. kk[1], kk[2], L.PX + 8 + col * (kw + 8), L.PY + 108 + row * L.PAD_STEP, kw, L.PAD_KEY_H, { group = 'pad' })
	end
	-- rolar a lista
	local lh = L.LIST_H * L.LIST_ROWS
	local bw = m and 46 or 26
	b('listUp', '^', L.PX + L.PW - bw - 4, L.LIST_Y0, bw, floor(lh / 2) - 2, { rep = true, group = 'list' })
	b('listDown', 'v', L.PX + L.PW - bw - 4, L.LIST_Y0 + floor(lh / 2) + 2, bw, floor(lh / 2) - 2, { rep = true, group = 'list' })
	b('showUI', m and 'Mostrar UI' or 'Mostrar [U]', 8, 6, m and 150 or 110, m and 46 or 30, { group = 'show' })
end

-- estado do editor
local ed = {
	ph = 0, playing = false, audio = false, msPerPx = 2, snap = 1, stepMode = 1, dragMode = 1,
	sel = nil, row = 1, freeX = 0, freeY = 0, viewZoom = 1, free = false, hidden = false,
	help = true, msg = '', msgT = 0, dirty = false, warnedExit = false,
	undo = {}, redo = {}, clip = nil, g = nil, lastTap = { t = -10, x = 0, y = 0 }, clock = 0,
	importArmed = -10, discardArmed = -10, rep = {}, waitRelease = false, orig = {},
	tab = 'keys', ptab = 'props', listTop = 1, recovered = false, rowTop = 1, typing = nil, lastCam = nil
}
K.SNAP_NAMES = { 'Step', 'Beat', '1/4 Step', 'Livre' }
K.STEP_NAMES = { 'x1', 'x10', 'fino' }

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
	sp(tag, 'x', x) sp(tag, 'y', y)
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
local function show(tag, v) sp(tag, 'visible', v and true or false) end
local function label(tag, s, w, x, y, size, align)
	makeLuaText(tag, s, w, x, y)
	setTextSize(tag, size or 16)
	setTextBorder(tag, 1, '000000')
	setTextAlignment(tag, align or 'left')
	setObjectCamera(tag, 'other')
	addLuaText(tag)
	made[#made + 1] = tag
	cache[tag .. '|text'] = s
	cache[tag .. '|x'] = x
	cache[tag .. '|y'] = y
end

K.HELP_PC = table.concat({
	'CAMERA EDITOR (estilo V-Slice)                     clique aqui ou H fecha esta ajuda',
	'',
	'TOCAR [Espaço] roda a FASE dentro do editor a partir do cursor: sem HUD, só os',
	'personagens cantando e os eventos acontecendo, com a câmera editada e a linha do',
	'tempo andando junto. Espaço / Esc / clique para e volta a editar. P = só a câmera.',
	'',
	'ABAS: Keys (criar/apagar/copiar), Editar (snap, passo, seções), Vista (arrastar',
	'ponto ou vista, zoom da linha do tempo), Arquivo (salvar câmera ou chart inteiro),',
	'Teste. No painel: Propriedades do keyframe ou Lista com todos os keyframes [L].',
	'',
	'A / D anda 1 step (Shift = 1 beat)    [ / ] keyframe anterior / próximo',
	'1 / 2 / 3 novo Foco / Zoom / Bop      Del apaga    C / V copia / cola',
	'Cima/Baixo escolhe a propriedade, Esq./Dir. muda (Shift x10, Ctrl fino); Enter ou',
	'clique no valor = digitar o número. G = usar a posição atual da câmera no keyframe.',
	'Ctrl+Z / Ctrl+Y desfaz / refaz        Ctrl+S salva a câmera',
	'',
	'MOUSE: clique na régua pula o cursor; arraste a linha do tempo para rolar; arraste',
	'um keyframe (tempo) ou a ponta branca da barra (duração); duplo clique numa faixa',
	'cria keyframe; a barra de baixo mostra a música inteira. No palco, arraste o ponto',
	'do Foco; botão direito arrasta a vista; Ctrl+roda dá zoom na linha do tempo.',
}, '\n')

K.HELP_MOBILE = table.concat({
	'CAMERA EDITOR  -  toque aqui para fechar a ajuda',
	'',
	'TOCAR: a fase roda aqui dentro a partir do cursor (sem HUD, só',
	'personagens e eventos). Toque em qualquer lugar para parar.',
	'',
	'ABAS embaixo: Keys, Editar, Vista, Arquivo e Teste.',
	'Painel: "Propriedades" (- e +, segure para repetir) ou "Lista".',
	'',
	'LINHA DO TEMPO: toque na régua leva o cursor; arraste rola;',
	'pinça dá zoom; toque duplo numa faixa cria keyframe; arraste',
	'o keyframe ou a pontinha branca da barra (duração).',
	'A barra fininha de baixo é a música inteira: toque para pular.',
	'',
	'PALCO: modo Ponto arrasta o ponto do Foco; modo Vista olha em',
	'volta; dois dedos movem e dão zoom ("Centro" volta).',
	'',
	'Toque num número do painel para digitar o valor.',
	'Zoom com "Mover câmera" leva a câmera até um X/Y.',
	'Arquivo > "Salvar chart" grava o chart inteiro com a câmera.',
}, '\n')

local function makeUI()
	if uiMade then return end
	uiMade = true
	W, H = num(screenWidth, 1280), num(screenHeight, 720)
	L = mobileUI and LAYOUTS.mobile or LAYOUTS.pc
	PLAYHEAD_X = floor((L.TRACK_X0 + L.TRACK_X1) / 2)
	if mobileUI then ed.msPerPx = 3 end
	buildButtons()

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
	C.btnDown = getColorFromHex('6A6A80')
	C.tab = getColorFromHex('26262E')
	C.green = getColorFromHex('2E9E57')
	C.char = {
		[-1] = getColorFromHex('E6E6E6'), [0] = getColorFromHex('31B0D1'),
		[1] = getColorFromHex('AF66CE'), [2] = getColorFromHex('E0446B')
	}
	local ms = L.MARK_S

	-- marcadores no palco
	for _, c in ipairs({ 0, 1, 2 }) do
		box('vce_mk' .. c, 0, 0, ms, ms, C.char[c], 0.9)
		label('vce_mkt' .. c, CHAR_SHORT[c], 80, 0, 0, L.TEXT, 'left')
	end
	box('vce_tgtH', 0, 0, 44, 3, C.white, 1)
	box('vce_tgtV', 0, 0, 3, 44, C.white, 1)
	label('vce_tgtT', '', 240, 0, 0, L.SMALL, 'left')
	box('vce_cenH', 0, 0, 20, 1, C.grey, 0.8)
	box('vce_cenV', 0, 0, 1, 20, C.grey, 0.8)

	-- barra de cima
	box('vce_top', 0, 0, W, L.TOP_H, C.panel, 0.94)
	if mobileUI then
		label('vce_title', '', 520, 400, 6, L.SMALL + 1, 'center')
		label('vce_time', '', 520, 400, 27, L.TEXT - 1, 'center')
	else
		label('vce_title', '', 530, 380, 4, L.TITLE - 1, 'center')
		label('vce_time', '', 530, 380, 24, L.SMALL, 'center')
	end
	label('vce_status', '', 840, 8, L.TOP_H + 4, L.SMALL, 'left')

	-- painel (propriedades / lista)
	box('vce_panel', L.PX, L.PY, L.PW, L.PH, C.panel, 0.94)
	label('vce_pTitle', '', L.PW - 20, L.PX + 10, L.P_TITLE_Y, L.TITLE, 'left')
	box('vce_rowSel', L.PX + 4, L.ROW_Y0, L.PW - 8, L.ROW_H - 2, C.row, 0.55)
	for i = 1, L.ROWS do
		local y = L.ROW_Y0 + (i - 1) * L.ROW_H + floor((L.ROW_H - L.TEXT) / 2) - 1
		label('vce_rl' .. i, '', L.ROW_MINUS_X - 12, L.PX + 10, y, L.TEXT, 'left')
		label('vce_rv' .. i, '', L.ROW_VAL_W, L.PX + L.ROW_VAL_X, y, L.TEXT, 'center')
	end
	if L.INFO_Y then label('vce_info', '', L.PW - 20, L.PX + 10, L.INFO_Y, L.SMALL, 'left') end
	label('vce_rowMore', '', 170, L.PX + L.PW - 180, L.P_TITLE_Y + 3, L.SMALL, 'right')
	for i = 1, L.LIST_ROWS do
		local y = L.LIST_Y0 + (i - 1) * L.LIST_H
		box('vce_lbg' .. i, L.PX + 4, y + 1, L.PW - 60, L.LIST_H - 2, C.row, 0.55)
		box('vce_lc' .. i, L.PX + 10, y + floor(L.LIST_H / 2) - 6, 12, 12, C.white, 1)
		label('vce_lt' .. i, '', L.PW - 90, L.PX + 28, y + floor((L.LIST_H - L.LIST_TEXT) / 2) - 1, L.LIST_TEXT, 'left')
	end
	label('vce_lempty', 'Nenhum keyframe ainda.', L.PW - 70, L.PX + 12, L.LIST_Y0 + 8, L.TEXT, 'left')

	-- barra de ferramentas
	box('vce_tool', 0, L.TOOL_Y - 4, W, L.TOOL_H + 8, C.tab, 0.94)

	-- linha do tempo
	box('vce_tl', 0, L.TL_Y, W, H - L.TL_Y, C.panel, 0.96)
	box('vce_ruler', L.TRACK_X0, L.RULER_Y, L.TRACK_X1 - L.TRACK_X0, L.RULER_H, C.dark, 1)
	for _, ln in ipairs({ 'focus', 'zoom', 'bop' }) do
		box('vce_lane_' .. ln, L.TRACK_X0, L.LANE_Y[ln], L.TRACK_X1 - L.TRACK_X0, L.LANE_H, C.panel2, 1)
	end
	local ly = floor((L.LANE_H - L.LANE_TEXT) / 2)
	label('vce_lf', 'FOCO', 95, 8, L.LANE_Y.focus + ly, L.LANE_TEXT, 'left')
	label('vce_lz', 'ZOOM', 95, 8, L.LANE_Y.zoom + ly, L.LANE_TEXT, 'left')
	label('vce_lb', 'BOP', 95, 8, L.LANE_Y.bop + ly, L.LANE_TEXT, 'left')
	label('vce_lr', 'STEP', 95, 8, L.RULER_Y + floor((L.RULER_H - L.SMALL) / 2), L.SMALL, 'left')
	label('vce_lo', 'MÚSICA', 95, 8, L.OV_Y + floor((L.OV_H - L.SMALL) / 2), L.SMALL, 'left')
	for i = 1, K.N_TICK do box('vce_tk' .. i, 0, L.RULER_Y, 1, 10, C.line, 1) end
	for i = 1, K.N_LABEL do label('vce_tl' .. i, '', 80, 0, L.RULER_Y + 2, mobileUI and 15 or 12, 'left') end
	for i = 1, K.N_MARK do
		box('vce_md' .. i, 0, 0, 1, 6, C.white, 0.5)                    -- barra da duração
		box('vce_mo' .. i, 0, 0, L.MARK_W + 4, L.MARK_H + 4, C.white, 1) -- contorno de seleção
		box('vce_m' .. i, 0, 0, L.MARK_W, L.MARK_H, C.white, 1)          -- corpo
	end
	box('vce_dh', 0, 0, mobileUI and 8 or 4, mobileUI and 22 or 14, C.white, 1) -- alça da duração
	local lanesBottom = L.LANE_Y.bop + L.LANE_H
	box('vce_ph', PLAYHEAD_X - 1, L.RULER_Y, 2, lanesBottom - L.RULER_Y, C.play, 1)
	box('vce_phTop', PLAYHEAD_X - 6, L.RULER_Y, 12, 8, C.play, 1)

	-- visão geral da música inteira
	box('vce_ovbg', L.TRACK_X0, L.OV_Y, L.TRACK_X1 - L.TRACK_X0, L.OV_H, C.dark, 1)
	for i = 1, K.N_OV do box('vce_ov' .. i, 0, L.OV_Y, 2, L.OV_H, C.white, 1) end
	box('vce_ovv', 0, L.OV_Y, 10, L.OV_H, C.white, 0.18)
	box('vce_ovp', 0, L.OV_Y - 2, 2, L.OV_H + 4, C.play, 1)

	-- teclado de números (por cima do painel)
	box('vce_padBg', L.PX, L.PY, L.PW, L.PH, C.panel, 1)
	label('vce_padTitle', '', L.PW - 20, L.PX + 10, L.PY + 10, L.TITLE, 'left')
	box('vce_padBox', L.PX + 8, L.PY + 44, L.PW - 16, 54, C.dark, 1)
	label('vce_padTxt', '', L.PW - 16, L.PX + 8, L.PY + 54, L.TITLE + 10, 'center')

	-- botões
	for _, bt in ipairs(BTN) do
		box(bt.tag, bt.x, bt.y, bt.w, bt.h, C.btn, 1)
		label(bt.ltag, bt.label, bt.w, bt.x, bt.y + floor((bt.h - L.BTN_TEXT) / 2) - 1, L.BTN_TEXT, 'center')
		isBtnTag[bt.tag] = true
		isBtnTag[bt.ltag] = true
	end

	-- ajuda (por cima de tudo)
	box('vce_helpBg', L.HELP[1], L.HELP[2], L.HELP[3], L.HELP[4], C.panel, 0.95)
	label('vce_help', mobileUI and K.HELP_MOBILE or K.HELP_PC, L.HELP[3] - 20, L.HELP[1] + 10, L.HELP[2] + 8, L.HELP_TEXT, 'left')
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
		for _, k in ipairs(keys[selKind]) do if abs(k.t - selT) < 0.5 then ed.sel = k break end end
	end
end
local function undo()
	if #ed.undo > 0 then
		ed.redo[#ed.redo + 1] = serialize()
		restoreSnapshot(table.remove(ed.undo))
		ed.dirty = true
		status('Desfeito.')
	else status('Nada para desfazer.') end
end
local function redo()
	if #ed.redo > 0 then
		ed.undo[#ed.undo + 1] = serialize()
		restoreSnapshot(table.remove(ed.redo))
		ed.dirty = true
		status('Refeito.')
	else status('Nada para refazer.') end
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

local function ensureListShows(k)
	if not k then return end
	local all = allKeysSorted()
	local idx = indexOf(all, k)
	if not idx then return end
	if idx < ed.listTop then ed.listTop = idx end
	if idx > ed.listTop + L.LIST_ROWS - 1 then ed.listTop = idx - L.LIST_ROWS + 1 end
end

local function selectKey(k)
	ed.sel = k
	ed.row = 1
	ed.rowTop = 1
	ed.typing = nil
	ensureListShows(k)
end

local function findAt(kind, t)
	for _, k in ipairs(keys[kind]) do
		if abs(k.t - t) < 1 then return k end
	end
	return nil
end

K.KIND_PT = { focus = 'Foco', zoom = 'Zoom', bop = 'Bop' }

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
	ed.ptab = 'props'
	status('Keyframe de ' .. K.KIND_PT[kind] .. ' criado.')
end

local function deleteSel()
	local k = ed.sel
	if not k then status('Nada selecionado.') return end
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
	keys.focus = {}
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

K.CHAR_SHORT_LABEL = { [-1] = 'Posição', [0] = 'BF', [1] = 'Dad', [2] = 'GF' }

-- cada linha: { nome, texto do valor, muda com -/+ (d, grande, fino), define pelo teclado de números, valor atual }
local function rowsFor(k)
	if not k then return {} end
	local m = mobileUI
	local rows = {}
	local function xyRows(lx, ly)
		rows[#rows + 1] = { lx, fmtNum(k.x), function(d, big, fine) k.x = round(k.x + d * (big and 50 or (fine and 1 or 5)), 0.01) end,
			function(v) k.x = round(v, 0.01) end, k.x }
		rows[#rows + 1] = { ly, fmtNum(k.y), function(d, big, fine) k.y = round(k.y + d * (big and 50 or (fine and 1 or 5)), 0.01) end,
			function(v) k.y = round(v, 0.01) end, k.y }
	end
	rows[#rows + 1] = { 'Tempo', string.format('Step %s', fmtNum(round(stepAt(k.t), 0.01))),
		function(d, big, fine) moveTime(k, d, big, fine) end,
		function(v) k.t = max(0, timeAtStep(max(0, v))) sortList(keys[k.kind]) end, round(stepAt(k.t), 0.01) }
	if k.kind == 'focus' then
		rows[#rows + 1] = { 'Alvo', K.CHAR_SHORT_LABEL[k.char], function(d) k.char = cycle(CHARS, k.char, d) end }
		xyRows('X', 'Y')
		rows[#rows + 1] = { 'Ease', EASE_LABEL[k.ease] or k.ease, function(d) k.ease = cycle(EASES_FOCUS, k.ease, d) end }
	elseif k.kind == 'zoom' then
		rows[#rows + 1] = { 'Zoom', fmtNum(k.zoom), function(d, big, fine) k.zoom = max(0.05, round(k.zoom + d * (big and 0.25 or (fine and 0.01 or 0.05)), 0.001)) end,
			function(v) k.zoom = max(0.05, round(v, 0.001)) end, k.zoom }
		rows[#rows + 1] = { 'Modo', k.mode == 'direct' and 'Direct' or 'Stage',
			function() k.mode = (k.mode == 'direct') and 'stage' or 'direct' end }
		rows[#rows + 1] = { m and 'Mover câm.' or 'Mover câmera', k.move and 'Sim' or 'Não', function()
			if not k.move and k.x == 0 and k.y == 0 then
				-- começa onde a câmera já está nesse momento (não voa para 0,0)
				k.x, k.y = evalFocus(k.t)
				k.x, k.y = round(k.x, 0.01), round(k.y, 0.01)
			end
			k.move = not k.move
		end }
		if k.move then xyRows('Câmera X', 'Câmera Y') end
		rows[#rows + 1] = { 'Ease', EASE_LABEL[k.ease] or k.ease, function(d) k.ease = cycle(EASES_ZOOM, k.ease, d) end }
	else
		rows[#rows + 1] = { 'Rate', k.rate == 0 and '0 (off)' or fmtNum(k.rate),
			function(d, big) k.rate = clamp(k.rate + d * (big and 4 or 1), 0, 64) end,
			function(v) k.rate = clamp(floor(v + 0.5), 0, 64) end, k.rate }
		rows[#rows + 1] = { m and 'Força' or 'Intensidade', fmtNum(k.intensity),
			function(d, big, fine) k.intensity = max(0, round(k.intensity + d * (big and 0.5 or (fine and 0.05 or 0.1)), 0.001)) end,
			function(v) k.intensity = max(0, round(v, 0.001)) end, k.intensity }
	end
	if k.kind ~= 'bop' then
		if easeless(k) or k.ease == 'linear' then
			rows[#rows + 1] = { 'Direção', '—', nil }
		else
			rows[#rows + 1] = { 'Direção', k.dir, function(d) k.dir = cycle(DIRS, k.dir, d) end }
		end
		if easeless(k) then
			rows[#rows + 1] = { 'Duração', '—', nil }
		else
			rows[#rows + 1] = { 'Duração', fmtNum(k.dur) .. ' steps',
				function(d, big, fine) k.dur = max(0, round(k.dur + d * (big and 4 or (fine and 0.25 or 1)), 0.01)) end,
				function(v) k.dur = max(0, round(v, 0.01)) end, k.dur }
		end
	end
	return rows
end

local function changeRow(d, quiet)
	local k = ed.sel
	if not k then return end
	local rows = rowsFor(k)
	local r = rows[ed.row]
	if not r or not r[3] then return end
	if not quiet then pushUndo() end
	local big = keyboardPressed('SHIFT') or ed.stepMode == 2
	local fine = keyboardPressed('CONTROL') or ed.stepMode == 3
	r[3](d, big, fine)
end

-- ===== linhas com rolagem, teclado de números e "usar câmera atual" =====
local UI = {}
function UI.clampRowTop(n) ed.rowTop = clamp(ed.rowTop, 1, max(1, n - L.ROWS + 1)) end
function UI.showRow()
	if ed.row < ed.rowTop then ed.rowTop = ed.row end
	if ed.row > ed.rowTop + L.ROWS - 1 then ed.rowTop = ed.row - L.ROWS + 1 end
end
function UI.openPad(idx)
	local r = rowsFor(ed.sel)[idx]
	if not r then return end
	ed.row = idx
	if not r[4] then
		if r[3] then pushUndo() r[3](1) end   -- valores que não são número: tocar troca para o próximo
		return
	end
	ed.typing = { row = idx, text = '', label = r[1], old = r[2] }
end
function UI.padKey(c)
	local tp = ed.typing
	if not tp then return end
	if c == 'back' then tp.text = tp.text:sub(1, -2)
	elseif c == 'minus' then
		if tp.text:sub(1, 1) == '-' then tp.text = tp.text:sub(2) else tp.text = '-' .. tp.text end
	elseif c == 'dot' then
		if not tp.text:find('.', 1, true) then tp.text = tp.text .. (tp.text:gsub('-', '') == '' and '0.' or '.') end
	elseif #tp.text < 10 then tp.text = tp.text .. c end
end
function UI.padConfirm()
	local tp = ed.typing
	if not tp then return end
	local v = tonumber(tp.text)
	if not v then status('Digite um número (ou Cancelar).') return end
	local r = rowsFor(ed.sel)[tp.row]
	ed.typing = nil
	if r and r[4] then
		pushUndo()
		r[4](v)
		status(tp.label .. ' = ' .. fmtNum(v))
	end
end
function UI.padCancel() ed.typing = nil end
function UI.captureCam()
	local k = ed.sel
	if not k or k.kind == 'bop' then status('Selecione um Foco ou um Zoom para usar a posição da câmera.') return end
	local cam = ed.lastCam
	if not cam then return end
	pushUndo()
	if k.kind == 'zoom' then
		k.move = true
		k.x, k.y = round(cam.x, 0.01), round(cam.y, 0.01)
	else
		local b = bases[k.char] or bases[-1]
		k.x, k.y = round(cam.x - b[1], 0.01), round(cam.y - b[2], 0.01)
	end
	-- a vista livre vira a posição do keyframe: tira o deslocamento para não contar duas vezes
	ed.freeX, ed.freeY = 0, 0
	ed.free = ed.viewZoom ~= 1
	local endT = k.t + (easeless(k) and 0 or k.dur * stepLenAt(k.t))
	if ed.ph < endT then ed.ph = endT end
	status('Posição da câmera salva no keyframe: X ' .. fmtNum(k.x) .. ', Y ' .. fmtNum(k.y), 4)
end

-- ===== câmera da prévia =====
local function previewCamera()
	refreshBases()
	local cx, cy, z
	local p0 = posStart()
	if p0 and ed.ph >= p0 then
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

-- ===== áudio da prévia (só câmera) =====
local function musicTime() return num(getPropertyFromClass('flixel.FlxG', 'sound.music.time'), 0) end
local function audioPlayFrom(t)
	runHaxeCode('var t:Float = ' .. string.format('%.3f', t) .. '; for (s in [FlxG.sound.music, game.vocals, game.opponentVocals]) if (s != null && s.length > 0) { s.volume = 1; s.play(true, t); }')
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

local function startPreview()
	if ed.ph >= songLen() - 500 then ed.ph = 0 end
	ed.playing = true
	ed.audio = getProperty('startingSong') ~= true and not test.ended
	if ed.audio then audioPlayFrom(ed.ph) end
end

local function hideOtherCams(v)
	if haxeInput then runHaxeFunction('vceHideCams', { v }) end
end

-- ===== sessão (edições sobrevivem ao reinício da música no teste) =====
local function writeSession(restarting)
	writeSessionRaw({
		key = sessionKey(), data = serialize(), dirty = ed.dirty, restart = restarting and true or false,
		snap = ed.snap, stepMode = ed.stepMode, dragMode = ed.dragMode, msPerPx = ed.msPerPx,
		tab = ed.tab, ptab = ed.ptab, loadedFrom = loadedFrom or '',
		selKind = ed.sel and ed.sel.kind or '', selT = ed.sel and ed.sel.t or -1,
	})
end

restoreSession = function()
	local s = readSessionRaw()
	if not s or (s.restart ~= true and s.dirty ~= true) then return end
	local data = json.decode(s.data)
	if type(data) == 'table' then applyData(data) end
	ed.dirty = s.dirty == true
	ed.recovered = ed.dirty
	ed.snap = num(s.snap, ed.snap)
	ed.stepMode = num(s.stepMode, ed.stepMode)
	ed.dragMode = num(s.dragMode, ed.dragMode)
	ed.msPerPx = num(s.msPerPx, ed.msPerPx)
	if K.TAB_LABEL[s.tab] then ed.tab = s.tab end
	if s.ptab == 'list' or s.ptab == 'props' then ed.ptab = s.ptab end
	ed.help = false
	if type(s.loadedFrom) == 'string' and s.loadedFrom ~= '' then loadedFrom = s.loadedFrom end
	if type(s.selKind) == 'string' and keys[s.selKind] then
		for _, k in ipairs(keys[s.selKind]) do if abs(k.t - num(s.selT, -9)) < 0.5 then ed.sel = k break end end
	end
	if s.restart == true then
		-- a música reiniciou por causa do "Tocar": entra no modo teste
		s.restart = false
		writeSessionRaw(s)
		test.resetStart = true
		test.pendingLive = true
	end
end

-- ===== abrir / fechar =====
openEditor = function()
	makeUI()
	editorOpen = true
	showOpenButton(false)
	ed.orig = {
		followX = num(getProperty('camFollow.x'), 0), followY = num(getProperty('camFollow.y'), 0),
		scrollX = num(getProperty('camGame.scroll.x'), 0), scrollY = num(getProperty('camGame.scroll.y'), 0),
		zoom = num(getProperty('camGame.zoom'), 1), defZoom = num(getProperty('defaultCamZoom'), 1),
		hudVisible = getProperty('camHUD.visible') ~= false,
		mouse = getPropertyFromClass('flixel.FlxG', 'mouse.visible') == true,
		music = musicTime(), starting = getProperty('startingSong') == true,
	}
	ed.ph = clamp(num(getSongPosition(), 0), 0, songLen())
	if test.ended then ed.ph = max(0, songLen() - 2000) end
	ed.playing, ed.audio, ed.g = false, false, nil
	ed.free, ed.freeX, ed.freeY, ed.viewZoom = false, 0, 0, 1
	ed.hidden = false
	ed.warnedExit = false
	ed.waitRelease = true   -- a tecla/toque que abriu o editor não pode agir nele
	ed.undo, ed.redo = {}, {}
	if ed.sel then ensureListShows(ed.sel) end
	setUIVisible(true)
	setProperty('camHUD.visible', false)
	if not mobileUI then setPropertyFromClass('flixel.FlxG', 'mouse.visible', true) end
	hideOtherCams(true)
	openCustomSubstate(SUB, true)
	if test.ended then
		status('Fim da música. Tocar testa de novo; Fechar sai da música.', 6)
	elseif ed.recovered then
		status('Edições não salvas recuperadas. Salve na aba Arquivo.', 6)
		ed.recovered = false
	else
		status('Arquivo da câmera: mods/' .. savePath(), 5)
	end
end

-- restaura o jogo como estava (mode: nil = fechar normal, 'test' = vai tocar a gameplay)
local function closeEditor(force, mode)
	if not mode and ed.dirty and not force and not ed.warnedExit then
		ed.warnedExit = true
		status(mobileUI and 'Mudanças não salvas! "Salvar" grava; "Fechar" de novo sai assim mesmo.'
			or 'Há mudanças não salvas! Ctrl+S salva. ESC de novo sai mesmo assim (elas valem até sair da música).', 6)
		return
	end
	stopPlaying()
	if not mode and not ed.orig.starting and not test.ended then audioPause(ed.orig.music) end
	setUIVisible(false)
	hideOtherCams(false)
	setProperty('camHUD.visible', ed.orig.hudVisible)
	setPropertyFromClass('flixel.FlxG', 'mouse.visible', ed.orig.mouse)
	if not mode then
		setProperty('camFollow.x', ed.orig.followX)
		setProperty('camFollow.y', ed.orig.followY)
		setProperty('camGame.scroll.x', ed.orig.scrollX)
		setProperty('camGame.scroll.y', ed.orig.scrollY)
		setProperty('camGame.zoom', ed.orig.zoom)
		setProperty('defaultCamZoom', ed.orig.defZoom)
		if ed.dirty then writeSession(false) else clearSession() end
	end
	editorOpen = false
	showOpenButton(true)
	closeCustomSubstate()
	if not mode and test.ended then
		-- a música já tinha acabado no teste: agora sai dela de verdade
		test.ended = false
		runHaxeCode('game.endSong();')
	end
end

-- ===== TOCAR: a fase roda DENTRO do editor (sem HUD, só personagens e eventos) =====
local function liveCommon()
	test.live = true
	test.wait = true          -- o toque/tecla que mandou tocar não pode parar na hora
	test.botWas = getProperty('cpuControlled')
	setProperty('cpuControlled', true)   -- botplay: o BF canta sozinho
	setProperty('camHUD.visible', false)
	setUIVisible(true)
	ed.help = false
	ed.g = nil
	ed.typing = nil
	hideOtherCams(true)
	showOpenButton(false)
	if not mobileUI then setPropertyFromClass('flixel.FlxG', 'mouse.visible', true) end
	status(mobileUI and 'TOCANDO - toque em qualquer lugar para parar' or 'TOCANDO - Espaço, Esc ou clique para parar', 1e9)
end

liveBeginAfterRestart = function()
	makeUI()
	ed.orig = {
		followX = num(getProperty('camFollow.x'), 0), followY = num(getProperty('camFollow.y'), 0),
		scrollX = num(getProperty('camGame.scroll.x'), 0), scrollY = num(getProperty('camGame.scroll.y'), 0),
		zoom = num(getProperty('camGame.zoom'), 1), defZoom = num(getProperty('defaultCamZoom'), 1),
		hudVisible = getProperty('camHUD.visible') ~= false,
		mouse = getPropertyFromClass('flixel.FlxG', 'mouse.visible') == true,
		music = 0, starting = true,
	}
	ed.undo, ed.redo = {}, {}
	liveCommon()
end

-- para o teste: pausa a fase onde está e volta a editar
liveStop = function()
	if not test.live then return end
	test.live = false
	if test.botWas ~= nil then setProperty('cpuControlled', test.botWas == true) end
	test.botWas = nil
	ed.ph = clamp(num(getSongPosition(), 0), 0, songLen())
	ed.orig.music = musicTime()
	ed.orig.starting = getProperty('startingSong') == true
	ed.orig.followX, ed.orig.followY = num(getProperty('camFollow.x'), 0), num(getProperty('camFollow.y'), 0)
	ed.orig.scrollX, ed.orig.scrollY = num(getProperty('camGame.scroll.x'), 0), num(getProperty('camGame.scroll.y'), 0)
	ed.orig.zoom, ed.orig.defZoom = num(getProperty('camGame.zoom'), 1), num(getProperty('defaultCamZoom'), 1)
	ed.playing, ed.audio, ed.g = false, false, nil
	ed.free, ed.freeX, ed.freeY, ed.viewZoom = false, 0, 0, 1
	ed.waitRelease = true
	editorOpen = true
	openCustomSubstate(SUB, true)
	if test.ended then
		ed.ph = max(0, songLen() - 2000)
		status('Fim da música. Tocar testa de novo; Fechar sai da música.', 6)
	else
		status('Parado em ' .. fmtTime(ed.ph) .. '.', 3)
	end
end

local function startPlaytest(fromT)
	local t = clamp(fromT or ed.ph, 0, songLen() - 1000)
	stopPlaying()
	local cur = num(getSongPosition(), 0)
	local canSeek = not ed.orig.starting and not test.ended and t >= cur - 30 and t > 0
	if canSeek then
		-- para frente: a fase continua daqui (as notas que ficaram para trás saem)
		if ed.dirty then writeSession(false) end
		editorOpen = false
		closeCustomSubstate()
		runHaxeCode('var t:Float = ' .. string.format('%.3f', t) .. '; game.setSongTime(t); game.clearNotesBefore(t);'
			.. ' for (s in [FlxG.sound.music, game.vocals, game.opponentVocals]) if (s != null) s.volume = 1;')
		liveCommon()
	else
		-- para trás (ou do início): reinicia a música começando no cursor
		writeSession(true)
		setPropertyFromClass('states.PlayState', 'startOnTime', t)
		setPropertyFromClass('flixel.FlxG', 'mouse.visible', ed.orig.mouse)
		editorOpen = false
		restartSong(true)
	end
end

-- ===== SALVAR CHART: o chart inteiro + a câmera como eventos =====
local saveChart, cameraEvents, chartTarget
do
local CAM_EVENTS = { ['Focus Camera'] = true, ['Zoom Camera'] = true, ['Set Camera Bop'] = true,
	FocusCamera = true, ZoomCamera = true, SetCameraBop = true }
local CHAR_EVENT = { [-1] = 'pos', [0] = 'bf', [1] = 'dad', [2] = 'gf' }

local function eventEase(k)
	if k.ease == 'CLASSIC' or k.ease == 'INSTANT' then return k.ease end
	if k.ease == 'linear' then return 'linear, ' .. fmtNum(k.dur) end
	return k.ease .. k.dir .. ', ' .. fmtNum(k.dur)
end

function cameraEvents()
	local out = {}
	for _, k in ipairs(keys.focus) do
		local v1 = CHAR_EVENT[k.char]
		if k.x ~= 0 or k.y ~= 0 or k.char == -1 then v1 = v1 .. ', ' .. fmtNum(k.x) .. ', ' .. fmtNum(k.y) end
		out[#out + 1] = { t = k.t, ev = { 'Focus Camera', v1, eventEase(k) } }
	end
	for _, k in ipairs(keys.zoom) do
		local v1 = fmtNum(k.zoom) .. ', ' .. k.mode
		if k.move then v1 = v1 .. ', ' .. fmtNum(k.x) .. ', ' .. fmtNum(k.y) end
		out[#out + 1] = { t = k.t, ev = { 'Zoom Camera', v1, eventEase(k) } }
	end
	for _, k in ipairs(keys.bop) do
		out[#out + 1] = { t = k.t, ev = { 'Set Camera Bop', fmtNum(k.rate), fmtNum(k.intensity) } }
	end
	return out
end

-- chart atual (como o jogo carregou) em texto JSON
local function currentChartText()
	if runHaxeCode then
		local s = runHaxeCode([[
			var P = Type.resolveClass('haxe.format.JsonPrinter');
			return P.print(PlayState.SONG, null, '');
		]])
		if type(s) == 'string' and #s > 2 then return s, 'memória' end
	end
	local path = type(chartPath) == 'string' and chartPath or nil
	if path and io and io.open then
		local f = io.open(path, 'rb')
		if f then local s = f:read('*a') f:close() return s, 'arquivo' end
	end
	return nil
end

function chartTarget()
	local src = type(chartPath) == 'string' and chartPath ~= '' and chartPath:gsub('\\', '/') or nil
	local base
	if src then base = src:match('([^/]+)$') end
	if not base then
		local d = tostring(difficultyName or 'normal'):lower()
		base = songKey() .. ((d == 'normal' or d == '') and '' or ('-' .. d)) .. '.json'
	end
	local at = src and src:find('mods/', 1, true)
	if at then return src:sub(at), base end
	-- chart do jogo base (ou desconhecido): salva dentro deste mod, sem mexer nos arquivos do jogo
	return 'mods/' .. ourMod .. '/data/' .. songKey() .. '/' .. base, base
end

local function ensureDir(path)
	local dir = path:match('^(.*)/[^/]+$')
	if dir and runHaxeCode then
		runHaxeCode('var F = Type.resolveClass("sys.FileSystem"); if (!F.exists("' .. dir .. '")) F.createDirectory("' .. dir .. '"); return true;')
	end
end

function saveChart()
	local text = currentChartText()
	local data = text and json.decode(text)
	if type(data) ~= 'table' then status('ERRO: não consegui ler o chart desta música.', 6) return false end
	local root = (type(data.song) == 'table') and data.song or data
	if type(root.notes) ~= 'table' then status('ERRO: chart sem "notes".', 6) return false end
	local original = json.pretty(data)

	-- tira os eventos de câmera antigos e põe os atuais
	local events = {}
	for _, e in ipairs(type(root.events) == 'table' and root.events or {}) do
		if type(e) == 'table' and type(e[2]) == 'table' then
			local keep = {}
			for _, sub in ipairs(e[2]) do
				if not (type(sub) == 'table' and CAM_EVENTS[sub[1]]) then keep[#keep + 1] = sub end
			end
			if #keep > 0 then events[#events + 1] = { num(e[1], 0), keep } end
		end
	end
	for _, ce in ipairs(cameraEvents()) do
		local placed = false
		for _, e in ipairs(events) do
			if abs(e[1] - ce.t) < 0.01 then table.insert(e[2], ce.ev) placed = true break end
		end
		if not placed then events[#events + 1] = { ce.t, { ce.ev } } end
	end
	table.sort(events, function(a, b) return a[1] < b[1] end)
	root.events = events

	local dest = chartTarget()
	ensureDir(dest)
	-- cópia de segurança do chart original (só na primeira vez)
	local backup = dest .. '.bak'
	if checkFileExists(dest, true) == true and checkFileExists(backup, true) ~= true then
		saveFile(backup, original, true)
	end
	local ok = saveFile(dest, json.pretty(data) .. '\n', true)
	if ok == false then status('ERRO ao salvar ' .. dest, 6) return false end
	-- a câmera também vai para o arquivo dela (vale para todas as dificuldades)
	local ok2 = saveData()
	ed.dirty = false
	status('Chart salvo em ' .. dest .. ' (' .. #cameraEvents() .. ' eventos de câmera)' .. (ok2 and '' or ' - mas o JSON da câmera falhou'), 7)
	return true
end
end

-- ===== geometria =====
local function inRect(mx, my, x, y, w, h) return mx >= x and mx < x + w and my >= y and my < y + h end
local function timeAtX(x) return ed.ph + (x - PLAYHEAD_X) * ed.msPerPx end
local function xAtTime(t) return PLAYHEAD_X + (t - ed.ph) / ed.msPerPx end
local function ovX(t) return L.TRACK_X0 + (L.TRACK_X1 - L.TRACK_X0) * clamp(t / songLen(), 0, 1) end
local function ovT(x) return clamp((x - L.TRACK_X0) / (L.TRACK_X1 - L.TRACK_X0), 0, 1) * songLen() end
local function laneAtY(y)
	for _, ln in ipairs({ 'focus', 'zoom', 'bop' }) do
		if y >= L.LANE_Y[ln] and y < L.LANE_Y[ln] + L.LANE_H then return ln end
	end
	return nil
end
local function durEndX(k)
	if k.kind == 'bop' or easeless(k) then return nil end
	return xAtTime(k.t + k.dur * stepLenAt(k.t))
end
local function buttonVisible(bt)
	if bt.group == 'show' then return ed.hidden end
	if ed.hidden then return false end
	if bt.tab then return bt.tab == ed.tab end
	if bt.group == 'pad' then return ed.typing ~= nil end
	if ed.typing and (bt.group == 'row' or bt.group == 'cap' or bt.group == 'ptab' or bt.group == 'list') then return false end
	if bt.group == 'cap' then return ed.ptab == 'props' and ed.sel ~= nil and ed.sel.kind ~= 'bop' end
	if bt.group == 'list' then return ed.ptab == 'list' end
	if bt.group == 'row' then
		if ed.ptab ~= 'props' then return false end
		local i = tonumber(bt.id:match('(%d+)$'))
		local r = rowsFor(ed.sel)[ed.rowTop + i - 1]
		return r ~= nil and r[3] ~= nil
	end
	return true
end
local function buttonAt(x, y)
	for _, bt in ipairs(BTN) do
		if buttonVisible(bt) and inRect(x, y, bt.x, bt.y, bt.w, bt.h) then return bt end
	end
	return nil
end
local function overUI(x, y)
	if ed.hidden then return buttonAt(x, y) ~= nil end
	if y < L.TOP_H or y >= L.TOOL_Y - 4 then return true end
	if inRect(x, y, L.PX, L.PY, L.PW, L.PH) then return true end
	if ed.help and inRect(x, y, L.HELP[1], L.HELP[2], L.HELP[3], L.HELP[4]) then return true end
	return buttonAt(x, y) ~= nil
end

local function stepPlayhead(d)
	stopPlaying()
	local stepSize = (keyboardPressed('SHIFT') or ed.stepMode == 2) and 4 or 1
	ed.ph = clamp(timeAtStep(round(stepAt(ed.ph), stepSize) + d * stepSize), 0, songLen())
end

local function jumpKey(fwd)
	local all = allKeysSorted()
	local pick = nil
	if fwd then
		for _, k in ipairs(all) do if k.t > ed.ph + 0.5 then pick = k break end end
	else
		for i = #all, 1, -1 do if all[i].t < ed.ph - 0.5 then pick = all[i] break end end
	end
	if pick then stopPlaying() ed.ph = pick.t selectKey(pick) else status('Nenhum keyframe nessa direção.') end
end

local function resetXY()
	if not (ed.sel and ed.sel.kind == 'focus') then status('Selecione um Foco.') return end
	pushUndo()
	ed.sel.x, ed.sel.y = 0, 0
end

local function discard()
	if ed.clock - ed.discardArmed > 2.5 then
		ed.discardArmed = ed.clock
		status('Descartar volta para o que está salvo no arquivo. De novo para confirmar.')
		return
	end
	ed.discardArmed = -10
	pushUndo()
	for _, n in ipairs({ 'focus', 'zoom', 'bop' }) do keys[n] = {} end
	loadedFrom = nil
	loadFile()
	if not chartEventsIgnored then readChartEvents() end
	ed.sel = nil
	ed.dirty = false
	clearSession()
	status('Edições descartadas (Ctrl+Z / Desfaz ainda traz de volta).')
end

local function buttonAction(id, isRepeat)
	local padKey = id:match('^pad_(.+)$')
	if padKey then
		if padKey == 'ok' then UI.padConfirm() elseif padKey == 'cancel' then UI.padCancel() else UI.padKey(padKey) end
		return
	end
	if id == 'useCam' then UI.captureCam() return end
	local tabName = id:match('^tab_(.+)$')
	if tabName then ed.tab = tabName return end
	if id == 'ptab_props' then ed.ptab = 'props' return end
	if id == 'ptab_list' then ed.ptab = 'list' ensureListShows(ed.sel) return end
	if id == 'addFocus' then addKey('focus')
	elseif id == 'addZoom' then addKey('zoom')
	elseif id == 'addBop' then addKey('bop')
	elseif id == 'delete' then deleteSel()
	elseif id == 'copy' then copySel()
	elseif id == 'paste' then paste()
	elseif id == 'undo' then undo()
	elseif id == 'redo' then redo()
	elseif id == 'close' then closeEditor(false)
	elseif id == 'stepBack' then stepPlayhead(-1)
	elseif id == 'stepFwd' then stepPlayhead(1)
	elseif id == 'prevKey' then jumpKey(false)
	elseif id == 'nextKey' then jumpKey(true)
	elseif id == 'save' then
		local ok, p = saveData()
		if ok then ed.dirty = false clearSession() status('Câmera salva em mods/' .. p) else status('ERRO ao salvar em mods/' .. p) end
	elseif id == 'saveChart' then if saveChart() then clearSession() end
	elseif id == 'discard' then discard()
	elseif id == 'where' then
		status('Câmera: mods/' .. savePath() .. '   |   Chart: ' .. (chartTarget()), 8)
	elseif id == 'import' then
		if ed.clock - ed.importArmed < 2.5 then importSections() ed.importArmed = -10
		else ed.importArmed = ed.clock status('Isso troca TODOS os focos pelos das seções do chart. De novo para confirmar.') end
	elseif id == 'playtest' then startPlaytest()
	elseif id == 'fromStart' then startPlaytest(0)
	elseif id == 'preview' then if ed.playing then stopPlaying() else startPreview() end
	elseif id == 'snap' then ed.snap = (ed.snap % #K.SNAP_NAMES) + 1 status('Snap: ' .. K.SNAP_NAMES[ed.snap])
	elseif id == 'stepMode' then ed.stepMode = (ed.stepMode % #K.STEP_NAMES) + 1 status('Passo: ' .. K.STEP_NAMES[ed.stepMode])
	elseif id == 'dragMode' then
		ed.dragMode = (ed.dragMode == 1) and 2 or 1
		status(ed.dragMode == 1 and 'Arrastar no palco move o ponto do Foco.' or 'Arrastar no palco move a vista.')
	elseif id == 'resetView' then ed.free, ed.freeX, ed.freeY, ed.viewZoom = false, 0, 0, 1 status('Vista centralizada.')
	elseif id == 'resetXY' then resetXY()
	elseif id == 'help' then ed.help = not ed.help
	elseif id == 'hideUI' then ed.hidden = true ed.help = false
	elseif id == 'showUI' then ed.hidden = false
	elseif id == 'tlIn' then ed.msPerPx = clamp(ed.msPerPx * 0.8, 0.25, 40)
	elseif id == 'tlOut' then ed.msPerPx = clamp(ed.msPerPx * 1.25, 0.25, 40)
	elseif id == 'listUp' then ed.listTop = max(1, ed.listTop - 1)
	elseif id == 'listDown' then ed.listTop = max(1, min(ed.listTop + 1, #allKeysSorted() - L.LIST_ROWS + 1))
	else
		local m, i = id:match('^r([mp])(%d+)$')
		if m then
			ed.row = ed.rowTop + tonumber(i) - 1
			changeRow(m == 'p' and 1 or -1, isRepeat)
		end
	end
end

-- ===== gestos (mouse e toque usam o mesmo caminho) =====
local handlePointer
do
local function dist(ax, ay, bx, by) return sqrt((ax - bx) * (ax - bx) + (ay - by) * (ay - by)) end

local function revertGesture(g)
	if g.kind == 'key' and g.moved then g.k.t = g.t0 sortList(keys[g.k.kind]) end
	if g.kind == 'stage' and g.moved then g.k.x, g.k.y = g.kx, g.ky end
	if g.kind == 'dur' and g.moved then g.k.dur = g.dur0 end
end

local function startGesture(cam)
	local x, y = inp.x, inp.y
	local bt = buttonAt(x, y)
	if bt then
		ed.g = { kind = 'button', bt = bt, t = 0.4 }
		buttonAction(bt.id)
		return
	end
	if ed.hidden then
		ed.g = { kind = 'view', sx = x, sy = y, fx = ed.freeX, fy = ed.freeY, cam = cam }
		return
	end
	-- ajuda: clicar/tocar nela fecha
	if ed.help and inRect(x, y, L.HELP[1], L.HELP[2], L.HELP[3], L.HELP[4]) then
		ed.help = false
		ed.g = { kind = 'none' }
		return
	end
	-- painel
	if inRect(x, y, L.PX, L.PY, L.PW, L.PH) then
		if ed.typing then
			ed.g = { kind = 'none' }
		elseif ed.ptab == 'props' and inRect(x, y, L.PX, L.ROW_Y0, L.PW, L.ROW_H * L.ROWS) then
			ed.g = { kind = 'rows', sx = x, sy = y, top0 = ed.rowTop }
		elseif ed.ptab == 'list' and inRect(x, y, L.PX, L.LIST_Y0, L.PW, L.LIST_H * L.LIST_ROWS) then
			ed.g = { kind = 'list', sx = x, sy = y, top0 = ed.listTop }
		else
			ed.g = { kind = 'none' }
		end
		return
	end
	-- visão geral (música inteira)
	if y >= L.OV_Y - 2 and y < L.OV_Y + L.OV_H + 4 and x >= L.TRACK_X0 then
		stopPlaying()
		ed.g = { kind = 'ov' }
		ed.ph = ovT(x)
		return
	end
	-- linha do tempo
	if y >= L.TL_Y and x >= L.TRACK_X0 then
		local lane = laneAtY(y)
		if lane then
			if ed.sel and ed.sel.kind == lane then
				local ex = durEndX(ed.sel)
				if ex and abs(x - ex) <= L.DUR_GRAB then
					ed.g = { kind = 'dur', k = ed.sel, sx = x, sy = y, dur0 = ed.sel.dur }
					return
				end
			end
			local best, bestD = nil, L.GRAB
			for _, k in ipairs(keys[lane]) do
				local d = abs(xAtTime(k.t) - x)
				if d < bestD then best, bestD = k, d end
			end
			if best then
				selectKey(best)
				stopPlaying()
				ed.g = { kind = 'key', k = best, sx = x, sy = y, dt = timeAtX(x) - best.t, t0 = best.t }
				return
			end
		end
		ed.g = { kind = 'timeline', lane = lane, sx = x, sy = y, ph = ed.ph }
		return
	end
	if overUI(x, y) then ed.g = { kind = 'none' } return end
	-- palco
	local wantPoint = ed.dragMode == 1 and ed.sel and (ed.sel.kind == 'focus' or (ed.sel.kind == 'zoom' and ed.sel.move))
	if wantPoint then
		ed.g = { kind = 'stage', k = ed.sel, sx = x, sy = y, kx = ed.sel.x, ky = ed.sel.y,
			cam = { x = cam.x, y = cam.y, z = cam.z, realX = cam.realX, realY = cam.realY } }
	else
		ed.g = { kind = 'view', sx = x, sy = y, fx = ed.freeX, fy = ed.freeY, cam = cam }
	end
end

local function updateGesture(elapsed, cam)
	local g = ed.g
	if not g then return end
	local x, y = inp.x, inp.y

	-- dois dedos: pinça
	if inp.n >= 2 and g.kind ~= 'pinchTL' and g.kind ~= 'pinchView' and g.kind ~= 'none' and g.kind ~= 'button' and g.kind ~= 'list' and g.kind ~= 'rows' then
		revertGesture(g)
		local mx, my = (x + inp.x2) / 2, (y + inp.y2) / 2
		local d0 = max(10, dist(x, y, inp.x2, inp.y2))
		if g.sy and g.sy >= L.TL_Y then
			ed.g = { kind = 'pinchTL', d0 = d0, base = ed.msPerPx, mx = mx, ph = ed.ph }
		else
			ed.g = { kind = 'pinchView', d0 = d0, base = ed.viewZoom, mx = mx, my = my, fx = ed.freeX, fy = ed.freeY, z = cam.z }
		end
		return
	end
	if (g.kind == 'pinchTL' or g.kind == 'pinchView') then
		if inp.n < 2 then ed.g = { kind = 'none' } return end
		local mx, my = (x + inp.x2) / 2, (y + inp.y2) / 2
		local ratio = max(10, dist(x, y, inp.x2, inp.y2)) / g.d0
		if g.kind == 'pinchTL' then
			ed.msPerPx = clamp(g.base / ratio, 0.25, 40)
			ed.ph = clamp(g.ph - (mx - g.mx) * ed.msPerPx, 0, songLen())
		else
			ed.free = true
			ed.viewZoom = clamp(g.base * ratio, 0.1, 5)
			ed.freeX = g.fx - (mx - g.mx) / g.z
			ed.freeY = g.fy - (my - g.my) / g.z
		end
		return
	end

	if g.sx and not g.moved and dist(x, y, g.sx, g.sy) > L.TAP_MOVE then
		g.moved = true
		if g.kind == 'key' or g.kind == 'stage' or g.kind == 'dur' then pushUndo() end
	end

	if g.kind == 'button' then
		if g.bt.rep and inRect(x, y, g.bt.x, g.bt.y, g.bt.w, g.bt.h) then
			g.t = g.t - elapsed
			if g.t <= 0 then
				g.t = 0.07
				if not g.repeated and g.bt.id:match('^r[mp]%d+$') then pushUndo() end -- um "desfazer" para a repetição toda
				g.repeated = true
				buttonAction(g.bt.id, true)
			end
		end
	elseif g.kind == 'ov' then
		ed.ph = ovT(x)
	elseif g.kind == 'rows' then
		if g.moved then
			ed.rowTop = g.top0 - floor((y - g.sy) / L.ROW_H + 0.5)
			UI.clampRowTop(#rowsFor(ed.sel))
		end
	elseif g.kind == 'list' then
		if g.moved then
			local total = #allKeysSorted()
			ed.listTop = clamp(g.top0 - floor((y - g.sy) / L.LIST_H + 0.5), 1, max(1, total - L.LIST_ROWS + 1))
		end
	elseif g.kind == 'timeline' then
		if g.moved then
			stopPlaying()
			ed.ph = clamp(g.ph - (x - g.sx) * ed.msPerPx, 0, songLen())
		end
	elseif g.kind == 'key' then
		if g.moved then
			g.k.t = max(0, snapTime(timeAtX(x) - g.dt))
			sortList(keys[g.k.kind])
		end
	elseif g.kind == 'dur' then
		if g.moved then
			local endT = snapTime(timeAtX(x))
			g.k.dur = max(0, round(stepAt(endT) - stepAt(g.k.t), 0.01))
		end
	elseif g.kind == 'stage' then
		if g.moved then
			-- move o ponto junto com o dedo/mouse (relativo, como arrastar uma mira)
			local grid = keyboardPressed('CONTROL') and 1 or (ed.stepMode == 3 and 1 or 5)
			g.k.x = round(g.kx + (x - g.sx) / g.cam.z, grid)
			g.k.y = round(g.ky + (y - g.sy) / g.cam.z, grid)
		end
	elseif g.kind == 'view' then
		if g.moved then
			ed.free = true
			ed.freeX = g.fx - (x - g.sx) / g.cam.z
			ed.freeY = g.fy - (y - g.sy) / g.cam.z
		end
	end
end

local function endGesture()
	local g = ed.g
	ed.g = nil
	if not g then return end
	if g.kind == 'key' then sortList(keys[g.k.kind]) end
	if g.kind == 'ov' then ed.ph = clamp(snapTime(ed.ph), 0, songLen()) end
	if g.kind == 'rows' and not g.moved then
		local idx = ed.rowTop + floor((g.sy - L.ROW_Y0) / L.ROW_H)
		if rowsFor(ed.sel)[idx] then
			ed.row = idx
			-- tocar no valor: digita o número (ou troca a opção)
			if g.sx >= L.PX + L.ROW_VAL_X and g.sx < L.PX + L.ROW_VAL_X + L.ROW_VAL_W then UI.openPad(idx) end
		end
	end
	if g.kind == 'list' and not g.moved then
		local idx = ed.listTop + floor((g.sy - L.LIST_Y0) / L.LIST_H)
		local k = allKeysSorted()[idx]
		if k then
			local isDouble = (ed.clock - ed.lastTap.t) < 0.35 and dist(g.sx, g.sy, ed.lastTap.x, ed.lastTap.y) < 30
			stopPlaying()
			ed.sel = k
			ed.row = 1
			ed.ph = k.t
			if isDouble then ed.ptab = 'props' end
			ed.lastTap = { t = ed.clock, x = g.sx, y = g.sy }
		end
	end
	if g.kind == 'timeline' then
		if g.moved then
			ed.ph = clamp(snapTime(ed.ph), 0, songLen())
		else
			local x, y = g.sx, g.sy
			local isDouble = (ed.clock - ed.lastTap.t) < 0.35 and dist(x, y, ed.lastTap.x, ed.lastTap.y) < 40
			if g.lane then
				if isDouble then addKey(g.lane, timeAtX(x)) ed.lastTap.t = -10 return end
				ed.sel = nil
			else
				-- régua: pula o cursor
				stopPlaying()
				ed.ph = clamp(snapTime(timeAtX(clamp(x, L.TRACK_X0, L.TRACK_X1))), 0, songLen())
			end
			ed.lastTap = { t = ed.clock, x = x, y = y }
		end
	end
end

function handlePointer(cam)
	-- rodinha do mouse
	if inp.wheel ~= 0 then
		if ed.ptab == 'list' and inRect(inp.x, inp.y, L.PX, L.PY, L.PW, L.PH) then
			local total = #allKeysSorted()
			ed.listTop = clamp(ed.listTop - inp.wheel, 1, max(1, total - L.LIST_ROWS + 1))
		elseif keyboardPressed('CONTROL') then
			ed.msPerPx = clamp(ed.msPerPx * (inp.wheel > 0 and 0.8 or 1.25), 0.25, 40)
		elseif not ed.playing then
			local steps = keyboardPressed('SHIFT') and 4 or 1
			ed.ph = clamp(timeAtStep(round(stepAt(ed.ph), 1) - inp.wheel * steps), 0, songLen())
		end
	end
	-- botão direito do mouse: vista livre
	if inp.rpressed then ed.g = { kind = 'rview', sx = inp.x, sy = inp.y, fx = ed.freeX, fy = ed.freeY, z = cam.z } end
	if ed.g and ed.g.kind == 'rview' then
		if inp.rdown then
			ed.free = true
			ed.freeX = ed.g.fx - (inp.x - ed.g.sx) / ed.g.z
			ed.freeY = ed.g.fy - (inp.y - ed.g.sy) / ed.g.z
		else
			ed.g = nil
		end
		return
	end

	if inp.pressed then startGesture(cam) end
	if not editorOpen then return end
	if inp.down then updateGesture(ed.dt or 0.016, cam) end
	if inp.released or (not inp.down and ed.g) then endGesture() end
end
end

-- ===== teclado (PC, ou teclado ligado no celular) =====
local function keyRepeat(key, elapsed)
	if keyboardJustPressed(key) then ed.rep[key] = 0.35 return true end
	if keyboardPressed(key) then
		ed.rep[key] = (ed.rep[key] or 0.35) - elapsed
		if ed.rep[key] <= 0 then ed.rep[key] = 0.045 return true end
	end
	return false
end

local function handleKeys(elapsed)
	local ctrl = keyboardPressed('CONTROL')
	if ed.typing then
		-- digitando um valor: as teclas viram números
		if keyboardJustPressed('ESCAPE') or inp.back then UI.padCancel() return false end
		if keyboardJustPressed('ENTER') then UI.padConfirm() return false end
		if keyboardJustPressed('BACKSPACE') then UI.padKey('back') end
		for d = 0, 9 do
			if keyboardJustPressed(K.DIGITS[d]) or keyboardJustPressed('NUMPAD' .. K.DIGITS[d]) then UI.padKey(tostring(d)) end
		end
		if keyboardJustPressed('MINUS') or keyboardJustPressed('NUMPADMINUS') then UI.padKey('minus') end
		if keyboardJustPressed('PERIOD') or keyboardJustPressed('NUMPADPERIOD') or keyboardJustPressed('COMMA') then UI.padKey('dot') end
		return false
	end
	if keyboardJustPressed('ESCAPE') or keyboardJustPressed(OPEN_KEY) or inp.back then closeEditor(false) return true end
	if keyboardJustPressed('SPACE') then startPlaytest() return true end
	if keyboardJustPressed('P') then buttonAction('preview') end
	if ctrl and keyboardJustPressed('S') then buttonAction('save') return end
	if ctrl and keyboardJustPressed('Z') then undo() return end
	if ctrl and keyboardJustPressed('Y') then redo() return end

	if not ed.playing then
		if keyRepeat('A', elapsed) then stepPlayhead(-1) end
		if keyRepeat('D', elapsed) then stepPlayhead(1) end
		if keyboardJustPressed('HOME') then ed.ph = 0 end
		if keyboardJustPressed('END') then ed.ph = songLen() end
	end
	if keyboardJustPressed('LBRACKET') then jumpKey(false) end
	if keyboardJustPressed('RBRACKET') then jumpKey(true) end
	if keyboardJustPressed('ONE') then addKey('focus') end
	if keyboardJustPressed('TWO') then addKey('zoom') end
	if keyboardJustPressed('THREE') then addKey('bop') end
	if keyboardJustPressed('DELETE') or keyboardJustPressed('BACKSPACE') then deleteSel() end
	if not ctrl and keyboardJustPressed('C') then copySel() end
	if not ctrl and keyboardJustPressed('V') then paste() end
	if keyboardJustPressed('H') then ed.help = not ed.help end
	if keyboardJustPressed('U') then ed.hidden = not ed.hidden end
	if keyboardJustPressed('L') then buttonAction(ed.ptab == 'list' and 'ptab_props' or 'ptab_list') end
	if keyboardJustPressed('T') then buttonAction('snap') end
	if keyboardJustPressed('I') then buttonAction('import') end
	if keyboardJustPressed('F') then buttonAction('resetView') end
	if keyboardJustPressed('MINUS') then ed.free = true ed.viewZoom = max(0.1, ed.viewZoom * 0.8) end
	if keyboardJustPressed('PLUS') then ed.free = true ed.viewZoom = min(5, ed.viewZoom * 1.25) end
	if keyboardJustPressed('R') then resetXY() end
	if keyboardJustPressed('G') then UI.captureCam() end
	if keyboardJustPressed('ENTER') and ed.sel then ed.ptab = 'props' UI.openPad(ed.row) end

	local rows = rowsFor(ed.sel)
	if #rows > 0 then
		if keyRepeat('UP', elapsed) then ed.row = ((ed.row - 2) % #rows) + 1 ed.ptab = 'props' UI.showRow() end
		if keyRepeat('DOWN', elapsed) then ed.row = (ed.row % #rows) + 1 ed.ptab = 'props' UI.showRow() end
		if keyRepeat('LEFT', elapsed) then changeRow(-1) end
		if keyRepeat('RIGHT', elapsed) then changeRow(1) end
	end
	return false
end

-- ===== desenho =====
local function keyColor(k)
	if k.kind == 'focus' then return C.char[k.char] end
	return k.kind == 'zoom' and C.zoom or C.bop
end

local function drawTimeline()
	local tStart, tEnd = timeAtX(L.TRACK_X0), timeAtX(L.TRACK_X1)
	local lanesBottom = L.LANE_Y.bop + L.LANE_H
	local fullH = lanesBottom - L.RULER_Y
	local stepPx = stepLenAt(ed.ph) / ed.msPerPx
	local every = 1
	while stepPx * every < (mobileUI and 9 or 6) do every = every * 2 end
	local s = math.ceil(stepAt(max(0, tStart)) / every) * every
	local ti, li = 1, 1
	while ti <= K.N_TICK do
		local t = timeAtStep(s)
		if t > tEnd then break end
		local x = floor(xAtTime(t))
		local isBar = s % 16 == 0
		local isBeat = s % 4 == 0
		local tag = 'vce_tk' .. ti
		if isBar then place(tag, x, L.RULER_Y, 2, fullH, C.grey, 0.55)
		elseif isBeat then place(tag, x, L.RULER_Y + 14, 1, fullH - 14, C.line, 0.9)
		else place(tag, x, L.RULER_Y + L.RULER_H - 8, 1, 8, C.line, 0.9) end
		ti = ti + 1
		if isBar and li <= K.N_LABEL then
			local lt = 'vce_tl' .. li
			sp(lt, 'x', x + 4)
			sp(lt, 'visible', true)
			setText(lt, tostring(floor(s)))
			li = li + 1
		end
		s = s + every
	end
	for i = ti, K.N_TICK do hide('vce_tk' .. i) end
	for i = li, K.N_LABEL do hide('vce_tl' .. i) end

	local mi = 1
	hide('vce_dh')
	local mw, mh = L.MARK_W, L.MARK_H
	local my0 = floor((L.LANE_H - mh) / 2)
	for _, lane in ipairs({ 'focus', 'zoom', 'bop' }) do
		local y = L.LANE_Y[lane]
		for _, k in ipairs(keys[lane]) do
			if mi > K.N_MARK then break end
			local endT = k.t
			if lane ~= 'bop' and not easeless(k) then endT = k.t + k.dur * stepLenAt(k.t) end
			if endT >= tStart - 20 * ed.msPerPx and k.t <= tEnd + 20 * ed.msPerPx then
				local x = xAtTime(k.t)
				local color = keyColor(k)
				if endT > k.t then
					local x2 = min(xAtTime(endT), L.TRACK_X1)
					local x1 = max(x, L.TRACK_X0)
					if x2 > x1 then place('vce_md' .. mi, x1, y + L.LANE_H - 8, x2 - x1, 6, color, 0.45)
					else hide('vce_md' .. mi) end
				else
					hide('vce_md' .. mi)
				end
				if x >= L.TRACK_X0 - mw and x <= L.TRACK_X1 + mw then
					place('vce_m' .. mi, x - mw / 2, y + my0, mw, mh, color, 1)
					if k == ed.sel then
						place('vce_mo' .. mi, x - mw / 2 - 2, y + my0 - 2, mw + 4, mh + 4, C.sel, 1)
						local ex = durEndX(k)
						if ex and ex >= L.TRACK_X0 and ex <= L.TRACK_X1 then
							local hw, hh = mobileUI and 8 or 4, mobileUI and 22 or 14
							place('vce_dh', ex - hw / 2, y + L.LANE_H - hh, hw, hh, C.sel, 1)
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
	for i = mi, K.N_MARK do hide('vce_m' .. i) hide('vce_mo' .. i) hide('vce_md' .. i) end

	-- visão geral: todos os keyframes da música, a janela visível e o cursor
	local all = allKeysSorted()
	local stride = max(1, math.ceil(#all / K.N_OV))
	local oi = 1
	local laneOfs = { focus = 0, zoom = 1, bop = 2 }
	local third = floor(L.OV_H / 3)
	for i = 1, #all, stride do
		if oi > K.N_OV then break end
		local k = all[i]
		place('vce_ov' .. oi, floor(ovX(k.t)), L.OV_Y + laneOfs[k.kind] * third, 2, third, keyColor(k), k == ed.sel and 1 or 0.85)
		oi = oi + 1
	end
	for i = oi, K.N_OV do hide('vce_ov' .. i) end
	local vx1, vx2 = ovX(max(0, tStart)), ovX(tEnd)
	place('vce_ovv', vx1, L.OV_Y, max(2, vx2 - vx1), L.OV_H)
	place('vce_ovp', floor(ovX(ed.ph)) - 1, L.OV_Y - 2, 2, L.OV_H + 4)
end

local function listText(k)
	local st = 'S' .. fmtNum(round(stepAt(k.t), 0.01))
	if k.kind == 'focus' then
		local xy = (k.x ~= 0 or k.y ~= 0) and (' (' .. fmtNum(k.x) .. ',' .. fmtNum(k.y) .. ')') or ''
		return st .. '  FOCO ' .. CHAR_SHORT[k.char] .. xy .. '  ' .. easeText(k)
	elseif k.kind == 'zoom' then
		return st .. '  ZOOM ' .. fmtNum(k.zoom) .. 'x ' .. (k.mode == 'direct' and 'dir' or 'stg') .. (k.move and ' +cam' or '') .. '  ' .. easeText(k)
	end
	return st .. '  BOP ' .. fmtNum(k.rate) .. ' / ' .. fmtNum(k.intensity)
end

local function drawPanel()
	local k = ed.sel
	local props = ed.ptab == 'props'
	local rows = props and rowsFor(k) or {}

	-- propriedades
	if props then
		if not k then
			setText('vce_pTitle', 'Nenhum keyframe selecionado')
		else
			local title = k.kind == 'focus' and 'FOCUS CAMERA' or (k.kind == 'zoom' and 'ZOOM CAMERA' or 'CAMERA BOP')
			setText('vce_pTitle', title .. '   ' .. fmtTime(k.t))
		end
	else
		setText('vce_pTitle', 'Todos os keyframes (' .. (#keys.focus + #keys.zoom + #keys.bop) .. ')')
	end
	if ed.row > #rows then ed.row = max(1, #rows) end
	UI.clampRowTop(#rows)
	local top = ed.rowTop
	if #rows > L.ROWS then
		setText('vce_rowMore', string.format('%d-%d de %d%s', top, top + L.ROWS - 1, #rows, mobileUI and ' (arraste)' or ''))
		show('vce_rowMore', true)
	else
		hide('vce_rowMore')
	end
	for i = 1, L.ROWS do
		local r = rows[top + i - 1]
		if r then
			setText('vce_rl' .. i, r[1])
			setText('vce_rv' .. i, r[2])
			show('vce_rl' .. i, true)
			show('vce_rv' .. i, true)
			sp('vce_rv' .. i, 'alpha', r[3] and 1 or 0.5)
		else
			hide('vce_rl' .. i) hide('vce_rv' .. i)
		end
	end
	local slot = ed.row - top + 1
	if #rows > 0 and slot >= 1 and slot <= L.ROWS then place('vce_rowSel', L.PX + 4, L.ROW_Y0 + (slot - 1) * L.ROW_H, L.PW - 8, L.ROW_H - 2) else hide('vce_rowSel') end
	if L.INFO_Y then
		local info = ''
		if props and k then
			if k.kind == 'focus' then info = 'Clique num valor para digitar (ou Enter).\nArraste no palco para mover o ponto.'
			elseif k.kind == 'zoom' then
				info = k.move and 'A câmera vai até Câmera X/Y junto com o\nzoom. Arraste no palco para mover o ponto.'
					or 'Mover câmera = Sim: o zoom também leva a\ncâmera até um X/Y. Clique no valor p/ digitar.'
			else info = 'Rate 4 = um bop por compasso (padrão).\n0 desliga o bop.' end
		elseif props then
			info = 'Clique num keyframe na linha do tempo\nou crie um na aba Keys (1, 2, 3).'
		end
		setText('vce_info', info)
		show('vce_info', props)
	end

	-- teclado de números
	local tp = ed.typing
	for _, tag in ipairs({ 'vce_padBg', 'vce_padTitle', 'vce_padBox', 'vce_padTxt' }) do show(tag, tp ~= nil) end
	if tp then
		setText('vce_padTitle', 'Digite: ' .. tp.label .. '  (agora ' .. tp.old .. ')')
		setText('vce_padTxt', tp.text == '' and '_' or tp.text)
	end

	-- lista
	local all = (not props) and allKeysSorted() or {}
	if not props then ed.listTop = clamp(ed.listTop, 1, max(1, #all - L.LIST_ROWS + 1)) end
	for i = 1, L.LIST_ROWS do
		local kk = all[ed.listTop + i - 1]
		if kk then
			show('vce_lbg' .. i, kk == ed.sel)
			place('vce_lc' .. i, L.PX + 10, L.LIST_Y0 + (i - 1) * L.LIST_H + floor(L.LIST_H / 2) - 6, 12, 12, keyColor(kk), 1)
			setText('vce_lt' .. i, listText(kk))
			show('vce_lt' .. i, true)
		else
			hide('vce_lbg' .. i) hide('vce_lc' .. i) hide('vce_lt' .. i)
		end
	end
	show('vce_lempty', not props and #all == 0)

	-- botões
	local pressedId = ed.g and ed.g.kind == 'button' and inp.down and ed.g.bt.tag
	for _, bt in ipairs(BTN) do
		local vis = buttonVisible(bt)
		show(bt.tag, vis)
		show(bt.ltag, vis)
		if vis then
			local on = (bt.id == 'tab_' .. ed.tab) or (bt.id == 'ptab_' .. ed.ptab)
				or (bt.id == 'preview' and ed.playing) or (bt.id == 'help' and ed.help)
				or (bt.id == 'stepMode' and ed.stepMode ~= 1) or (bt.id == 'dragMode' and ed.dragMode == 2)
				or (bt.id == 'save' and ed.dirty)
			local color = on and C.btnOn or (bt.group == 'tab' and C.tab or C.btn)
			if bt.id == 'playtest' then color = test.live and C.play or C.green end
			sp(bt.tag, 'color', bt.tag == pressedId and C.btnDown or color)
		end
	end
	local m = mobileUI
	local function lab(id, s)
		for _, bt in ipairs(BTN) do if bt.id == id and bt.tab then setText(bt.ltag, s) end end
	end
	lab('snap', 'Snap ' .. K.SNAP_NAMES[ed.snap] .. (m and '' or ' [T]'))
	lab('stepMode', 'Passo ' .. K.STEP_NAMES[ed.stepMode])
	lab('dragMode', ed.dragMode == 1 and 'Arrastar: Ponto' or 'Arrastar: Vista')
	lab('preview', (ed.playing and 'Parar prévia' or 'Prévia câm.') .. (m and '' or ' [P]'))
	for _, bt in ipairs(BTN) do
		if bt.id == 'playtest' then
			if test.live then setText(bt.ltag, m and 'Parar' or 'Parar [Espaço]')
			else setText(bt.ltag, bt.label) end
		end
	end
end

local function drawStage(cam)
	local ms = L.MARK_S
	for _, c in ipairs({ 0, 1, 2 }) do
		local b = bases[c]
		local sx, sy = worldToScreen(b[1], b[2], cam)
		place('vce_mk' .. c, sx - ms / 2, sy - ms / 2, ms, ms)
		sp('vce_mkt' .. c, 'x', sx + ms / 2 + 4)
		sp('vce_mkt' .. c, 'y', sy - ms / 2 - 2)
		show('vce_mkt' .. c, true)
	end
	local k = ed.sel
	if k and (k.kind == 'focus' or (k.kind == 'zoom' and k.move)) then
		local tx, ty = focusTarget(k)
		local sx, sy = worldToScreen(tx, ty, cam)
		local s = mobileUI and 64 or 44
		local col = k.kind == 'zoom' and C.zoom or C.char[k.char]
		place('vce_tgtH', sx - s / 2, sy - 1, s, 3, col, 1)
		place('vce_tgtV', sx - 1, sy - s / 2, 3, s, col, 1)
		sp('vce_tgtT', 'x', sx + 8)
		sp('vce_tgtT', 'y', sy + 16)
		show('vce_tgtT', true)
		setText('vce_tgtT', (k.kind == 'zoom' and 'CAM' or CHAR_SHORT[k.char]) .. ' ' .. fmtNum(k.x) .. ', ' .. fmtNum(k.y))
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
end

-- tudo que não é botão some quando a interface está escondida
local function applyHidden()
	if not ed.hidden then
		show('vce_helpBg', ed.help)
		show('vce_help', ed.help)
		return
	end
	for _, tag in ipairs(made) do
		if not isBtnTag[tag] then sp(tag, 'visible', false) end
	end
end

local function hideStageMarks()
	for _, c in ipairs({ 0, 1, 2 }) do hide('vce_mk' .. c) hide('vce_mkt' .. c) end
	hide('vce_tgtH') hide('vce_tgtV') hide('vce_tgtT') hide('vce_cenH') hide('vce_cenV')
end

local function drawTopText(z)
	local song = tostring(songName or '?')
	local r, i = evalBop(ed.ph)
	setText('vce_title', (test.live and 'TOCANDO - ' or 'CAMERA EDITOR - ') .. song .. ' [' .. tostring(difficultyName or '') .. ']' .. (ed.dirty and ' *' or ''))
	if mobileUI then
		setText('vce_time', string.format('%s  Step %s  Zoom %s', fmtTime(ed.ph), fmtNum(round(stepAt(ed.ph), 0.1)), fmtNum(round(z, 0.01))))
	else
		setText('vce_time', string.format('%s   Step %s   Beat %s   Zoom %s   Bop %s/%s',
			fmtTime(ed.ph), fmtNum(round(stepAt(ed.ph), 0.01)), fmtNum(round(stepAt(ed.ph) / 4, 0.01)),
			fmtNum(round(z, 0.001)), fmtNum(r), fmtNum(i)))
	end
	setText('vce_status', ed.msgT > 0 and ed.msg or '')
end

-- a cada frame do teste: o editor acompanha a música; qualquer toque/tecla para
liveUpdate = function(elapsed)
	ed.clock = ed.clock + elapsed
	readInput()
	hideOtherCams(true)   -- controles de toque podem ser criados depois: garante que somem
	local anyKey = keyboardPressed('SPACE') or keyboardPressed('ESCAPE') or keyboardPressed(OPEN_KEY) or keyboardPressed('ENTER')
	if test.wait then
		if not inp.down and not anyKey then test.wait = false end
	elseif inp.pressed or inp.rpressed or inp.back or keyboardJustPressed('SPACE') or keyboardJustPressed('ESCAPE')
		or keyboardJustPressed(OPEN_KEY) or keyboardJustPressed('ENTER') then
		liveStop()
		return
	end
	ed.ph = clamp(num(getSongPosition(), 0), 0, songLen())
	setProperty('camHUD.visible', false)
	hideStageMarks()
	drawTimeline()
	drawPanel()
	applyHidden()
	show('vce_helpBg', false) show('vce_help', false)
	drawTopText(num(getProperty('camGame.zoom'), 1))
end

function onCustomSubstateUpdate(name, elapsed)
	if name ~= SUB or not editorOpen then return end
	elapsed = num(elapsed, 0.016)
	ed.dt = elapsed
	ed.clock = ed.clock + elapsed
	if ed.msgT > 0 then ed.msgT = ed.msgT - elapsed end

	readInput()

	if ed.playing then
		if ed.audio then ed.ph = musicTime() else ed.ph = ed.ph + elapsed * 1000 * rate end
		-- para antes do fim: se a música terminar, o Psych encerraria a fase
		if ed.ph >= songLen() - 150 then stopPlaying() ed.ph = songLen() - 150 end
	end

	local cx, cy, z = previewCamera()
	local cam = { x = cx, y = cy, z = z, realX = cx, realY = cy }
	if ed.free then cam.x, cam.y, cam.z = cx + ed.freeX, cy + ed.freeY, z * ed.viewZoom end
	if ed.g and ed.g.kind == 'stage' then cam = ed.g.cam end
	ed.lastCam = cam

	if ed.waitRelease and not inp.down and not inp.back then
		local held = false
		for _, k in ipairs({ OPEN_KEY, 'SPACE', 'ESCAPE', 'ENTER' }) do
			if keyboardPressed(k) or keyboardJustPressed(k) then held = true end
		end
		if not held then ed.waitRelease = false end
	end
	if not ed.waitRelease then
		if handleKeys(elapsed) then return end
		handlePointer(cam)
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
	applyHidden()
	drawTopText(z)
end

function onCustomSubstateDestroy(name)
	if name == SUB and editorOpen then
		-- fechado por outro motivo (ex.: outro script): restaura o básico
		editorOpen = false
		setUIVisible(false)
		hideOtherCams(false)
		setProperty('camHUD.visible', true)
		showOpenButton(true)
	end
end

function onDestroy()
	if editorOpen or test.live then setPropertyFromClass('flixel.FlxG', 'mouse.visible', false) end
end

-- acesso para testes/depuração (não é usado pelo jogo)
VCE_DEBUG = { ed = ed, keys = keys, xAtTime = xAtTime, easeApply = easeApply, E = E, json = json, inp = inp, test = test,
	layout = function() return L end, buttons = function() return BTN end, mobile = function() return mobileUI end,
	cameraEvents = cameraEvents, chartTarget = chartTarget, ovX = ovX, rows = rowsFor }
end
