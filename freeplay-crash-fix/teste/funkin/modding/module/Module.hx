package funkin.modding.module;

class Module
{
  public var moduleId:String;

  public function new(moduleId:String, priority:Int = 1000)
    this.moduleId = moduleId;

  public function onCreate(event:Dynamic):Void {}
}
