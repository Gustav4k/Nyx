// Logins guardados, preenchidos só pelo atalho: você clica no campo de e-mail/usuário ou de senha e aperta o atalho.
// Nada fica vigiando a tela (um programa que observa campos de senha o tempo todo e digita em outros apps é o que antivírus como o
// Kaspersky caçam). No atalho, o Nyx lê UMA vez qual campo está selecionado e o título da janela, e preenche o valor direto no campo
// pela acessibilidade do Windows (UI Automation, ValuePattern): sem simular teclado e sem compilar código.
const { ps, psInput } = require('./ps');

const PROBE = `
Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes
$f = [System.Windows.Automation.AutomationElement]::FocusedElement
if (-not $f) { '{"kind":null}'; exit }
$c = $f.Current; $k = $null
if ($c.IsPassword) { $k = 'pass' }
elseif ($c.ControlType.ProgrammaticName -eq 'ControlType.Edit') { $k = 'user' } # qualquer campo de texto: no atalho foi você quem escolheu o campo
$w = [System.Windows.Automation.TreeWalker]::ControlViewWalker; $root = [System.Windows.Automation.AutomationElement]::RootElement; $t = $f
for ($i = 0; $i -lt 60; $i++) { $q = $w.GetParent($t); if (-not $q -or $q -eq $root) { break }; $t = $q }
$pr = ''; try { $pr = (Get-Process -Id $c.ProcessId).ProcessName } catch {}
@{ kind = $k; title = "$($t.Current.Name)"; proc = "$pr" } | ConvertTo-Json -Compress`;

// preenche o campo que está selecionado; confere antes se ainda é o mesmo tipo de campo (o valor chega pela entrada, nunca pela linha de comando)
const FILL = `
Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes
$in = [Console]::OpenStandardInput(); $ms = New-Object IO.MemoryStream; $in.CopyTo($ms); $v = [Text.Encoding]::UTF8.GetString($ms.ToArray()) # bytes UTF-8: acentos chegam certos
$f = [System.Windows.Automation.AutomationElement]::FocusedElement
if (-not $f) { 'nofield'; exit }
$isPass = [bool]$f.Current.IsPassword
if (($P.kind -eq 'pass') -ne $isPass) { 'changed'; exit }
try { $f.GetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern).SetValue($v); 'ok' } catch { 'fail' }`;

// Windows Hello (PIN, digital ou rosto) antes de digitar uma senha. Sem Hello no PC: devolve 'unavailable'.
const HELLO = `
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$g = ([System.WindowsRuntimeSystemExtensions].GetMethods() | ? { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1' })[0]
function W($op, $t, $ms) { $x = $g.MakeGenericMethod($t).Invoke($null, @($op)); if (-not $x.Wait($ms)) { return $null }; $x.Result }
$V = [Windows.Security.Credentials.UI.UserConsentVerifier, Windows.Security.Credentials.UI, ContentType = WindowsRuntime]
$A = [Windows.Security.Credentials.UI.UserConsentVerifierAvailability, Windows.Security.Credentials.UI, ContentType = WindowsRuntime]
$R = [Windows.Security.Credentials.UI.UserConsentVerificationResult, Windows.Security.Credentials.UI, ContentType = WindowsRuntime]
$a = W ($V::CheckAvailabilityAsync()) $A 5000
if ("$a" -ne 'Available') { 'unavailable'; exit }
$r = W ($V::RequestVerificationAsync($P.msg)) $R 90000
"$r"`;


// navegador: tira o nome do navegador do título; site = o último pedaço ("Fazer login – Contas do Google" → "Contas do Google")
const BROWSER = /\s[-–—]\s(Google Chrome|Mozilla Firefox|Microsoft​? Edge|Opera|Brave|Vivaldi|Arc|Chromium)$/i;
function guess(title, proc) {
  const t = String(title || '').replace(BROWSER, '').trim();
  const parts = t.split(/\s[-–—|·]\s/).map(s => s.trim()).filter(Boolean);
  const name = (parts.length > 1 ? parts.at(-1) : parts[0] || proc || 'App').slice(0, 60);
  const words = name.toLowerCase().replace(/\b(contas?|do|da|de|login|entrar|sign in|fazer)\b/g, ' ').split(/[^a-z0-9à-ú.]+/).filter(w => w.length > 2);
  return { name, match: [...new Set(words)].slice(0, 3).join(', ') || String(proc || '').toLowerCase() };
}
// login salvo que combina com a janela: alguma palavra de "match" aparece no título ou no nome do programa
function find(list, title, proc) {
  const hay = (String(title) + ' ' + String(proc)).toLowerCase();
  return list.find(l => String(l.match || '').split(',').map(w => w.trim().toLowerCase()).filter(w => w.length > 1).some(w => hay.includes(w))) || null;
}

const hello = msg => ps(HELLO, { msg: String(msg).slice(0, 120) }, 100000).then(r => String(r || 'unavailable')).catch(() => 'unavailable');

const probe = () => ps(PROBE, {}, 15000).then(r => (r && r.kind ? r : null)).catch(() => null);
const fill = (kind, text) => psInput(FILL, String(text).replace(/[\r\n]/g, ''), { kind }).then(r => r === 'ok').catch(() => false);

module.exports = { probe, fill, hello, guess, find };
