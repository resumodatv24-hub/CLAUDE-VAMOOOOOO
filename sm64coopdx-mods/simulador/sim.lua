-- Simulador de mods do sm64coopdx (Lua 5.3/5.4).
--
-- Roda um mod sem o jogo: carrega os arquivos .lua do mod como o jogo carrega,
-- com a API real da versao (api_<versao>.lua e constantes_<versao>.lua, gerados
-- do codigo-fonte por gerar_api.py) e um mundo pequeno: Mario, objetos, fases,
-- caixas de texto, camera e os hooks na mesma ordem de um quadro do jogo.
--
-- O que ele confere como o jogo confere (e o jogo so reclama no console):
--   * numero e tipo dos argumentos de toda funcao da API
--   * campos de toda estrutura: se existe, se e so de leitura, tipo do valor
--   * erros de Lua dentro dos hooks (o jogo segue rodando, o hook falha)
--   * cabecalho do mod (nome, tamanho da descricao, "incompatible")
-- O que ele NAO faz: desenhar, tocar som, colisao real, fisica do Mario e o
-- comportamento dos objetos do jogo (so alguns simples, listados abaixo).

local Sim = {}
Sim.__index = Sim

local here = (debug.getinfo(1, "S").source:match("^@(.*[/\\])") or "./")

------------------------------------------------------------------------
-- integer types as C stores them
------------------------------------------------------------------------
local function trunc(v)
    if type(v) == "boolean" then return v and 1 or 0 end
    local i = math.tointeger(v)
    if i then return i end
    return v >= 0 and math.floor(v) or math.ceil(v)
end
local WRAP = {
    S8 = function(v) return (v + 0x80) % 0x100 - 0x80 end,
    U8 = function(v) return v % 0x100 end,
    S16 = function(v) return (v + 0x8000) % 0x10000 - 0x8000 end,
    U16 = function(v) return v % 0x10000 end,
    S32 = function(v) return (v + 0x80000000) % 0x100000000 - 0x80000000 end,
    U32 = function(v) return v % 0x100000000 end,
    U64 = function(v) return v end,
}

function Sim.new(opts)
    opts = opts or {}
    local self = setmetatable({}, Sim)
    self.version = opts.version or "v1.5.1"
    self.api = dofile(here .. "api_" .. self.version .. ".lua")
    self.errors, self.log, self.unsimulated = {}, {}, {}
    self.frame_n = 0
    self.language = opts.language or "English"
    self.save_slot = opts.save_slot or 1
    self.stars = {}   -- ["file:course"] = star bits, as save_file_get_star_flags(file, course) reads them
    self.floor = opts.floor or function(x, z) return 0 end
    self.storage = opts.storage or {}
    self.verbose = opts.verbose
    get_time = get_time or function() return os.time() end
    dofile(here .. "constantes_" .. self.version .. ".lua")
    self:_build_world()
    return self
end

------------------------------------------------------------------------
-- reporting
------------------------------------------------------------------------
-- where in the mod's own files the current call comes from
function Sim:_where()
    for lvl = 3, 40 do
        local info = debug.getinfo(lvl, "Sl")
        if not info then break end
        if self.mod_sources and self.mod_sources[info.source] then
            return info.short_src .. ":" .. (info.currentline or "?")
        end
    end
    return "?"
end

