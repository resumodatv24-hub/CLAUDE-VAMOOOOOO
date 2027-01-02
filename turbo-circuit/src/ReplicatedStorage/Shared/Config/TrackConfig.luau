-- points: pontos de controle { x, z, altura, largura } em ordem; o primeiro é a linha de largada/chegada.
-- Frações (0 a 1) são posições ao longo da volta. slow = { fração, desvio lateral }; stands = { fração, lado }.
return {
	{
		id = "CoastlineCity", nome = "Coastline City", desc = "Orla ensolarada, ponte sobre a marina e retas para o nitro.",
		origin = Vector3.new(0, 0, 0), clock = 14, color = Color3.fromRGB(60, 190, 230),
		road = Color3.fromRGB(85, 88, 96), walls = { Color3.fromRGB(245, 245, 245), Color3.fromRGB(40, 140, 220) },
		points = {
			{ 0, 330, 0, 46 }, { 180, 330, 0, 46 }, { 360, 310, 0, 46 }, { 480, 210, 0, 46 }, { 480, 70, 0, 46 },
			{ 370, -20, 0, 46 }, { 330, -140, 4, 46 }, { 400, -260, 12, 42 }, { 340, -390, 14, 42 }, { 160, -420, 10, 42 },
			{ 0, -360, 2, 46 }, { -90, -230, 0, 46 }, { -230, -160, 0, 46 }, { -390, -220, 0, 46 }, { -520, -130, 0, 46 },
			{ -530, 40, 0, 46 }, { -440, 150, 0, 46 }, { -450, 265, 0, 46 }, { -320, 345, 0, 46 }, { -150, 330, 0, 46 },
		},
		slow = { { 0.18, 12 }, { 0.52, -12 }, { 0.74, 11 } }, slowColor = Color3.fromRGB(225, 205, 150),
		stands = { { 0.03, 1 }, { 0.6, -1 } },
	},
	{
		id = "RedMesaDesert", nome = "Red Mesa Desert", desc = "Cânion estreito e técnico, túnel e uma reta enorme.",
		origin = Vector3.new(2000, 0, 0), clock = 16.5, color = Color3.fromRGB(230, 120, 50),
		road = Color3.fromRGB(110, 84, 70), walls = { Color3.fromRGB(235, 200, 150), Color3.fromRGB(190, 70, 35) },
		points = {
			{ 0, 420, 0, 46 }, { 220, 420, 0, 46 }, { 440, 420, 0, 46 }, { 620, 370, 2, 46 }, { 660, 230, 8, 42 },
			{ 560, 120, 16, 38 }, { 410, 130, 22, 36 }, { 290, 220, 26, 36 }, { 160, 190, 26, 36 }, { 140, 50, 22, 34 },
			{ 230, -50, 18, 34 }, { 380, -90, 14, 34 }, { 470, -210, 10, 36 }, { 400, -340, 6, 40 }, { 230, -360, 2, 42 },
			{ 70, -280, 0, 42 }, { -70, -200, 0, 40 }, { -210, -240, 4, 40 }, { -340, -200, 8, 40 }, { -380, -60, 8, 40 },
			{ -290, 60, 6, 40 }, { -350, 180, 2, 42 }, { -450, 290, 0, 46 }, { -350, 415, 0, 46 }, { -180, 420, 0, 46 },
		},
		slow = { { 0.2, 9 }, { 0.5, -10 }, { 0.68, 10 } }, slowColor = Color3.fromRGB(225, 170, 100),
		stands = { { 0.04, 1 }, { 0.93, 1 } }, tunnel = { 0.37, 0.405 }, canyon = { 0.22, 0.45 },
	},
	{
		id = "VerdantHighlands", nome = "Verdant Highlands", desc = "Floresta, curvas em S e ponte ao lado da cachoeira.",
		origin = Vector3.new(-2000, 0, 0), clock = 11, color = Color3.fromRGB(70, 180, 90),
		road = Color3.fromRGB(92, 92, 92), walls = { Color3.fromRGB(120, 80, 50), Color3.fromRGB(235, 225, 200) },
		points = {
			{ 0, 380, 0, 46 }, { 170, 380, 0, 46 }, { 340, 345, 2, 44 }, { 410, 220, 6, 42 }, { 330, 110, 10, 42 },
			{ 330, 10, 14, 42 }, { 430, -50, 18, 42 }, { 470, -180, 22, 42 }, { 370, -290, 22, 42 }, { 240, -270, 18, 40 },
			{ 120, -335, 14, 40 }, { -20, -290, 10, 40 }, { -80, -170, 8, 40 }, { -190, -130, 6, 40 }, { -290, -205, 6, 42 },
			{ -420, -260, 6, 42 }, { -530, -140, 4, 44 }, { -460, -20, 2, 44 }, { -500, 120, 0, 44 }, { -460, 270, 0, 46 },
			{ -320, 365, 0, 46 }, { -160, 380, 0, 46 },
		},
		slow = { { 0.15, -11 }, { 0.44, 10 }, { 0.72, -11 } }, slowColor = Color3.fromRGB(95, 65, 40),
		stands = { { 0.03, 1 }, { 0.8, 1 } }, bridge = { 0.42, 0.57 },
	},
}
