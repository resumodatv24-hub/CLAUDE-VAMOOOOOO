-- Câmera atrás do carro na corrida e câmera fixa na garagem do menu.
local Cam = { target = nil, garage = nil }
local camera = workspace.CurrentCamera
local DIST, HEIGHT, AHEAD = 17, 7.5, 14

local params = RaycastParams.new()
params.FilterType = Enum.RaycastFilterType.Exclude
local pos, look, lastTarget

function Cam.update(dt)
	if camera.CameraType ~= Enum.CameraType.Scriptable then
		camera.CameraType = Enum.CameraType.Scriptable
	end
	local view = camera.ViewportSize
	local portrait = view.X < view.Y

	if not Cam.target then
		camera.FieldOfView = portrait and 75 or 50
		if Cam.garage then
			-- no retrato o painel cobre a parte de baixo; na paisagem, a esquerda
			local at = Cam.garage + (portrait and Vector3.new(0, -7, 0) or Vector3.new(-6, 0, 0))
			camera.CFrame = CFrame.lookAt(at + Vector3.new(0, 7, 21), at)
		end
		lastTarget = nil
		return
	end

	local body = Cam.target
	local cf = body.CFrame
	local speed = body.AssemblyLinearVelocity.Magnitude
	local flat = Vector3.new(cf.LookVector.X, 0, cf.LookVector.Z)
	flat = flat.Magnitude > 0.1 and flat.Unit or Vector3.zAxis
	if lastTarget ~= body or (pos - cf.Position).Magnitude > 90 then
		lastTarget, pos, look = body, cf.Position, flat -- começou a corrida ou reapareceu: corta direto
	end
	look = look:Lerp(flat, 1 - math.exp(-6 * dt))
	pos = pos:Lerp(cf.Position, 1 - math.exp(-22 * dt))

	local from = pos + Vector3.new(0, 3, 0)
	local want = pos - look.Unit * (DIST + speed * 0.045) + Vector3.new(0, HEIGHT, 0)
	params.FilterDescendantsInstances = { workspace.Cars }
	local hit = workspace:Raycast(from, want - from, params)
	if hit then
		want = from + (hit.Position - from) * 0.9
	end
	camera.CFrame = CFrame.lookAt(want, pos + look.Unit * AHEAD + Vector3.new(0, 1.5, 0))
	camera.FieldOfView = (portrait and 88 or 68) + math.min(speed, 140) * 0.06
end

return Cam