function Sim:error(msg, where)
    where = where or self:_where()
    local key = where .. " " .. msg
    self.errors[#self.errors + 1] = { msg = msg, where = where, frame = self.frame_n }
    if not self._seen_err then self._seen_err = {} end
    if not self._seen_err[key] then
        self._seen_err[key] = true
        print(string.format("  [ERRO quadro %d] %s  (%s)", self.frame_n, msg, where))
    end
end

function Sim:event(fmt, ...)
    local line = string.format("[quadro %d] " .. fmt, self.frame_n, ...)
    self.log[#self.log + 1] = line
    if self.verbose then print("  " .. line) end
end

------------------------------------------------------------------------
-- CObjects: proxies that check every field like smlua_cobject.c
------------------------------------------------------------------------
function Sim:_build_world()
    local sim = self
    local structs = self.api.structs
    local meta = setmetatable({}, { __mode = "k" })   -- proxy -> { lot, store, ... }
    self.meta = meta
    self.custom_obj_fields = {}

    local function default_for(f)
        local t = f.t
        if WRAP[t] or t == "F32" or t == "BOOL" then return t == "BOOL" and false or 0 end
        return nil
    end

    local new_cobject
    local CMT = {}
    CMT.__index = function(p, k)
        local m = meta[p]
        if m.freed then sim:error("_get_field on freed object") return nil end
        if m.array then
            if math.type(k) ~= "integer" then sim:error("Tried to get a non-integer field of cobject array") return nil end
            if k < 1 or k > m.count then sim:error(("Key is out of bounds for array: key '%d' (help: array starts at 1)"):format(k)) return nil end
            if m.lot then
                m.items[k] = m.items[k] or new_cobject(m.lot)
                return m.items[k]
            end
            return m.items[k] or 0
        end
        local f = structs[m.lot] and structs[m.lot][k]
        if f == nil and m.lot == "LOT_OBJECT" and sim.custom_obj_fields[k] then
            return m.store[k] or 0
        end
        if f == nil then
            if k == "_lot" or k == "_pointer" then return 0 end
            sim:error(("_get_field on invalid key '%s', lot '%s'"):format(tostring(k), m.lot))
            return nil
        end
        local v = m.store[k]
        if v ~= nil then return v end
        if (f.t == "COBJECT" or f.t == "COBJECT_P") and f.lot and f.lot ~= "LOT_OBJECT" and f.lot ~= "LOT_SURFACE" then
            if f.arr then
                v = setmetatable({}, CMT)
                meta[v] = { array = true, lot = f.lot, count = 64, items = {} }
            else
                v = new_cobject(f.lot)
            end
            m.store[k] = v
            return v
        end
        if f.t == "FUNCTION" or f.t == "PROPERTY" then
            return function() sim:_unsimulated(m.lot .. "." .. k) end
        end
        return default_for(f)
    end
    CMT.__newindex = function(p, k, v)
        local m = meta[p]
        if m.freed then sim:error("_set_field on freed object") return end
        if m.array then
            if math.type(k) ~= "integer" or k < 1 or k > m.count then sim:error("bad array key on set") return end
            m.items[k] = v
            return
        end
        local f = structs[m.lot] and structs[m.lot][k]
        if f == nil and m.lot == "LOT_OBJECT" and sim.custom_obj_fields[k] then
            m.store[k] = v
            return
        end
        if f == nil then sim:error(("_set_field on invalid key '%s'"):format(tostring(k))) return end
        if f.ro or f.t == "FUNCTION" or f.t == "PROPERTY" then sim:error(("_set_field on immutable key '%s'"):format(k)) return end
        local t = f.t
        if WRAP[t] then
            if type(v) ~= "number" and type(v) ~= "boolean" then
                sim:error(("_set_field failed to retrieve value type '%s', key '%s' (got %s)"):format(t, k, type(v))) return
            end
            m.store[k] = WRAP[t](trunc(v))
        elseif t == "F32" then
            if type(v) ~= "number" and type(v) ~= "boolean" then
                sim:error(("_set_field failed to retrieve value type 'F32', key '%s' (got %s)"):format(k, type(v))) return
            end
            m.store[k] = type(v) == "boolean" and (v and 1.0 or 0.0) or v + 0.0
        elseif t == "BOOL" then
            if type(v) ~= "boolean" then sim:error(("_set_field failed to retrieve value type 'BOOL', key '%s'"):format(k)) return end
            m.store[k] = v
        elseif t == "STRING" or t == "STRING_P" then
            if type(v) ~= "string" then sim:error(("_set_field failed to retrieve value type 'STRING', key '%s'"):format(k)) return end
            m.store[k] = v
        else   -- pointers to other objects/data
            if v ~= nil and type(v) ~= "table" and type(v) ~= "userdata" then
                sim:error(("_set_field failed to retrieve value type '%s', key '%s' (got %s)"):format(t, k, type(v))) return
            end
            m.store[k] = v
        end
    end
    CMT.__eq = function(a, b) return rawequal(a, b) end
    CMT.__tostring = function(p) return "CObject<" .. tostring(meta[p].lot) .. ">" end
    CMT.__pairs = function(p) return next, meta[p].store, nil end

    new_cobject = function(lot, init)
        local p = setmetatable({}, CMT)
        meta[p] = { lot = lot, store = {} }
        if init then for k, v in pairs(init) do meta[p].store[k] = v end end
        return p
    end
    self.new_cobject = new_cobject
    self.lot_of = function(v) local m = type(v) == "table" and meta[v]; return m and m.lot end

    -- the world
    self.objects = {}
    local function new_object(bhv, model)
        local o = new_cobject("LOT_OBJECT")
        local m = meta[o]
        m.bhv, m.model, m.age = bhv, model, 0
        m.store.activeFlags = ACTIVE_FLAG_ACTIVE or 1
        o.header.gfx.node.flags = GRAPH_RENDER_ACTIVE or 1
        return o
    end
    self.new_object = new_object

    local function g(name, v) self.globals[name] = v end
    self.globals = {}
    self.marios, self.netplayers = {}, {}
    for i = 0, 15 do
        local mo = new_object(-1, 0)
        meta[mo].isMario = true
        local m = new_cobject("LOT_MARIOSTATE", { playerIndex = i, marioObj = mo, health = 0x880 })   -- full health, as init_mario
        self.marios[i] = m
        self.netplayers[i] = new_cobject("LOT_NETWORKPLAYER", { localIndex = i, connected = (i == 0) })
    end
    local function arr(lot, items, base)
        local p = setmetatable({}, { __index = function(_, k) return items[k] end,
            __newindex = function() sim:error("Attempting to modify a read-only global array") end })
        return p
    end
    g("gMarioStates", arr("LOT_MARIOSTATE", self.marios))
    g("gNetworkPlayers", arr("LOT_NETWORKPLAYER", self.netplayers))
    g("gLakituState", new_cobject("LOT_LAKITUSTATE"))
    local dlg = {}
    for k, v in pairs(self.api.dialogs or {}) do dlg[k] = _G[v] end
    g("gBehaviorValues", new_cobject("LOT_BEHAVIORVALUES", { dialogs = new_cobject("LOT_BEHAVIORDIALOGS", dlg) }))
    g("gObjectAnimations", new_cobject("LOT_GLOBALOBJECTANIMATIONS"))
    g("gTextures", new_cobject("LOT_GLOBALTEXTURES"))
    g("gLevelValues", new_cobject("LOT_LEVELVALUES"))
    g("gServerSettings", new_cobject("LOT_SERVERSETTINGS"))
    g("gHudDisplay", new_cobject("LOT_HUDDISPLAY"))
    g("gFirstPersonCamera", new_cobject("LOT_FIRSTPERSONCAMERA"))
    g("gPaintingValues", new_cobject("LOT_PAINTINGVALUES"))
    g("gGlobalSyncTable", {})
    local pst = {}
    for i = 0, 15 do pst[i] = {} end
    g("gPlayerSyncTable", pst)
    g("gControllers", arr("LOT_CONTROLLER", (function() local t = {} for i = 0, 15 do t[i] = new_cobject("LOT_CONTROLLER") end return t end)()))
    g("gActiveMods", {})
    g("gCharacters", {})

    self.hooks, self.actions, self.bhv_hooks = {}, {}, {}
    self.dialog, self.dialog_texts, self.next_dialog = nil, {}, nil
    self.cam_frozen, self.hud = false, true
    self.level, self.area = 0, 1
    self.custom_levels, self.next_level = {}, 0x100
    self.next_action, self.next_custom_bhv = 0, 0x1000
end

function Sim:_unsimulated(name)
    self.unsimulated[name] = (self.unsimulated[name] or 0) + 1
end

------------------------------------------------------------------------
-- function wrappers: check the arguments exactly like the generated
-- bindings, then run the simulated version (or return a neutral value)
------------------------------------------------------------------------
local KIND_NAME = { i = "integer", n = "number", s = "string", b = "boolean", f = "function" }

function Sim:_check_param(fname, i, kind, v)
    local ok = true
    local tv = type(v)
    if kind == "i" or kind == "n" then ok = (tv == "number" or tv == "boolean")
    elseif kind == "s" then ok = (tv == "string")
    elseif kind == "b" then ok = (tv == "boolean")
    elseif kind == "f" then ok = (v == nil or tv == "function")
    elseif kind:sub(1, 2) == "o:" then
        if v ~= nil then
            local lot = self.lot_of(v)
            ok = lot ~= nil and lot == kind:sub(3)
            if not ok then
                self:error(("smlua_to_cobject received improper %s. Expected '%s', received '%s'"):format(
                    lot and "LOT" or "type", kind:sub(3), lot or tv))
                self:error(("Failed to convert parameter %d for function '%s'"):format(i, fname))
                return false
            end
        end
    elseif kind:sub(1, 2) == "v:" then ok = (tv == "table")
    end
    if not ok then
        self:error(("Failed to convert parameter %d for function '%s' (expected %s, got %s)"):format(
            i, fname, KIND_NAME[kind] or kind, tv))
    end
    return ok
end

function Sim:_wrap(name, spec, impl)
    local sim = self
    return function(...)
        local n = select("#", ...)
        if spec and (n < spec.min or n > spec.max) then
            sim:error(("Improper param count for '%s': Expected %s, Received %d"):format(
                name, spec.min == spec.max and tostring(spec.min) or (spec.min .. "-" .. spec.max), n))
            return
        end
        if spec then
            for i = 1, n do
                local kind = spec.params[i]
                if kind and kind ~= "any" and kind:sub(1, 2) ~= "p:" and kind ~= "t" then
                    if not sim:_check_param(name, i, kind, (select(i, ...))) then return end
                end
            end
        end
        if impl then return impl(...) end
        sim:_unsimulated(name)
        local r = spec and spec.ret or "nil"
        if r == "i" or r == "n" then return 0 end
        if r == "b" then return false end
        if r == "s" then return "" end
        return nil
    end
end

------------------------------------------------------------------------
-- the simulated engine functions
------------------------------------------------------------------------
function Sim:_impls()
    local sim, meta = self, self.meta
    local I = {}
    local function obj_alive(o) return o ~= nil and meta[o] and not meta[o].freed and o.activeFlags ~= ACTIVE_FLAG_DEACTIVATED end
    local function dist2(a, b) return (a.oPosX - b.oPosX) ^ 2 + (a.oPosY - b.oPosY) ^ 2 + (a.oPosZ - b.oPosZ) ^ 2 end
    local function each(bhv)
        local list = {}
        for _, o in ipairs(sim.objects) do if obj_alive(o) and meta[o].bhv == bhv then list[#list + 1] = o end end
        return list
    end

    -- math, as in the game
    I.sins = function(a) return math.sin((trunc(a) % 0x10000) / 0x8000 * math.pi) end
    I.coss = function(a) return math.cos((trunc(a) % 0x10000) / 0x8000 * math.pi) end
    I.atan2s = function(y, x) return WRAP.S16(trunc(math.atan(x, y) / math.pi * 0x8000)) end
    I.approach_s16_symmetric = function(cur, target, inc)
        cur, target, inc = WRAP.S16(trunc(cur)), WRAP.S16(trunc(target)), trunc(inc)
        local d = WRAP.S16(target - cur)
        if d > 0 then cur = (d > inc) and cur + inc or target
        else cur = (d < -inc) and cur - inc or target end
        return WRAP.S16(cur)
    end
    I.approach_f32_symmetric = function(cur, target, inc)
        if cur < target then return math.min(cur + inc, target) end
        return math.max(cur - inc, target)
    end
    I.random_float = function() return math.random() end
    I.random_u16 = function() return math.random(0, 0xFFFF) end
    I.get_time = function() return os.time() end
    I.get_global_timer = function() return sim.frame_n end
    I.vec3f_copy = function(d, s) d.x, d.y, d.z = s.x, s.y, s.z; return d end
    I.vec3f_set = function(d, x, y, z) d.x, d.y, d.z = x, y, z; return d end
    I.vec3s_set = function(d, x, y, z) d.x, d.y, d.z = trunc(x), trunc(y), trunc(z); return d end
    I.vec3f_dist = function(a, b) return math.sqrt((a.x - b.x) ^ 2 + (a.y - b.y) ^ 2 + (a.z - b.z) ^ 2) end

    -- objects
    I.spawn_non_sync_object = function(bhv, model, x, y, z, setup)
        local o = sim.new_object(bhv, model)
        o.oPosX, o.oPosY, o.oPosZ = x, y, z
        sim.objects[#sim.objects + 1] = o
        sim:event("objeto criado: comportamento %s, modelo %s", sim:name_of("id_bhv", bhv), sim:name_of("E_MODEL_", model))
        if setup then sim:_call("setup do spawn", setup, o) end
        return o
    end
    I.spawn_sync_object = I.spawn_non_sync_object
    I.obj_mark_for_deletion = function(o) if o then o.activeFlags = ACTIVE_FLAG_DEACTIVATED end end
    I.obj_has_behavior_id = function(o, bhv) return (o and meta[o].bhv == bhv) and 1 or 0 end
    I.get_id_from_behavior = function() return 0 end
    I.obj_count_objects_with_behavior_id = function(bhv) return #each(bhv) end
    I.obj_get_first_with_behavior_id = function(bhv) return each(bhv)[1] end
    I.obj_get_nearest_object_with_behavior_id = function(from, bhv)
        local best, bd
        for _, o in ipairs(each(bhv)) do
            if o ~= from then local d = dist2(o, from); if not bd or d < bd then best, bd = o, d end end
        end
        return best
    end
    I.obj_get_next_with_same_behavior_id = function(o)
        local list = each(meta[o].bhv)
        for i, x in ipairs(list) do if x == o then return list[i + 1] end end
    end
    I.dist_between_objects = function(a, b) return math.sqrt(dist2(a, b)) end
    I.obj_scale_xyz = function(o, x, y, z) o.header.gfx.scale.x, o.header.gfx.scale.y, o.header.gfx.scale.z = x, y, z end
    I.obj_set_model_extended = function(o, model) meta[o].model = model end
    I.obj_scale = function(o, s) o.header.gfx.scale.x, o.header.gfx.scale.y, o.header.gfx.scale.z = s, s, s end

    -- models from the mod's actors/ folder: the game compiles actors/<x>/geo.inc.c
    -- into <name>.bin; an unknown name gives the error model
    I.smlua_model_util_get_id = function(name)
        local base = sim.mod_folder .. "/actors/"
        local f = io.open(base .. name .. ".bin", "rb")
        if not f then
            f = io.open(base .. name:gsub("_geo$", "") .. "/geo.inc.c", "r")
            if f and not f:read("a"):find("GeoLayout%s+" .. name .. "%s*%[") then f:close(); f = nil end
        end
        if not f then
            sim:error(("smlua_model_util_get_id: '%s' nao existe em actors/ (o jogo usa o modelo de erro)"):format(name))
            return E_MODEL_ERROR_MODEL
        end
        f:close()
        sim.custom_models = sim.custom_models or {}
        for i, known in ipairs(sim.custom_models) do if known == name then return E_MODEL_MAX + i - 1 end end
        local id = E_MODEL_MAX + #sim.custom_models
        sim.custom_models[#sim.custom_models + 1] = name
        return id
    end

    -- display lists: only the game's ones listed here, as their command codes
    -- (from the game's actors/*/model.inc.c); edits are recorded in sim.gfx_set
    local VANILLA_DL = {
        sparkles_animation_seg4_dl_04035288 = { 0xD9, 0xFC, 0xFB, 0xD7, 0xF5, 0xE6, 0xF3, 0xF5, 0xF2, 0x01, 0x06, 0xD7, 0xD9, 0xFC, 0xFB },
        star_seg3_dl_0302B7B0 = { 0xDC, 0xDC, 0x01, 0x06 }, star_seg3_dl_0302B9C0 = { 0xFD, 0xE6, 0xF3, 0xDC, 0xDC, 0x01, 0x06 },
        sparkles_seg4_dl_0402A490 = { 0xFC, 0xD7, 0xF5, 0xE6, 0xF3, 0xF5, 0xF2, 0x01, 0x06, 0xD7, 0xFC },
    }
    sim.gfx, sim.gfx_set = {}, {}
    I.gfx_get_from_name = function(name)
        local ops = VANILLA_DL[name]
        if not ops then   -- a display list of the mod's own actors
            for f in io.popen('ls "' .. sim.mod_folder .. '"/actors/*/model.inc.c 2>/dev/null'):lines() do
                if io.open(f):read("a"):find("Gfx%s+" .. name .. "%s*%[") then ops = { 0 } end
            end
        end
        if not ops then return nil end
        if not sim.gfx[name] then
            sim.gfx[name] = {}
            for i, op in ipairs(ops) do
                local c = sim.new_cobject("LOT_GFX")
                meta[c].op, meta[c].dl, meta[c].i = op, name, i
                sim.gfx[name][i] = c
            end
        end
        return sim.gfx[name][1]
    end
    I.gfx_parse = function(cmd, fn)
        local m = meta[cmd]
        for i = m.i, #sim.gfx[m.dl] do
            local c = sim.gfx[m.dl][i]
            if sim:_call("gfx_parse", fn, c, meta[c].op) == true then return end
        end
    end
    I.obj_init_animation = function(o, i) meta[o].anim = i end
    I.cur_obj_init_animation = function() end
    I.define_custom_obj_fields = function(t)
        if not sim.loading then sim:error("define_custom_obj_fields() can only be called on load.") return end
        for k in pairs(t) do sim.custom_obj_fields[k] = true end
    end
    I.find_floor_height = function(x, y, z) return sim.floor(x, z, y) end
    I.collision_find_surface_on_ray = function(sx, sy, sz, dx, dy, dz)
        return sim.new_cobject("LOT_RAYINTERSECTIONINFO", { hitPos = sim.new_cobject("LOT_VEC3F", { x = sx + dx, y = sy + dy, z = sz + dz }) })
    end

    -- Mario
    I.set_mario_action = function(m, action, arg)
        if m.action ~= action then sim:event("Mario: acao %s -> %s", sim:action_name(m.action), sim:action_name(action)) end
        m.prevAction = m.action
        m.action, m.actionArg, m.actionState, m.actionTimer = action, arg, 0, 0
        sim:_fire(HOOK_ON_SET_MARIO_ACTION, m)   -- as in mario.c, after the action is set
        return 1
    end
    I.set_character_animation = function(m, a) meta[m].anim = a; return 0 end
    I.set_mario_animation = I.set_character_animation
    I.is_anim_at_end = function(m) return (sim.frame_n % 10 == 0) and 1 or 0 end
    I.mario_set_forward_vel = function(m, v) m.forwardVel = v end
    I.perform_air_step = function(m)
        m.vel.y = m.vel.y - 4
        m.pos.x, m.pos.y, m.pos.z = m.pos.x + m.vel.x, m.pos.y + m.vel.y, m.pos.z + m.vel.z
        local fy = sim.floor(m.pos.x, m.pos.z, m.pos.y)
        if m.pos.y <= fy then m.pos.y = fy; return AIR_STEP_LANDED end
        return AIR_STEP_NONE or 0
    end
    I.stop_and_set_height_to_floor = function(m) m.pos.y = sim.floor(m.pos.x, m.pos.z, m.pos.y) end
    I.play_character_sound = function(m, s) sim:event("som do personagem %s", sim:name_of("CHAR_SOUND_", s)) end
    I.play_sound = function(s) sim:event("som %s", sim:name_of("SOUND_", s)) end
    I.play_mario_landing_sound = function() sim:event("som de aterrissagem") end
    I.allocate_mario_action = function(flags)
        sim.next_action = sim.next_action + 1
        return (trunc(flags) & ~0x1FF) | (0x100 + sim.next_action)
    end

    -- dialogs and text
    I.create_dialog_box = function(id)
        if sim.dialog ~= nil then return end
        local res = sim:_fire(HOOK_ON_DIALOG, id)
        for i = 1, res.n do
            if res[i] == false then sim:event("caixa de texto %d bloqueada por HOOK_ON_DIALOG", id) return end
        end
        sim.dialog = { id = id, opened = sim.frame_n }
        sim:event("caixa de texto aberta: %d %s", id, sim.dialog_texts[id] and ("\"" .. sim.dialog_texts[id]:gsub("\n", " / ") .. "\"") or "(texto do jogo)")
    end
    I.create_dialog_box_with_response = I.create_dialog_box
    I.get_dialog_id = function() return sim.dialog and sim.dialog.id or DIALOG_NONE end
    I.smlua_text_utils_allocate_dialog = function()
        sim.next_dialog = (sim.next_dialog or DIALOG_COUNT or 170) + 1
        return sim.next_dialog - 1
    end
    I.smlua_text_utils_dialog_replace = function(id, _, lines, _, _, str) sim.dialog_texts[id] = str end
    I.smlua_text_utils_dialog_restore = function(id) sim.dialog_texts[id] = nil end
    I.smlua_text_utils_get_language = function() return sim.language end
    I.djui_chat_message_create = function(s) sim:event("chat: %s", s) end
    -- only recorded: the warp itself (fade, level load) is the game's
    I.level_trigger_warp = function(m, op)
        sim.trigger_warps = sim.trigger_warps or {}
        table.insert(sim.trigger_warps, op)
        sim:event("warp pedido: %s", sim:name_of("WARP_OP_", op))
        return 0
    end
    I.djui_popup_create = function(s) sim:event("popup: %s", s) end
    I.log_to_console = function(s) sim:event("console: %s", tostring(s)) end

    -- camera and HUD
    I.camera_freeze = function()
        if not sim.cam_ready then
            sim:error("camera_freeze no 1o quadro da fase: o jogo ainda nao montou a camera (init_camera roda no fim do quadro e fica parado enquanto ela estiver congelada); ao soltar, a camera pula")
        end
        if not sim.cam_frozen then sim:event("camera congelada (cena)"); sim.froze_at = sim.frame_n end
        sim.cam_frozen = true
    end
    I.camera_unfreeze = function() if sim.cam_frozen then sim:event("camera do jogo de volta") end sim.cam_frozen = false end
    I.camera_is_frozen = function() return sim.cam_frozen end
    I.hud_hide = function() if sim.hud then sim:event("HUD escondido") end sim.hud = false end
    I.hud_show = function() if not sim.hud then sim:event("HUD de volta") end sim.hud = true end
    I.hud_is_hidden = function() return not sim.hud end
    I.disable_time_stop = function() end
    I.enable_time_stop = function() end

    -- save / storage
    I.get_current_save_file_num = function() return sim.save_slot end
    I.save_file_get_star_flags = function(file, course) return sim.stars[file .. ":" .. course] or 0 end
    local function store(k, v)
        if type(k) ~= "string" or #k > 32 or k:find("[^%w_ ]") then
            sim:error(("mod_storage: invalid key '%s' (letters, digits, _ and space; max 32)"):format(tostring(k)))
            return false
        end
        sim.storage[k] = v
        return true
    end
    I.mod_storage_save = function(k, v) return store(k, v) end
    I.mod_storage_save_bool = function(k, v) return store(k, v and "true" or "false") end
    I.mod_storage_save_number = function(k, v) return store(k, tostring(v)) end
    I.mod_storage_load = function(k) return sim.storage[k] end
    I.mod_storage_load_bool = function(k) return sim.storage[k] == "true" end
    I.mod_storage_load_number = function(k) return tonumber(sim.storage[k]) or 0 end
    I.mod_storage_exists = function(k) return sim.storage[k] ~= nil end
    I.mod_storage_remove = function(k) sim.storage[k] = nil return true end

    -- levels
    I.level_register = function(entry, course, full, short)
        sim.next_level = sim.next_level + 1
        local lvl = sim.next_level
        sim.custom_levels[lvl] = sim.new_cobject("LOT_CUSTOMLEVELINFO", { levelNum = lvl, fullName = full, shortName = short, scriptEntryName = entry, courseNum = course })
        return lvl
    end
    I.smlua_level_util_get_info = function(lvl) return sim.custom_levels[lvl] end
    I.warp_to_level = function(lvl, area, act) sim.pending_warp = { level = lvl, area = area } return true end
    I.warp_to_warpnode = I.warp_to_level
    I.network_is_server = function() return true end
    I.network_player_connected_count = function() return 1 end
    return I
end

------------------------------------------------------------------------
-- hooks
------------------------------------------------------------------------
function Sim:_call(what, fn, ...)
    local ok, a, b, c = xpcall(fn, function(e) return { e = e, tb = debug.traceback("", 2) } end, ...)
    if not ok then
        local msg = type(a) == "table" and tostring(a.e) or tostring(a)
        local where = msg:match("^([^:]+:%d+):") or "?"
        self:error("erro de Lua em " .. what .. ": " .. msg, where)
        return nil
    end
    return a, b, c
end

function Sim:_fire(hook, ...)
    local out = { n = 0 }
    for _, f in ipairs(self.hooks[hook] or {}) do
        out.n = out.n + 1
        out[out.n] = self:_call(self:name_of("HOOK_", hook), f, ...)
    end
    return out
end

function Sim:_handwritten()
    local sim = self
    local H = {}
    H.hook_event = function(hook, fn)
        if math.type(hook) ~= "integer" or not sim:name_of("HOOK_", hook, true) then sim:error("Hook Type: " .. tostring(hook) .. " exceeded maximum or invalid") return end
        if type(fn) ~= "function" then sim:error("Tried to hook undefined function to '" .. sim:name_of("HOOK_", hook) .. "'") return end
        sim.hooks[hook] = sim.hooks[hook] or {}
        table.insert(sim.hooks[hook], fn)
    end
    H.hook_mario_action = function(action, t, interaction)
        if math.type(action) ~= "integer" then sim:error("hook_mario_action: action must be an integer") return end
        local ef = type(t) == "function" and t or (type(t) == "table" and t.every_frame)
        if type(ef) ~= "function" then sim:error("hook_mario_action: no every_frame function") return end
        sim.actions[action] = t
    end
    H.hook_behavior = function(id, list, replace, init, loop, name)
        if not sim.loading then sim:error("hook_behavior() can only be called on load.") return end
        if id ~= nil and math.type(id) ~= "integer" then sim:error("Hook behavior: tried to override invalid behavior id") return end
        if type(replace) ~= "boolean" then sim:error("Hook behavior: could not convert replaceBehavior to boolean") return end
        if init ~= nil and type(init) ~= "function" then sim:error("Hook behavior: invalid type passed for argument initFunction") return end
        if loop ~= nil and type(loop) ~= "function" then sim:error("Hook behavior: invalid type passed for argument loopFunction") return end
        if id == nil then
            sim.next_custom_bhv = sim.next_custom_bhv + 1
            id = sim.next_custom_bhv
            replace = true
        end
        sim.bhv_hooks[id] = sim.bhv_hooks[id] or {}
        table.insert(sim.bhv_hooks[id], { init = init, loop = loop, replace = replace, list = list })
        return id
    end
    H.hook_chat_command = function(cmd, desc, fn)
        sim.chat_commands = sim.chat_commands or {}
        sim.chat_commands[cmd] = fn
    end
    H.hook_on_sync_table_change = function() end
    for _, n in ipairs({ "hook_mod_menu_text", "hook_mod_menu_button", "hook_mod_menu_checkbox", "hook_mod_menu_slider", "hook_mod_menu_inputbox" }) do
        H[n] = function() return 0 end
    end
    H.network_send = function() end
    H.network_send_to = function() end
    H.network_init_object = function() end
    H.network_send_object = function() end
    H.table_copy = function(t) local r = {} for k, v in pairs(t) do r[k] = v end return r end
    H.table_deepcopy = function(t) local function c(x) if type(x) ~= "table" then return x end local r = {} for k, v in pairs(x) do r[k] = c(v) end return r end return c(t) end
    H.log_to_console = function(s) sim:event("console: %s", tostring(s)) end
    -- smlua_functions.c: one value per %-specifier, else the call is skipped
    H.gfx_set_command = function(cmd, command, ...)
        if sim.lot_of(cmd) ~= "LOT_GFX" then sim:error("gfx_set_command: Failed to convert parameter 1") return end
        if type(command) ~= "string" then sim:error("gfx_set_command: Failed to convert parameter 2") return end
        local want, got = select(2, command:gsub("%%", "")), select("#", ...)
        if want ~= got then
            sim:error(('gfx_set_command: Command "%s": Invalid number of command parameters: Expected %d, provided %d'):format(command, want, got))
            return
        end
        local args = { ... }
        local n = 0
        local text = command:gsub("%%%a", function() n = n + 1; return type(args[n]) == "number" and tostring(math.floor(args[n])) or tostring((sim.meta[args[n]] or {}).dl) end)
        local m = sim.meta[cmd]
        sim.gfx_set[#sim.gfx_set + 1] = { dl = m.dl, i = m.i, op = m.op, text = text }
        sim:event("display list %s[%d] = %s", tostring(m.dl), m.i, text)
    end
    H.collision_find_surface_on_ray = function(sx, sy, sz, dx, dy, dz)
        local hit = sim.ray and sim.ray(sx, sy, sz, dx, dy, dz)
        return sim.new_cobject("LOT_RAYINTERSECTIONINFO", {
            hitPos = sim.new_cobject("LOT_VEC3F", hit or { x = sx + dx, y = sy + dy, z = sz + dz }),
            surface = hit and sim.new_cobject("LOT_SURFACE") or nil })
    end
    return H
end

------------------------------------------------------------------------
-- names, for readable logs
------------------------------------------------------------------------
function Sim:name_of(prefix, v, strict)
    self._names = self._names or {}
    local cache = self._names[prefix]
    if not cache then
        cache = {}
        for k, x in pairs(self.base) do
            if type(k) == "string" and k:sub(1, #prefix) == prefix and math.type(x) == "integer" and cache[x] == nil then cache[x] = k end
        end
        self._names[prefix] = cache
    end
    if strict then return cache[v] end
    return cache[v] or tostring(v)
end
function Sim:action_name(a)
    for k, v in pairs(self.mod_env or {}) do if v == a and type(k) == "string" and k:sub(1, 4) == "ACT_" then return k end end
    return self:name_of("ACT_", a)
end

------------------------------------------------------------------------
-- loading a mod, as the game does
------------------------------------------------------------------------
function Sim:load_mod(folder)
    folder = folder:gsub("[/\\]$", "")
    self.mod_folder = folder
    -- the shared environment: Lua, the API, the constants, the globals
    local base = {}
    for k, v in pairs(_G) do base[k] = v end
    base._G = base
    self.base = base
    base.get_time = function() return os.time() end
    for k, v in pairs(self.globals) do base[k] = v end
    local impls, hand = self:_impls(), self:_handwritten()
    for name, spec in pairs(self.api.funcs) do base[name] = self:_wrap(name, spec, impls[name]) end
    for name, f in pairs(hand) do base[name] = f end
    for name, f in pairs(impls) do if base[name] == nil then base[name] = f end end
    -- the constants file also defines helper functions (table_copy users, sync
    -- tables...): they must see the mod's world, like in the game
    loadfile(here .. "constantes_" .. self.version .. ".lua", "t", base)()
    for k, v in pairs(self.globals) do base[k] = v end

    -- header (mod.c reads the -- lines at the top of main.lua)
    local main = folder .. "/main.lua"
    local fh = io.open(main, "r")
    if not fh then self:error("main.lua nao encontrado em " .. folder, folder) return false end
    local header = {}
    for line in fh:lines() do
        if line:sub(1, 2) ~= "--" then break end
        local k, v = line:match("^%-%-%s*([%w%-]+):%s*(.*)$")
        if k and header[k] == nil then header[k] = v end
    end
    fh:close()
    self.header = header
    if not header.name or header.name == "" then self:error("cabecalho sem '-- name:' (o mod aparece sem nome)", main) end
    if header.description and #header.description > 800 then self:error("descricao com mais de 800 letras: o jogo corta", main) end
    if header.incompatible and header.incompatible ~= "" then
        print("  aviso: o mod se declara incompativel com: " .. header.incompatible .. " (fica cinza se um desses estiver ligado)")
    end

    -- scripts: main.lua and the other .lua files of the folder, alphabetically
    local files = {}
    local p = io.popen('ls -1 "' .. folder .. '"')
    for f in p:lines() do if f:match("%.lua$") then files[#files + 1] = f end end
    p:close()
    table.sort(files)
    self.mod_sources = {}
    local env = setmetatable({}, { __index = base })
    self.mod_env = env
    local loaded = {}
    env.require = function(name)
        if loaded[name] ~= nil then return loaded[name] end
        local path = folder .. "/" .. name:gsub("%.", "/") .. ".lua"
        self.mod_sources["@" .. path] = true
        local chunk, err = loadfile(path, "t", env)
        if not chunk then self:error("require('" .. name .. "'): " .. tostring(err)) return nil end
        loaded[name] = chunk() or true
        return loaded[name]
    end
    self.loading = true
    local ok_all = true
    for _, f in ipairs(files) do
        local path = folder .. "/" .. f
        self.mod_sources["@" .. path] = true
        local chunk, err = loadfile(path, "t", env)
        if not chunk then
            self:error("erro de sintaxe: " .. err, path)
            ok_all = false
        else
            local before = #self.errors
            self:_call("carregamento de " .. f, chunk)
            if #self.errors > before then ok_all = false end
        end
    end
    self.loading = false
    print(string.format("mod carregado: %s (%d arquivo(s) .lua)", header.name or folder, #files))
    return ok_all
end

------------------------------------------------------------------------
-- the world over time
------------------------------------------------------------------------
-- a few game actions, enough for spawns to end and dialogs to show
function Sim:_vanilla_action(m)
    local a = m.action
    m.actionTimer = m.actionTimer + 1
    if a == ACT_WARP_DOOR_SPAWN then
        if m.actionTimer > 30 then
            if self.never_entered_castle and self.level == LEVEL_CASTLE then
                self.never_entered_castle = false
                self.base.set_mario_action(m, ACT_READING_AUTOMATIC_DIALOG, self.globals.gBehaviorValues.dialogs.CastleEnterDialog)
            else
                self.base.set_mario_action(m, ACT_IDLE, 0)
            end
        end
    elseif (a & ACT_FLAG_AIR) ~= 0 then
        m.vel.y = math.max(m.vel.y - 4, -75)
        m.pos.y = m.pos.y + m.vel.y
        local fy = self.floor(m.pos.x, m.pos.z, m.pos.y)
        if m.pos.y <= fy then
            m.pos.y, m.vel.y = fy, 0
            self.base.set_mario_action(m, ACT_IDLE, 0)
        end
    elseif a == ACT_READING_AUTOMATIC_DIALOG then
        if m.actionTimer == 1 then self.base.create_dialog_box(m.actionArg) end
        if m.actionTimer > 2 and self.dialog == nil then self.base.set_mario_action(m, ACT_IDLE, 0) end
    end
end

-- a few game behaviors: those that end by themselves or fall to the floor
function Sim:_vanilla_behavior(o, m)
    local b = self.base
    if m.bhv == b.id_bhvSparkle or m.bhv == b.id_bhvCoinSparkles or m.bhv == b.id_bhvSparkleSpawn then
        if m.age >= 9 then o.activeFlags = ACTIVE_FLAG_DEACTIVATED end
    elseif m.bhv == b.id_bhvCloud and o.oAction == CLOUD_ACT_UNLOAD then
        o.activeFlags = ACTIVE_FLAG_DEACTIVATED
    elseif m.bhv == b.id_bhvBobombBuddy or m.bhv == b.id_bhvBobombBuddyOpensCannon or m.bhv == b.id_bhvBobomb then
        o.oPosY = self.floor(o.oPosX, o.oPosZ, o.oPosY)   -- object_step with gravity
    end
end

function Sim:frame()
    local b = self.base
    local m = self.marios[0]
    self:_fire(HOOK_BEFORE_MARIO_UPDATE, m)
    local hooked = self.actions[m.action]
    if hooked then
        local ef = type(hooked) == "function" and hooked or hooked.every_frame
        self:_call("acao " .. self:action_name(m.action), ef, m)
        m.actionTimer = m.actionTimer + 1
    else
        self:_vanilla_action(m)
    end
    self:_fire(HOOK_MARIO_UPDATE, m)
    m.marioObj.oPosX, m.marioObj.oPosY, m.marioObj.oPosZ = m.pos.x, m.pos.y, m.pos.z
    -- objects
    local list = {}
    for _, o in ipairs(self.objects) do list[#list + 1] = o end
    for _, o in ipairs(list) do
        local om = self.meta[o]
        if o.activeFlags ~= ACTIVE_FLAG_DEACTIVATED then
            local hooksFor = self.bhv_hooks[om.bhv] or {}
            local replaced = false
            for _, h in ipairs(hooksFor) do if h.replace then replaced = true end end
            if om.age == 0 then
                for _, h in ipairs(hooksFor) do if h.init then self:_call("init de comportamento", h.init, o) end end
            end
            if not replaced then self:_vanilla_behavior(o, om) end
            for _, h in ipairs(hooksFor) do if h.loop then self:_call("loop de comportamento", h.loop, o) end end
            om.age = om.age + 1
        end
    end
    -- update_camera(): skipped while frozen, and with it the area's camera setup
    if not self.cam_frozen then self.cam_ready = true end
    self:_fire(HOOK_UPDATE)
    -- deleted objects leave the list at the end of the frame
    local keep = {}
    for _, o in ipairs(self.objects) do
        if o.activeFlags ~= ACTIVE_FLAG_DEACTIVATED then keep[#keep + 1] = o else self.meta[o].freed = true end
    end
    self.objects = keep
    -- the player answers text boxes
    if self.dialog and self.auto_a and self.frame_n - self.dialog.opened >= self.auto_a then
        self:event("jogador fecha a caixa de texto %d", self.dialog.id)
        self.dialog = nil
    end
    if self.pending_warp then
        local w = self.pending_warp
        self.pending_warp = nil
        self:warp(w.level, { action = ACT_SPAWN_NO_SPIN_AIRBORNE, area = w.area })
    end
    self.frame_n = self.frame_n + 1
end

function Sim:run(n, stop)
    for i = 1, n do
        self:frame()
        if stop and stop(self) then return i end
    end
    return nil
end

-- go to a level: the old objects go, Mario arrives with opts.action at
-- opts.pos, opts.objects are placed, and the hooks fire in the game's order
function Sim:warp(level, opts)
    opts = opts or {}
    local m = self.marios[0]
    for _, o in ipairs(self.objects) do self.meta[o].freed = true end
    self.objects = {}
    self.dialog = nil
    self:event("=== fase %s ===", self:level_name(level))
    self.level, self.area = level, opts.area or 1
    local np = self.netplayers[0]
    local nm = self.meta[np].store
    nm.currLevelNum, nm.currAreaIndex, nm.currActNum = level, self.area, opts.act or 1
    local p = opts.pos or { x = 0, y = 0, z = 0 }
    m.pos.x, m.pos.y, m.pos.z = p.x, p.y, p.z
    m.vel.x, m.vel.y, m.vel.z = 0, 0, 0
    m.faceAngle.y = opts.yaw or 0
    m.action, m.actionArg, m.actionTimer = opts.action or ACT_IDLE, opts.actionArg or 0, 0
    for _, spec in ipairs(opts.objects or {}) do
        local o = self.new_object(spec.bhv, spec.model or 0)
        o.oPosX, o.oPosY, o.oPosZ = spec.x, spec.y, spec.z
        for k, v in pairs(spec.fields or {}) do o[k] = v end
        self.objects[#self.objects + 1] = o
        if spec.ref then spec.ref(o) end
    end
    self.cam_ready = false   -- the game sets up the area's camera at the end of the 1st frame
    self:_fire(HOOK_ON_LEVEL_INIT)
    self:_fire(HOOK_ON_WARP)
    -- network.c: the area counts as loaded LOADING_LEVEL_THRESHOLD (10) frames in
    for _ = 1, (opts.sync_delay or 10) do self:frame() end
    self:_fire(HOOK_ON_SYNC_VALID)
end

function Sim:level_name(l)
    if self.custom_levels[l] then return self.custom_levels[l].fullName .. " (fase de mod)" end
    return self:name_of("LEVEL_", l)
end

------------------------------------------------------------------------
-- checks for scenarios
------------------------------------------------------------------------
function Sim:check(cond, msg)
    if cond then
        print("  ok   " .. msg)
    else
        print("  FALHOU " .. msg)
        self.failed = (self.failed or 0) + 1
    end
    return cond
end

-- the current save slot gets star 1 of a course (COURSE_BOB, ...)
function Sim:give_star(course)
    self.stars[(self.save_slot - 1) .. ":" .. (course - 1)] = 1
    self:event("estrela do curso %d no save %d", course, self.save_slot)
end

function Sim:count_objects(model)
    local n = 0
    for _, o in ipairs(self.objects) do if o.activeFlags ~= ACTIVE_FLAG_DEACTIVATED and (model == nil or self.meta[o].model == model) then n = n + 1 end end
    return n
end

function Sim:mario_visible()
    return (self.marios[0].marioObj.header.gfx.node.flags & GRAPH_RENDER_ACTIVE) ~= 0
end

function Sim:summary()
    print("")
    print(string.format("resultado: %d erro(s) da API/Lua, %d verificacao(oes) falhou(aram)", #self.errors, self.failed or 0))
    local un = {}
    for k, n in pairs(self.unsimulated) do un[#un + 1] = k end
    table.sort(un)
    if #un > 0 then
        print("funcoes so conferidas (argumentos certos, efeito nao simulado): " .. table.concat(un, ", "))
    end
    return #self.errors == 0 and (self.failed or 0) == 0
end

return Sim
