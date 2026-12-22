// Executa os scripts de verdade no hscript, com objetos falsos no lugar do jogo.
// Uso, dentro de fps-plus-mods: haxe -cp teste -cp <pasta do hscript> --run Teste
import hscript.Expr;

class Teste {
	static function carregar(arquivo:String, vars:Map<String, Dynamic>):hscript.Interp {
		var parser = new hscript.Parser();
		parser.allowTypes = true;
		var interp = new hscript.Interp();
		for (k => v in vars) interp.variables.set(k, v);
		for (d in parser.parseModule(sys.io.File.getContent(arquivo))) switch (d) {
			case DClass(c):
				for (f in c.fields) switch (f.kind) {
					case KFunction(fn): interp.variables.set(f.name, interp.execute(mk(EFunction(fn.args, fn.expr))));
					default:
				}
			default:
		}
		return interp;
	}

	static function mk(e):Expr return #if hscriptPos {e: e, pmin: 0, pmax: 0, origin: "", line: 0} #else e #end;

	static function ok(nome:String, cond:Bool) {
		if (!cond) throw "FALHOU: " + nome;
		Sys.println("ok  " + nome);
	}

	static function main() {
		var aoAbrir:Void->Void = null;
		var FlxG:Dynamic = {fullscreen: false, signals: {postGameStart: {addOnce: f -> aoAbrir = f}}};
		var tc = carregar("TelaCheia/data/events/TelaCheia.hxc", ["FlxG" => FlxG, "hideFromDropdown" => false]);
		(tc.variables.get("defineEvents") : Dynamic)();
		ok("nao mexe na janela antes de o jogo abrir", FlxG.fullscreen == false);
		aoAbrir();
		ok("tela cheia assim que o jogo abre", FlxG.fullscreen == true);

		var efeitos = false;
		var shader = {};
		var chuva:Array<Dynamic> = [{shader: {}}];
		var ps:Dynamic = {camGame: {filters: chuva}, camHUD: {filters: [{shader: shader}], filtersEnabled: true}, hudShader: {shader: shader, alpha: 1.0}};
		var ot = carregar("Otimizado/data/scripts/Otimizado.hxc", ["playstate" => ps, "ModConfig" => {get: (u, n) -> efeitos}]);
		var update:Dynamic = ot.variables.get("update");
		var create:Dynamic = ot.variables.get("create");

		efeitos = true;
		create();
		ok("opcao ligada mantem a chuva", ps.camGame.filters == chuva);
		efeitos = false;
		create();
		ok("opcao desligada tira a chuva", ps.camGame.filters.length == 0);

		update(0.01);
		ok("HUD a 100%: filtro desligado", ps.camHUD.filtersEnabled == false);
		ps.hudShader.alpha = 0.5;
		update(0.01);
		ok("HUD transparente: filtro volta", ps.camHUD.filtersEnabled == true);
		ps.hudShader.alpha = 1.0;
		ps.camHUD.filters = [{shader: shader}, {shader: {}}];
		update(0.01);
		ok("filtro extra de outro mod continua", ps.camHUD.filtersEnabled == true);
		ps.camHUD.filters = [{shader: {}}];
		update(0.01);
		ok("filtro trocado por outro mod continua", ps.camHUD.filtersEnabled == true);
		ps.camHUD.filters = null;
		update(0.01);
		ok("sem filtros nao da erro", ps.camHUD.filtersEnabled == true);
	}
}
