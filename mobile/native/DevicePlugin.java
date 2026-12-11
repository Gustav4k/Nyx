package io.github.gustav4k.nyx;

import android.Manifest;
import android.app.AppOpsManager;
import android.app.KeyguardManager;
import android.app.admin.DevicePolicyManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.os.StatFs;
import android.provider.Settings;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

// Espaço e segurança do celular para o Nyx.
// Lixo: só procura no armazenamento compartilhado (Downloads, DCIM…) e só apaga o que a pessoa confirmar, dentro dele.
// Segurança: lê como os apps foram instalados e que acessos sensíveis eles têm; não é antivírus (não lê o conteúdo dos apps).
@CapacitorPlugin(name = "Device")
public class DevicePlugin extends Plugin {
    private static final long BIG = 100L * 1024 * 1024;
    private static final long OLD = 90L * 24 * 3600 * 1000;
    private static final Set<String> STORES = new HashSet<>(Arrays.asList("com.android.vending", "com.sec.android.app.samsungapps", "com.huawei.appmarket", "com.amazon.venezia", "com.xiaomi.market", "com.xiaomi.mipicks", "com.oppo.market", "com.heytap.market", "com.vivo.appstore", "com.google.android.feedback"));
    private static final Set<String> AV = new HashSet<>(Arrays.asList("com.kms.free", "com.kaspersky.security.cloud", "com.kaspersky.kes", "com.kaspersky.passwordmanager", "com.avast.android.mobilesecurity", "com.bitdefender.security", "com.symantec.mobilesecurity", "com.wsandroid.suite", "com.eset.ems2.gp", "org.malwarebytes.antimalware", "com.antivirus", "com.trendmicro.tmmspersonal", "com.lookout"));

    // pastas padrão do Android: ficam mesmo vazias (apps e o sistema contam com elas)
    private static final Set<String> STANDARD = new HashSet<>(Arrays.asList("alarms", "audiobooks", "dcim", "documents", "download", "movies", "music", "notifications", "pictures", "podcasts", "recordings", "ringtones", "screenshots", "camera"));
    private File root() { return Environment.getExternalStorageDirectory(); }
    private boolean canFiles() { return Build.VERSION.SDK_INT >= Build.VERSION_CODES.R ? Environment.isExternalStorageManager() : true; }

    @PluginMethod
    public void storage(PluginCall call) {
        StatFs s = new StatFs(Environment.getDataDirectory().getPath());
        JSObject r = new JSObject();
        r.put("total", s.getTotalBytes()); r.put("free", s.getAvailableBytes());
        r.put("appCache", size(getContext().getCacheDir()));
        r.put("files", canFiles());
        call.resolve(r);
    }

