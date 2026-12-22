package funkin;

/** Mesmas assinaturas do Preferences do playtest (478eadd), sem o save. */
class Preferences
{
  public static var salvo:String = 'Auto';
  public static var disponiveis:Array<String> = [];

  public static var renderer(get, set):String;

  static function get_renderer():String
    return salvo;

  static function set_renderer(value:String):String
    return salvo = disponiveis.contains(value) ? value : 'Auto';

  public static function getAvailableRendererNames():Array<String>
    return disponiveis;

  public static function getRendererName(value:Int):String
    return switch (value)
    {
      case 2: 'Direct3D11';
      case 7: 'OpenGLES';
      case 8: 'OpenGL';
      case 9: 'Vulkan';
      case 11: 'Auto';
      default: 'N/A';
    };
}
