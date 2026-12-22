package funkin.util;

class WindowUtil
{
  public static var avisos:Array<String> = [];

  public static function showWarning(name:String, desc:String):Void
    avisos.push(desc);
}