    @PluginMethod
    public void askFiles(PluginCall call) {
        try {
            Intent i = Build.VERSION.SDK_INT >= Build.VERSION_CODES.R
                ? new Intent(Settings.ACTION_MANAGE_APP_ALL_FILES_ACCESS_PERMISSION, Uri.parse("package:" + getContext().getPackageName()))
                : new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getContext().getPackageName()));
            getActivity().startActivity(i);
            call.resolve();
        } catch (Exception e) { call.reject(e.getMessage()); }
    }

    private long size(File f) { if (f == null || !f.exists()) return 0; if (f.isFile()) return f.length(); long t = 0; File[] k = f.listFiles(); if (k != null) for (File c : k) t += size(c); return t; }

    private static class Found { String path; long size, mtime; Found(File f) { path = f.getAbsolutePath(); size = f.length(); mtime = f.lastModified(); } }

    @PluginMethod
    public void scanJunk(PluginCall call) {
        if (!canFiles()) { call.reject("sem acesso aos arquivos"); return; }
        List<Found> apk = new ArrayList<>(), temp = new ArrayList<>(), thumbs = new ArrayList<>(), big = new ArrayList<>(), old = new ArrayList<>(), empty = new ArrayList<>();
        int[] count = { 0 };
        walk(root(), 0, false, apk, temp, thumbs, big, old, empty, count);
        JSObject r = new JSObject();
        r.put("apk", list(apk)); r.put("temp", list(temp)); r.put("thumbs", list(thumbs)); r.put("big", list(big)); r.put("old", list(old)); r.put("empty", list(empty));
        r.put("appCache", size(getContext().getCacheDir())); r.put("scanned", count[0]);
        call.resolve(r);
    }

    private void walk(File dir, int depth, boolean inThumbs, List<Found> apk, List<Found> temp, List<Found> thumbs, List<Found> big, List<Found> old, List<Found> empty, int[] count) {
        if (depth > 14 || count[0] > 200000) return;
        File[] kids = dir.listFiles();
        if (kids == null) return;
        if (kids.length == 0 && depth > 0) { if (!STANDARD.contains(dir.getName().toLowerCase(Locale.ROOT))) empty.add(new Found(dir)); return; }
        long now = System.currentTimeMillis();
        boolean inDownload = dir.getAbsolutePath().equalsIgnoreCase(new File(root(), Environment.DIRECTORY_DOWNLOADS).getAbsolutePath());
        for (File f : kids) {
            String n = f.getName().toLowerCase(Locale.ROOT);
            if (f.isDirectory()) {
                if (depth == 0 && n.equals("android")) continue; // dados de outros apps: o Android não deixa (e não é nosso)
                walk(f, depth + 1, inThumbs || n.equals(".thumbnails"), apk, temp, thumbs, big, old, empty, count);
                continue;
            }
            count[0]++;
            if (inThumbs) thumbs.add(new Found(f));
            else if (n.endsWith(".apk") || n.endsWith(".xapk") || n.endsWith(".apks")) apk.add(new Found(f));
            else if (n.endsWith(".tmp") || n.endsWith(".temp") || n.endsWith(".log") || n.endsWith(".crdownload") || n.endsWith(".part") || n.equals(".ds_store") || n.equals("thumbs.db")) temp.add(new Found(f));
            else if (f.length() >= BIG) big.add(new Found(f));
            else if (inDownload && now - f.lastModified() > OLD) old.add(new Found(f));
        }
    }

    private JSArray list(List<Found> l) {
        JSArray a = new JSArray();
        int n = 0;
        for (Found f : l) { if (n++ >= 500) break; JSObject o = new JSObject(); o.put("path", f.path); o.put("size", f.size); o.put("mtime", f.mtime); a.put(o); }
        return a;
    }

    @PluginMethod
    public void deleteFiles(PluginCall call) {
        JSArray paths = call.getArray("paths");
        if (paths == null) { call.reject("nada para apagar"); return; }
        long freed = 0; int ok = 0, fail = 0;
        try {
            String base = root().getCanonicalPath() + File.separator;
            for (int i = 0; i < paths.length() && i < 5000; i++) {
                File f = new File(paths.getString(i));
                String c = f.getCanonicalPath();
                // só dentro do armazenamento compartilhado e nunca a pasta Android (dados de outros apps)
                if (!c.startsWith(base) || c.toLowerCase(Locale.ROOT).startsWith((base + "android" + File.separator).toLowerCase(Locale.ROOT))) { fail++; continue; }
                long sz = f.isFile() ? f.length() : 0;
                if (f.isDirectory()) { File[] k = f.listFiles(); if (k != null && k.length > 0) { fail++; continue; } }
                if (f.delete()) { ok++; freed += sz; } else fail++;
            }
        } catch (Exception e) { call.reject(e.getMessage()); return; }
        JSObject r = new JSObject(); r.put("freed", freed); r.put("ok", ok); r.put("fail", fail);
        call.resolve(r);
    }

    @PluginMethod
    public void clearCache(PluginCall call) {
        long before = size(getContext().getCacheDir());
        File[] k = getContext().getCacheDir().listFiles();
        if (k != null) for (File f : k) wipe(f);
        JSObject r = new JSObject(); r.put("freed", before - size(getContext().getCacheDir()));
        call.resolve(r);
    }
    private void wipe(File f) { if (f.isDirectory()) { File[] k = f.listFiles(); if (k != null) for (File c : k) wipe(c); } f.delete(); }

    @PluginMethod
    public void security(PluginCall call) {
        Context ctx = getContext();
        PackageManager pm = ctx.getPackageManager();
        String acc = Settings.Secure.getString(ctx.getContentResolver(), Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES);
        String notif = Settings.Secure.getString(ctx.getContentResolver(), "enabled_notification_listeners");
        Set<String> admins = new HashSet<>();
        DevicePolicyManager dpm = (DevicePolicyManager) ctx.getSystemService(Context.DEVICE_POLICY_SERVICE);
        List<ComponentName> act = dpm != null ? dpm.getActiveAdmins() : null;
        if (act != null) for (ComponentName c : act) admins.add(c.getPackageName());
        AppOpsManager ops = (AppOpsManager) ctx.getSystemService(Context.APP_OPS_SERVICE);
        JSArray apps = new JSArray(), avs = new JSArray();
        int total = 0;
        for (PackageInfo p : pm.getInstalledPackages(PackageManager.GET_PERMISSIONS)) {
            ApplicationInfo ai = p.applicationInfo;
            if (ai == null || (ai.flags & (ApplicationInfo.FLAG_SYSTEM | ApplicationInfo.FLAG_UPDATED_SYSTEM_APP)) != 0) continue;
            if (p.packageName.equals(ctx.getPackageName())) continue;
            total++;
            String name = String.valueOf(pm.getApplicationLabel(ai));
            if (AV.contains(p.packageName)) { JSObject o = new JSObject(); o.put("pkg", p.packageName); o.put("name", name); avs.put(o); continue; }
            String inst = null;
            try { inst = Build.VERSION.SDK_INT >= Build.VERSION_CODES.R ? pm.getInstallSourceInfo(p.packageName).getInstallingPackageName() : pm.getInstallerPackageName(p.packageName); } catch (Exception ignored) {}
            boolean side = inst == null || !STORES.contains(inst);
            JSArray risks = new JSArray();
            String pkgSlash = p.packageName + "/";
            if (acc != null && acc.contains(pkgSlash)) risks.put("accessibility");
            if (admins.contains(p.packageName)) risks.put("admin");
            if (notif != null && notif.contains(pkgSlash)) risks.put("notifications");
            if (granted(p, Manifest.permission.READ_SMS) || granted(p, Manifest.permission.RECEIVE_SMS) || granted(p, Manifest.permission.SEND_SMS)) risks.put("sms");
            if (opAllowed(ops, "android:system_alert_window", ai.uid, p.packageName)) risks.put("overlay");
            if (opAllowed(ops, "android:request_install_packages", ai.uid, p.packageName)) risks.put("installs");
            if (risks.length() == 0 && !side) continue;
            JSObject o = new JSObject();
            o.put("pkg", p.packageName); o.put("name", name); o.put("installer", inst == null ? "" : inst); o.put("sideloaded", side);
            o.put("risks", risks); o.put("installed", p.firstInstallTime);
            apps.put(o);
        }
        JSObject dev = new JSObject();
        KeyguardManager km = (KeyguardManager) ctx.getSystemService(Context.KEYGUARD_SERVICE);
        dev.put("lock", km != null && km.isDeviceSecure());
        dev.put("devOptions", Settings.Global.getInt(ctx.getContentResolver(), Settings.Global.DEVELOPMENT_SETTINGS_ENABLED, 0) == 1);
        dev.put("adb", Settings.Global.getInt(ctx.getContentResolver(), Settings.Global.ADB_ENABLED, 0) == 1);
        dev.put("patch", Build.VERSION.SECURITY_PATCH);
        dev.put("android", Build.VERSION.RELEASE);
        dev.put("sdk", Build.VERSION.SDK_INT);
        JSObject r = new JSObject(); r.put("apps", apps); r.put("av", avs); r.put("device", dev); r.put("total", total);
        call.resolve(r);
    }
    private static boolean granted(PackageInfo p, String perm) {
        if (p.requestedPermissions == null || p.requestedPermissionsFlags == null) return false;
        for (int i = 0; i < p.requestedPermissions.length; i++) if (perm.equals(p.requestedPermissions[i]) && (p.requestedPermissionsFlags[i] & PackageInfo.REQUESTED_PERMISSION_GRANTED) != 0) return true;
        return false;
    }
    private static boolean opAllowed(AppOpsManager ops, String op, int uid, String pkg) {
        if (ops == null || Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return false;
        try { return ops.unsafeCheckOpNoThrow(op, uid, pkg) == AppOpsManager.MODE_ALLOWED; } catch (Exception e) { return false; }
    }

    // abre telas do sistema: detalhes de um app (para desinstalar/limitar), armazenamento, segurança, opções do desenvolvedor, ou um app (ex.: o Kaspersky)
    @PluginMethod
    public void openSystem(PluginCall call) {
        String what = call.getString("what", ""), pkg = call.getString("pkg", "");
        try {
            Intent i;
            if (what.equals("app") && pkg.matches("[a-zA-Z0-9._]{1,200}")) i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + pkg));
            else if (what.equals("launch") && pkg.matches("[a-zA-Z0-9._]{1,200}")) { i = getContext().getPackageManager().getLaunchIntentForPackage(pkg); if (i == null) { call.reject("app não encontrado"); return; } }
            else if (what.equals("storage")) i = new Intent(Settings.ACTION_INTERNAL_STORAGE_SETTINGS);
            else if (what.equals("security")) i = new Intent(Settings.ACTION_SECURITY_SETTINGS);
            else if (what.equals("dev")) i = new Intent(Settings.ACTION_APPLICATION_DEVELOPMENT_SETTINGS);
            else { call.reject("tela inválida"); return; }
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            call.resolve();
        } catch (Exception e) { call.reject(e.getMessage()); }
    }
}
