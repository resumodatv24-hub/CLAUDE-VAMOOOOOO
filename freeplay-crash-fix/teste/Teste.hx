import funkin.Preferences;
import funkin.modding.module.ScriptedModule;
import funkin.util.WindowUtil;
import haxe.io.Bytes;
import lime.graphics.bgfx.BGFX;
import polymod.Polymod;
import polymod.fs.MemoryFileSystem;

/**
 * Roda o FreeplayCrashFix.hxc no interpretador do Polymod, com o jogo simulado.
 * Precisa do Polymod do hmm.json do jogo e de thx.core, thx.semver, jsonpath e jsonpatch:
 * haxe -cp teste -cp <polymod> -cp <polymod>/tests -cp <libs...> <polymod>/extraParams.hxml -main Teste --interp
 */
class Teste
{
  static function main():Void
  {
    var fs = new MemoryFileSystem({modRoot: 'mods'});
    for (f in ['_polymod_meta.json', 'scripts/modules/FreeplayCrashFix.hxc'])
      fs.addFileBytes('mods/fix/$f', Bytes.ofString(sys.io.File.getContent('mod/$f')));
    fs.addFileBytes('mods/fix/_polymod_icon.png', Bytes.ofString(''));

    var erros:Array<String> = [];
    Polymod.init({
      modRoot: 'mods',
      dirs: ['fix'],
      framework: CUSTOM,
      customBackend: tests.TestBackend,
      customFilesystem: fs,
      apiVersionRule: '>=0.8.0 <0.10.0',
      useScriptedClasses: false,
      skipDependencyChecks: true,
      errorCallback: e -> if (e.severity == ERROR) erros.push(e.message)
    });
    Polymod.registerAllScriptClasses();

    //    em uso, disponíveis, salvo depois, avisos
    caso(9, ['Auto', 'OpenGLES', 'Vulkan'], 'OpenGLES', 1); // Android
    caso(9, ['Auto', 'Direct3D11', 'OpenGL', 'Vulkan'], 'OpenGL', 1); // Windows
    caso(7, ['Auto', 'OpenGLES', 'Vulkan'], 'Auto', 0); // já em OpenGL: não mexe
    caso(2, ['Auto', 'Direct3D11', 'OpenGL', 'Vulkan'], 'Auto', 0);
    caso(9, ['Auto', 'Vulkan'], 'Auto', 0); // sem OpenGL: nada a fazer

    if (erros.length > 0) throw erros.join('\n');
    Sys.println('OK');
  }

  static function caso(atual:Int, disponiveis:Array<String>, salvo:String, avisos:Int):Void
  {
    BGFX.atual = atual;
    Preferences.disponiveis = disponiveis;
    Preferences.salvo = 'Auto';
    WindowUtil.avisos = [];

    var modulo = ScriptedModule.scriptInit('FreeplayCrashFix', 'x');
    if (modulo == null) throw 'o módulo não carregou';
    modulo.onCreate(null);

    if (Preferences.salvo != salvo || WindowUtil.avisos.length != avisos)
      throw '$atual $disponiveis: salvo=${Preferences.salvo} avisos=${WindowUtil.avisos}';
    Sys.println('$atual $disponiveis -> ${Preferences.salvo} ${WindowUtil.avisos}');
  }
}
