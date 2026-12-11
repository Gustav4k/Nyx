package io.github.gustav4k.nyx;

import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.provider.AlarmClock;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.util.ArrayList;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

// Cofre do Nyx no Android: cada valor é cifrado com AES-GCM usando uma chave que mora no Keystore
// (não sai do aparelho e não pode ser exportada). Também cria alarmes no Relógio e abre links https.
@CapacitorPlugin(name = "Vault")
public class VaultPlugin extends Plugin {
    private static final String ALIAS = "nyx_vault";
    private static final String PREFS = "nyx_vault";

    private SecretKey key() throws Exception {
        KeyStore ks = KeyStore.getInstance("AndroidKeyStore");
        ks.load(null);
        if (ks.containsAlias(ALIAS)) return ((KeyStore.SecretKeyEntry) ks.getEntry(ALIAS, null)).getSecretKey();
        KeyGenerator g = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        g.init(new KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).setKeySize(256).build());
        return g.generateKey();
    }
    private SharedPreferences prefs() { return getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE); }
    private static boolean okKey(String k) { return k != null && k.matches("[a-zA-Z0-9:_.-]{1,64}"); }

    @PluginMethod
    public void set(PluginCall call) {
        String k = call.getString("key"), v = call.getString("value");
        if (!okKey(k) || v == null || v.length() > 2_000_000) { call.reject("valor inválido"); return; }
        try {
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.ENCRYPT_MODE, key());
            byte[] iv = c.getIV(), ct = c.doFinal(v.getBytes(StandardCharsets.UTF_8));
            byte[] out = ByteBuffer.allocate(1 + iv.length + ct.length).put((byte) iv.length).put(iv).put(ct).array();
            prefs().edit().putString(k, Base64.encodeToString(out, Base64.NO_WRAP)).apply();
            call.resolve();
        } catch (Exception e) { call.reject("não consegui guardar: " + e.getMessage()); }
    }

    @PluginMethod
    public void get(PluginCall call) {
        String k = call.getString("key");
        if (!okKey(k)) { call.reject("chave inválida"); return; }
        JSObject r = new JSObject();
        String s = prefs().getString(k, null);
        if (s == null) { r.put("value", null); call.resolve(r); return; }
        try {
            byte[] all = Base64.decode(s, Base64.NO_WRAP);
            int n = all[0];
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.DECRYPT_MODE, key(), new GCMParameterSpec(128, all, 1, n));
            r.put("value", new String(c.doFinal(all, 1 + n, all.length - 1 - n), StandardCharsets.UTF_8));
            call.resolve(r);
        } catch (Exception e) { r.put("value", null); call.resolve(r); } // ilegível (ex.: app reinstalado): trata como vazio
    }

    @PluginMethod
    public void remove(PluginCall call) {
        String k = call.getString("key");
        if (!okKey(k)) { call.reject("chave inválida"); return; }
        prefs().edit().remove(k).apply();
        call.resolve();
    }

    @PluginMethod
    public void alarm(PluginCall call) {
        Integer h = call.getInt("hour"), m = call.getInt("minute");
        if (h == null || m == null || h < 0 || h > 23 || m < 0 || m > 59) { call.reject("hora inválida"); return; }
        Intent i = new Intent(AlarmClock.ACTION_SET_ALARM)
            .putExtra(AlarmClock.EXTRA_HOUR, h).putExtra(AlarmClock.EXTRA_MINUTES, m)
            .putExtra(AlarmClock.EXTRA_MESSAGE, String.valueOf(call.getString("label", "Nyx")).substring(0, Math.min(60, String.valueOf(call.getString("label", "Nyx")).length())))
            .putExtra(AlarmClock.EXTRA_SKIP_UI, true).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            JSArray days = call.getArray("days");
            if (days != null && days.length() > 0) {
                ArrayList<Integer> d = new ArrayList<>();
                for (int j = 0; j < days.length(); j++) { int x = days.getInt(j); if (x >= 1 && x <= 7) d.add(x); } // Calendar.SUNDAY = 1
                if (!d.isEmpty()) i.putExtra(AlarmClock.EXTRA_DAYS, d);
            }
            getContext().startActivity(i);
            call.resolve();
        } catch (ActivityNotFoundException e) { call.reject("Este celular não tem um app de relógio que aceite alarmes."); }
        catch (Exception e) { call.reject(e.getMessage()); }
    }

    @PluginMethod
    public void open(PluginCall call) {
        String u = call.getString("url");
        if (u == null || !u.startsWith("https://")) { call.reject("só links https"); return; }
        try { getContext().startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(u)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); call.resolve(); }
        catch (Exception e) { call.reject(e.getMessage()); }
    }
}
