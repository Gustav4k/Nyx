// Sensores contínuos num só PowerShell leve: música tocando (qualquer app que use os controles de mídia do Windows),
// app em tela cheia (para esconder a ilha/mascote) e tempo sem mexer no PC (o fantasma cochila). Aceita play/pause/próxima.
const { psLive } = require('./ps');

const SCRIPT = `
Add-Type -AssemblyName System.Runtime.WindowsRuntime
Add-Type @"
using System; using System.Runtime.InteropServices;
public static class NyxW {
  [DllImport("shell32.dll")] static extern int SHQueryUserNotificationState(out int s);
  [StructLayout(LayoutKind.Sequential)] struct LII { public uint cb; public uint t; }
  [DllImport("user32.dll")] static extern bool GetLastInputInfo(ref LII p);
  public static int Fs() { int s; SHQueryUserNotificationState(out s); return s; }
  public static uint Idle() { var l = new LII(); l.cb = 8; GetLastInputInfo(ref l); return (uint)Environment.TickCount - l.t; }
}
"@
$g = ([System.WindowsRuntimeSystemExtensions].GetMethods() | ? { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1' })[0]
function W($op, $t) { $x = $g.MakeGenericMethod($t).Invoke($null, @($op)); if (-not $x.Wait(3000)) { return $null }; $x.Result }
$MT = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType = WindowsRuntime]
$PT = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties, Windows.Media.Control, ContentType = WindowsRuntime]
$ST = [Windows.Storage.Streams.IRandomAccessStreamWithContentType, Windows.Storage.Streams, ContentType = WindowsRuntime]
$mgr = W ($MT::RequestAsync()) $MT
# comandos lidos em segundo plano (no PowerShell 5, ReadLineAsync do console trava até chegar uma linha e o sensor ficava parado)
$std = [Console]::OpenStandardInput(); $buf = New-Object byte[] 1024; $acc = ''; $cmds = New-Object System.Collections.Queue
$rd = $std.ReadAsync($buf, 0, $buf.Length)
$last = '#'; $tick = 10
while ($true) {
  if ($rd.IsCompleted) { $n = $rd.Result; if ($n -le 0) { exit }; $acc += [Text.Encoding]::UTF8.GetString($buf, 0, $n); $rd = $std.ReadAsync($buf, 0, $buf.Length)
    while (($j = $acc.IndexOf("\`n")) -ge 0) { $cmds.Enqueue($acc.Substring(0, $j).Trim()); $acc = $acc.Substring($j + 1) } }
  while ($cmds.Count) {
    $c = $cmds.Dequeue()
    $s = $null; if ($mgr) { $s = $mgr.GetCurrentSession() }
    if ($s) { if ($c -eq 'toggle') { $null = $s.TryTogglePlayPauseAsync() } elseif ($c -eq 'next') { $null = $s.TrySkipNextAsync() } elseif ($c -eq 'prev') { $null = $s.TrySkipPreviousAsync() } }
    $tick = 7
  }
  if ($tick -ge 10) {
    $tick = 0
    $o = @{ fs = [NyxW]::Fs(); idle = [NyxW]::Idle(); media = $null }
    $s = $null; if ($mgr) { $s = $mgr.GetCurrentSession() }
    if ($s) {
      $p = W ($s.TryGetMediaPropertiesAsync()) $PT
      $i = $s.GetPlaybackInfo(); $tl = $s.GetTimelineProperties()
      $age = 0; try { $age = ([DateTimeOffset]::Now - $tl.LastUpdatedTime).TotalSeconds } catch {}
      if ($p) {
        $m = @{ title = $p.Title; artist = $p.Artist; album = $p.AlbumTitle; app = $s.SourceAppUserModelId; status = "$($i.PlaybackStatus)"; pos = $tl.Position.TotalSeconds; dur = $tl.EndTime.TotalSeconds; age = $age }
        $key = "$($p.Title)|$($p.Artist)|$($s.SourceAppUserModelId)"
        if ($key -ne $last) {
          $last = $key; $m.changed = $true
          if ($p.Thumbnail) { try { $st = W ($p.Thumbnail.OpenReadAsync()) $ST; if ($st -and $st.Size -lt 1500000) { $ns = [System.IO.WindowsRuntimeStreamExtensions]::AsStreamForRead($st); $ms = New-Object IO.MemoryStream; $ns.CopyTo($ms); $m.art = 'data:' + $st.ContentType + ';base64,' + [Convert]::ToBase64String($ms.ToArray()) } } catch {} }
        }
        $o.media = $m
      }
    } elseif ($last -ne '') { $last = '' }
    [Console]::Out.WriteLine(($o | ConvertTo-Json -Compress -Depth 4)); [Console]::Out.Flush()
  }
  Start-Sleep -Milliseconds 100; $tick++
}`;

// QUNS: 2 ocupado (tela cheia), 3 jogo D3D em tela cheia, 4 apresentação, 7 app em tela cheia
const FULL = new Set([2, 3, 4, 7]);

function start(onState) {
  let live = null, art = null, stopped = false, restarts = 0;
  const boot = () => {
    live = psLive(SCRIPT, o => {
      restarts = 0;
      if (o.media) { if (o.media.changed) art = o.media.art || null; o.media.art = art; delete o.media.changed; }
      else art = null;
      onState({ fullscreen: FULL.has(o.fs), idle: o.idle, media: o.media });
    });
    live.proc.on('exit', () => { if (!stopped && restarts++ < 5) setTimeout(boot, 2000 * restarts); }); // caiu: tenta de novo, sem ficar em loop
  };
  boot();
  return { cmd: c => ['toggle', 'next', 'prev'].includes(c) && live.write(c), stop: () => { stopped = true; live.kill(); } };
}

module.exports = { start };
