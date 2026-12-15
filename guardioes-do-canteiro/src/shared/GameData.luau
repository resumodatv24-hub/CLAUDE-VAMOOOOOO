-- Guardiões do Canteiro: dados do jogo (plantas, pragas e fases).
-- Tudo aqui é criação original do projeto.
local D = {}

D.TITLE = "Guardiões do Canteiro"
D.SUBTITLE = "Defenda o canteiro das pragas do Lamaçal!"
D.RESOURCE = "Orvalho"

D.TILE = 6 -- tamanho de uma casa em studs
D.ROWS = 5
D.COLS = 9
D.ORB_VALUE = 25
D.MAX_LEVEL = 5

D.PlantOrder = { "calice", "espinheira", "casco", "brotogelo", "cogumelo", "urtiga" }

D.Plants = {
	calice = {
		name = "Cálice de Orvalho",
		short = "Cálice",
		role = "Produz Orvalho",
		cost = 50,
		cooldown = 7.5,
		hp = 300,
		color = Color3.fromRGB(110, 215, 255),
		firstProduce = 6,
		produceEvery = 13,
	},
	espinheira = {
		name = "Espinheira",
		short = "Espinheira",
		role = "Atira espinhos",
		cost = 100,
		cooldown = 7.5,
		hp = 300,
		color = Color3.fromRGB(70, 170, 60),
		fireEvery = 1.4,
		damage = 20,
	},
	casco = {
		name = "Casco-de-Pedra",
		short = "Casco",
		role = "Barreira",
		cost = 50,
		cooldown = 25,
		hp = 2400,
		color = Color3.fromRGB(140, 122, 98),
	},
	brotogelo = {
		name = "Brotogelo",
		short = "Brotogelo",
		role = "Atira gelo (deixa lento)",
		cost = 175,
		cooldown = 7.5,
		hp = 300,
		color = Color3.fromRGB(150, 215, 255),
		fireEvery = 1.5,
		damage = 20,
		slowTime = 3,
		slowFactor = 0.5,
	},
	cogumelo = {
		name = "Cogumelo-Trovão",
		short = "Trovão",
		role = "Explode (uso único)",
		cost = 150,
		cooldown = 35,
		startCooldown = 15,
		hp = 99999,
		color = Color3.fromRGB(150, 80, 205),
		fuse = 1.0,
		damage = 1800,
		radiusTiles = 1.5,
	},
	urtiga = {
		name = "Urtiga-Giratória",
		short = "Urtiga",
		role = "Dano em área",
		cost = 125,
		cooldown = 10,
		hp = 400,
		color = Color3.fromRGB(215, 60, 85),
		pulseEvery = 1.0,
		damage = 30,
		radiusTiles = 1.6,
	},
}

D.Enemies = {
	lodo = { name = "Lodinho", hp = 190, speed = 1.3, dps = 50, size = 3.2 },
	pedra = { name = "Pedregulho", hp = 560, speed = 1.1, dps = 50, size = 3.4 },
	corisco = { name = "Corisco", hp = 170, speed = 3.0, dps = 40, size = 3.0 },
	rei = { name = "Rei Lamaçal", hp = 5200, speed = 0.45, dps = 250, size = 7, boss = true, summonEvery = 14 },
}

-- Cada onda é uma lista de pragas; final = true marca a onda final.
D.Levels = {
	{
		name = "Primeiros Brotos",
		plants = { "calice", "espinheira" },
		start = 150,
		sky = 8,
		firstWave = 22,
		gap = 20,
		waves = {
			{ "lodo" },
			{ "lodo", "lodo" },
			{ "lodo", "lodo" },
			{ "lodo", "lodo", "lodo" },
			{ final = true, "lodo", "lodo", "lodo", "lodo", "lodo" },
		},
	},
	{
		name = "Casca Grossa",
		plants = { "calice", "espinheira", "casco" },
		start = 150,
		sky = 8,
		firstWave = 20,
		gap = 19,
		waves = {
			{ "lodo" },
			{ "lodo", "lodo" },
			{ "pedra", "lodo" },
			{ "lodo", "lodo", "pedra" },
			{ "lodo", "pedra", "lodo", "lodo" },
			{ final = true, "pedra", "pedra", "lodo", "lodo", "lodo", "lodo", "lodo" },
		},
	},
	{
		name = "Ventania de Coriscos",
		plants = { "calice", "espinheira", "casco", "brotogelo" },
		start = 150,
		sky = 8,
		firstWave = 20,
		gap = 18,
		waves = {
			{ "lodo" },
			{ "lodo", "corisco" },
			{ "lodo", "lodo", "pedra" },
			{ "corisco", "corisco", "lodo" },
			{ "pedra", "lodo", "corisco", "lodo" },
			{ "lodo", "lodo", "pedra", "corisco", "corisco" },
			{ final = true, "pedra", "pedra", "corisco", "corisco", "corisco", "lodo", "lodo", "lodo", "lodo" },
		},
	},
	{
		name = "Maré de Lama",
		plants = { "calice", "espinheira", "casco", "brotogelo", "cogumelo" },
		start = 175,
		sky = 7.5,
		firstWave = 20,
		gap = 17,
		waves = {
			{ "lodo", "lodo" },
			{ "lodo", "corisco", "lodo" },
			{ "pedra", "lodo", "lodo", "corisco" },
			{ "pedra", "pedra", "lodo", "corisco" },
			{ "corisco", "corisco", "corisco", "lodo", "lodo" },
			{ "pedra", "pedra", "lodo", "lodo", "lodo", "corisco" },
			{ final = true, "pedra", "pedra", "pedra", "corisco", "corisco", "corisco", "lodo", "lodo", "lodo", "lodo", "lodo", "lodo" },
		},
	},
	{
		name = "O Rei do Lamaçal",
		plants = { "calice", "espinheira", "casco", "brotogelo", "cogumelo", "urtiga" },
		start = 200,
		sky = 7,
		firstWave = 20,
		gap = 17,
		waves = {
			{ "lodo", "lodo" },
			{ "lodo", "corisco", "pedra" },
			{ "pedra", "lodo", "lodo", "corisco" },
			{ "corisco", "corisco", "pedra", "lodo", "lodo" },
			{ "pedra", "pedra", "lodo", "lodo", "corisco", "corisco" },
			{ "pedra", "pedra", "pedra", "lodo", "lodo", "lodo", "corisco" },
			{ final = true, "rei", "pedra", "pedra", "corisco", "corisco", "lodo", "lodo", "lodo", "lodo", "lodo", "pedra", "corisco" },
		},
	},
}

return D
