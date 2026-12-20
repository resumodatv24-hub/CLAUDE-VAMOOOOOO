// Mobile Charter - Codename Engine
// Coloque esta pasta em mods/ (fica mods/codename-mobile-charter/data/states/Charter.hx).
// No celular o toque já vira clique do mouse (colocar/arrastar notas funciona sozinho);
// este script só adiciona botões para o que precisava de teclado ou rodinha do mouse.

import funkin.editors.ui.UIButton;

var botoes = [
	["Play/Pause", () -> _playback_play(null)],
	["Testar",     () -> playtestChart(Conductor.songPosition, false, true)],
	["Sobe 1",     () -> _playback_back_step(null)],
	["Desce 1",    () -> _playback_forward_step(null)],
	["Sobe 4",     () -> _playback_back(null)],
	["Desce 4",    () -> _playback_forward(null)],
	["Zoom +",     () -> _view_zoomin(null)],
	["Zoom -",     () -> _view_zoomout(null)],
	["Sustain +",  () -> changeNoteSustain(16 / quant)],
	["Sustain -",  () -> changeNoteSustain(-16 / quant)],
	["Copiar",     () -> _edit_copy(null)],
	["Colar",      () -> _edit_paste(null)],
	["Apagar",     () -> _edit_delete(null)],
	["Desfazer",   () -> _edit_undo(null)],
	["Refazer",    () -> _edit_redo(null)],
	["Salvar",     () -> _file_save(null)],
	["Sair",       () -> _file_exit(null)]
];

function postCreate() {
	var w = 110; var h = 44; var gap = 6;
	var x0 = FlxG.width - 30 - (w * 2 + gap); // à direita, longe da grade, abaixo do texto de tempo
	var y0 = 170;
	for (i in 0...botoes.length) {
		var b = new UIButton(x0 + (i % 2) * (w + gap), y0 + Std.int(i / 2) * (h + gap), botoes[i][0], botoes[i][1], w, h);
		b.cameras = [uiCamera];
		add(b);
	}
}
