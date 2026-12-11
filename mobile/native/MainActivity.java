package io.github.gustav4k.nyx;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(VaultPlugin.class);
        registerPlugin(DevicePlugin.class); // plugin próprio: precisa ser registrado antes do super
        super.onCreate(savedInstanceState);
    }
}
