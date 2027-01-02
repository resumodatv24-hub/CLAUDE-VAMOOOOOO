-- Cria, congela e reposiciona os carros.
local Shared = game:GetService("ReplicatedStorage").Shared
local CarBuilder = require(Shared.Modules.CarBuilder)
local TrackMath = require(Shared.Modules.TrackMath)
local GameConfig = require(Shared.Config.GameConfig)

local V = {}

function V.setDensity(entry, density)
	local body = entry.body
	body.CustomPhysicalProperties = PhysicalProperties.new(density, 0, 0.1, 100, 1)
	body.Hover.Force = Vector3.yAxis * body.Mass * workspace.Gravity
end

function V.spawn(entry, cf)
	local model = CarBuilder.build(entry.cfg, entry.color)
	local body = model.PrimaryPart
	model.Name = "Carro" .. entry.id
	model:SetAttribute("Nome", entry.name)
	model:SetAttribute("CarId", entry.cfg.id)
	model:SetAttribute("Owner", entry.player and entry.player.UserId or 0)
	model:SetAttribute("Coins", 0)
	local att = Instance.new("Attachment")
	att.Parent = body
	local hover = Instance.new("VectorForce") -- anula a gravidade do motor; ver CarPhysics
	hover.Name, hover.Attachment0 = "Hover", att
	hover.RelativeTo, hover.ApplyAtCenterOfMass = Enum.ActuatorRelativeTo.World, true
	hover.Parent = body
	entry.model, entry.body = model, body
	V.setDensity(entry, entry.cfg.density)
	body.Anchored = true
	model:PivotTo(cf)
	model.Parent = workspace.Cars
end

function V.freeze(entry, frozen)
	local body = entry.body
	if frozen then
		entry.saved = body.AssemblyLinearVelocity
		body.Anchored = true
	else
		body.Anchored = false
		V.updateOwner(entry)
		body.AssemblyLinearVelocity = entry.saved or Vector3.zero
		entry.saved = nil
	end
end

-- o jogador simula o próprio carro; bots e piloto automático ficam no servidor
function V.updateOwner(entry)
	entry.model:SetAttribute("Auto", entry.auto)
	if not entry.body.Anchored then
		entry.body:SetNetworkOwner(not entry.auto and entry.player or nil)
	end
end

-- volta ao último checkpoint válido
function V.respawn(entry, path)
	local s = path.cps[entry.st.next - 1]
	local cf = TrackMath.at(path, s, (entry.id - 2.5) * 6, GameConfig.RideHeight)
	local body = entry.body
	body:SetNetworkOwner(nil)
	body.AssemblyLinearVelocity, body.AssemblyAngularVelocity = Vector3.zero, Vector3.zero
	entry.model:PivotTo(cf)
	entry.st.s, entry.hint = s, nil
	entry.offTime, entry.respawnedAt = 0, os.clock()
	task.delay(0.15, function()
		if entry.model.Parent then
			V.updateOwner(entry)
		end
	end)
end

return V
