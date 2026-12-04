package androidx.test.internal.runner.lifecycle;
import androidx.test.runner.lifecycle.*; import android.app.Activity; import java.util.*;
public class ActivityLifecycleMonitorImpl implements ActivityLifecycleMonitor {
  private final Map<Activity, Stage> stages = new WeakHashMap<Activity, Stage>();
  public void signalLifecycleChange(Stage s, Activity a) { stages.put(a, s); }
  public void addLifecycleCallback(ActivityLifecycleCallback c) {}
  public void removeLifecycleCallback(ActivityLifecycleCallback c) {}
  public Stage getLifecycleStageOf(Activity a) { return stages.get(a); }
  public Collection<Activity> getActivitiesInStage(Stage s) { List<Activity> r = new ArrayList<Activity>(); for (Map.Entry<Activity, Stage> e : stages.entrySet()) if (e.getValue() == s) r.add(e.getKey()); return r; } }
