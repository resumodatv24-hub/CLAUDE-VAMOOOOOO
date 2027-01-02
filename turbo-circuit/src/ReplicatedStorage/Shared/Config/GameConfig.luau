-- Regras gerais. Mexa aqui para ajustar o jogo.
return {
	Nome = "Turbo Circuit Grand Prix",
	Laps = 3,
	Bots = 3,
	Checkpoints = 12, -- por volta (o último é a linha de chegada)
	SampleSpacing = 18, -- studs entre pontos do traçado
	LoadTime = 1.5, -- espera a pista chegar ao cliente antes do 3, 2, 1
	LogicRate = 1 / 20,
	HudRate = 1 / 8,

	RideHeight = 2, -- altura do centro do carro até o asfalto
	Gravity = 150,
	Brake = 85,
	Coast = 14,
	ReverseSpeed = 28,
	SlowFactor = 0.5, -- poça, areia e lama

	CoinBonus = 0.004, -- velocidade máxima extra por ficha
	CoinMax = 10,
	CoinRespawn = 12,
	BoxRespawn = 6,

	TestAutopilot = false, -- testes: o carro do jogador também é dirigido pela IA

	-- speed: fração da velocidade máxima; corner: fração da velocidade ideal de curva
	Difficulty = {
		{ id = "facil", nome = "Fácil", desc = "Bots mais lentos e distraídos", speed = 0.82, corner = 0.78, think = 0.3, smart = false },
		{ id = "normal", nome = "Normal", desc = "Disputa equilibrada", speed = 0.91, corner = 0.88, think = 0.15, smart = false },
		{ id = "dificil", nome = "Difícil", desc = "Traçado ideal e itens na hora certa", speed = 0.98, corner = 0.96, think = 0.1, smart = true },
	},
}
