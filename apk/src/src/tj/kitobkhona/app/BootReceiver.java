package tj.kitobkhona.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public class BootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent in) {
        String a = in == null ? null : in.getAction();
        if (!Intent.ACTION_BOOT_COMPLETED.equals(a) && !Intent.ACTION_MY_PACKAGE_REPLACED.equals(a)) return; // фақат рӯйдодҳои системавӣ
        Notify.sp(c).edit().putBoolean("fg", false).apply();
        Notify.scheduleDaily(c);
        if (Intent.ACTION_MY_PACKAGE_REPLACED.equals(in.getAction())) Notify.announceOnce(c);
    }
}
