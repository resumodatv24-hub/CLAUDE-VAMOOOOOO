-- max: studs/s | accel: studs/s² | steer: rad/s parado | grip: quão rápido o deslize lateral some
-- boost: multiplicador do nitro | density: peso nas batidas | resto: visual
return {
	{
		id = "raio", nome = "Raio GT", desc = "O mais veloz nas retas. Exige cuidado nas curvas.",
		max = 104, accel = 36, steer = 1.6, grip = 4.5, boost = 1.35, density = 0.7,
		color = Color3.fromRGB(225, 40, 45), accent = Color3.fromRGB(250, 250, 250),
		length = 10.6, width = 4.4, cabin = Vector3.new(3.4, 1.1, 3), cabinZ = 0.9, nose = 3.6, spoiler = true, wheel = 2.5,
	},
	{
		id = "vespa", nome = "Vespa RS", desc = "Gruda no asfalto e sai rápido das curvas.",
		max = 98, accel = 46, steer = 2.05, grip = 8, boost = 1.35, density = 0.6,
		color = Color3.fromRGB(250, 195, 30), accent = Color3.fromRGB(35, 35, 40),
		length = 8.6, width = 4.2, cabin = Vector3.new(3.6, 1.7, 4.2), cabinZ = 0.6, nose = 1.8, spoiler = false, wheel = 2.3,
	},
	{
		id = "tita", nome = "Titã 4x", desc = "Pesado e estável, com o nitro mais forte.",
		max = 99, accel = 40, steer = 1.8, grip = 6, boost = 1.5, density = 1.6,
		color = Color3.fromRGB(40, 110, 220), accent = Color3.fromRGB(255, 140, 30),
		length = 9.8, width = 4.8, cabin = Vector3.new(4.2, 1.9, 3.2), cabinZ = -0.6, nose = 1.6, spoiler = false, wheel = 3,
	},
}
