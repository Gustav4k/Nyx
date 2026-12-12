// Onde a pessoa está, só na primeira abertura, para o clima já vir da cidade dela. Consulta o IP em get.geojs.io (HTTPS, sem chave;
// nada além do próprio pedido é enviado). Provedor e VPN podem apontar para outro lugar: o resultado só vale se o fuso dele
// bater com o do PC; senão usa a cidade do fuso horário do Windows.
const IP_URL = 'https://get.geojs.io/v1/ip/geo.json';
const FAHRENHEIT = ['US', 'LR', 'MM', 'BS', 'BZ', 'KY', 'PW'];
const unitOf = country => FAHRENHEIT.includes(country) ? 'F' : 'C';
const offset = tz => { try { return new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'longOffset' }).formatToParts(new Date()).find(p => p.type === 'timeZoneName').value; } catch { return null; } };

async function locate({ search, region, tz = Intl.DateTimeFormat().resolvedOptions().timeZone, fetch: get = fetch }) {
  try {
    const r = await get(IP_URL, { signal: AbortSignal.timeout(8000) });
    const j = r.ok ? await r.json() : null, lat = parseFloat(j?.latitude), lon = parseFloat(j?.longitude);
    if (typeof j?.city === 'string' && j.city && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && offset(j.timezone) === offset(tz)) return { city: j.city.slice(0, 60), lat, lon, unit: unitOf(j.country_code) };
  } catch {}
  if (!/^(Africa|America|Asia|Atlantic|Australia|Europe|Indian|Pacific)\//.test(tz)) return null;
  try {
    const [c] = await search(tz.split('/').pop().replace(/_/g, ' '));
    return c ? { city: String(c.name).slice(0, 60), lat: c.lat, lon: c.lon, unit: unitOf(region) } : null;
  } catch { return null; } // sem internet: tenta de novo na próxima abertura
}
module.exports = { locate, IP_URL };
