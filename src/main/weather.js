// Clima pela Open-Meteo (grátis, sem chave). A cidade vem dos ajustes (o IP do seu provedor aponta para outro país).
const store = require('./store');
const { net } = require('electron'); // rede do Windows: respeita proxy e certificados
const fetch = (u, o) => net.fetch(u, o);

async function forecast() {
  const w = store.get().settings.weather;
  const u = new URL('https://api.open-meteo.com/v1/forecast');
  u.search = new URLSearchParams({
    latitude: w.lat, longitude: w.lon, timezone: 'auto', forecast_days: '6',
    current: 'temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,is_day,wind_speed_10m,precipitation',
    daily: 'temperature_2m_max,temperature_2m_min,weather_code,precipitation_probability_max,sunrise,sunset',
    hourly: 'temperature_2m,weather_code,precipitation_probability', forecast_hours: '12',
    temperature_unit: w.unit === 'F' ? 'fahrenheit' : 'celsius',
  }).toString();
  const r = await fetch(u); if (!r.ok) throw new Error('clima ' + r.status);
  const j = await r.json();
  return { city: w.city, unit: w.unit, current: j.current, daily: j.daily, hourly: j.hourly, at: Date.now() };
}

async function searchCity(q) {
  q = String(q || '').trim().slice(0, 80);
  if (q.length < 2) return [];
  const u = 'https://geocoding-api.open-meteo.com/v1/search?count=6&language=pt&name=' + encodeURIComponent(q);
  const r = await fetch(u); if (!r.ok) throw new Error('busca ' + r.status);
  return ((await r.json()).results || []).map(c => ({ name: c.name, admin: c.admin1 || '', country: c.country || '', lat: c.latitude, lon: c.longitude }));
}

module.exports = { forecast, searchCity };
