// Monta o Nyx para Android: junta a página (web/ + peças comuns do PC), sincroniza com o projeto Android,
// coloca o plugin nativo (cofre/alarme), gera os ícones e compila o APK em ../release-apk/.
const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const ui = path.join(__dirname, '..', 'src', 'ui'), www = path.join(__dirname, 'www');
const version = require('./package.json').version;
fs.rmSync(www, { recursive: true, force: true }); fs.mkdirSync(www);
for (const f of fs.readdirSync(path.join(__dirname, 'web'))) fs.copyFileSync(path.join(__dirname, 'web', f), path.join(www, f));
for (const f of ['i18n.js', 'common.js', 'help.js', 'tools.js', 'panel.css']) fs.copyFileSync(path.join(ui, f), path.join(www, f));
fs.copyFileSync(require.resolve('@capacitor/core/dist/capacitor.js'), path.join(www, 'capacitor.js')); // traz o registerPlugin (a ponte nativa só injeta o básico)
if (process.argv.includes('--web')) { console.log('www pronto'); process.exit(0); } // só a página, para testar no navegador
const run = (c, o = {}) => execSync(c, { stdio: 'inherit', cwd: __dirname, ...o });
if (!fs.existsSync(path.join(__dirname, 'android'))) run('npx cap add android');
const app = path.join(__dirname, 'android', 'app'), java = path.join(app, 'src', 'main', 'java', 'io', 'github', 'gustav4k', 'nyx');
fs.mkdirSync(java, { recursive: true });
for (const f of ['MainActivity.java', 'VaultPlugin.java', 'DevicePlugin.java']) fs.copyFileSync(path.join(__dirname, 'native', f), path.join(java, f));
// permissões: criar alarme no Relógio e mostrar notificações (Android 13+)
const mf = path.join(app, 'src', 'main', 'AndroidManifest.xml');
let m = fs.readFileSync(mf, 'utf8');
for (const p of ['com.android.alarm.permission.SET_ALARM', 'android.permission.POST_NOTIFICATIONS', 'android.permission.USE_EXACT_ALARM', 'android.permission.QUERY_ALL_PACKAGES', 'android.permission.MANAGE_EXTERNAL_STORAGE']) // USE_EXACT_ALARM: app de alarme; sem ela o Android abre a tela de permissão a cada lembrete
  if (!m.includes(p)) m = m.replace('</manifest>', `    <uses-permission android:name="${p}" />\n</manifest>`);
// Android 10 e antes: leitura/escrita comum dos arquivos (do 11 em diante vale o "acesso a todos os arquivos")
if (!m.includes('READ_EXTERNAL_STORAGE')) m = m.replace('</manifest>', '    <uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" android:maxSdkVersion="32" />\n    <uses-permission android:name="android.permission.WRITE_EXTERNAL_STORAGE" android:maxSdkVersion="29" />\n</manifest>');
if (!m.includes('requestLegacyExternalStorage')) m = m.replace('<application', '<application android:requestLegacyExternalStorage="true"');
fs.writeFileSync(mf, m);
// barras do sistema escuras (o tema padrão deixava as barras brancas com ícones brancos)
const sty = path.join(app, 'src', 'main', 'res', 'values', 'styles.xml');
let st = fs.readFileSync(sty, 'utf8');
if (!st.includes('android:windowBackground')) st = st.replace('<item name="android:background">@null</item>', '<item name="android:background">@null</item>\n        <item name="android:windowBackground">#0B1020</item>\n        <item name="android:statusBarColor">#0B1020</item>\n        <item name="android:navigationBarColor">#0B1020</item>\n        <item name="android:windowLightStatusBar">false</item>\n        <item name="android:windowLightNavigationBar">false</item>');
fs.writeFileSync(sty, st);
// versão do APK = versão do Nyx (o aviso de atualização compara com a do GitHub)
const gradle = path.join(app, 'build.gradle');
const [a, b, c] = version.split('.').map(Number);
fs.writeFileSync(gradle, fs.readFileSync(gradle, 'utf8').replace(/versionCode \d+/, `versionCode ${a * 10000 + b * 100 + c}`).replace(/versionName "[^"]*"/, `versionName "${version}"`));
run(`python "${path.join(__dirname, 'make-icons.py')}" "${path.join(app, 'src', 'main', 'res')}"`);
run('npx cap sync android');
run(`"${path.join(__dirname, 'android', process.platform === 'win32' ? 'gradlew.bat' : 'gradlew')}" assembleDebug`, { cwd: path.join(__dirname, 'android') });
const out = path.join(__dirname, '..', 'release-apk'); fs.mkdirSync(out, { recursive: true });
fs.copyFileSync(path.join(app, 'build', 'outputs', 'apk', 'debug', 'app-debug.apk'), path.join(out, `Nyx-${version}.apk`));
console.log('Pronto: release-apk/Nyx-' + version + '.apk');
