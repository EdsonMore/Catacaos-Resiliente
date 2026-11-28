import { SERVICE_AREAS, type Coords } from '@/utils/geo';

export type HeatPoint = { lat: number; lng: number; weight: number; label: string };
export type HeatShelter = { lat: number; lng: number; label: string; open: boolean };
export type HeatData = { points: HeatPoint[]; shelters: HeatShelter[] };

// Leaflet + leaflet.heat. El padre llama window.setData(data) para refrescar sin recargar el mapa.
export function buildHeatMapHtml(center: Coords): string {
  const areas = JSON.stringify(SERVICE_AREAS.map((a) => a.outline.map(([lng, lat]) => [lat, lng])));
  return `<!DOCTYPE html>
<html><head>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1" />
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script src="https://unpkg.com/leaflet.heat@0.2.0/dist/leaflet-heat.js"></script>
<style>
  html,body,#map{height:100%;margin:0}
  .tip{font:600 12px system-ui,sans-serif}
  .legend{background:#fff;padding:8px 10px;border-radius:10px;font:12px system-ui,sans-serif;color:#132E66;box-shadow:0 2px 8px rgba(0,0,0,.2)}
  .legend i{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:6px}
</style>
</head><body><div id="map"></div>
<script>
  var map = L.map('map', { zoomControl: true }).setView([${center.lat}, ${center.lng}], 13);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap' }).addTo(map);
  ${areas}.forEach(function (o) { L.polygon(o, { color: '#B3261E', weight: 2, fill: false, interactive: false }).addTo(map); });
  var heat = L.heatLayer([], { radius: 28, blur: 22, maxZoom: 16, minOpacity: 0.35,
    gradient: { 0.3: '#FDD835', 0.6: '#FB8C00', 0.85: '#E53935', 1: '#7F0000' } }).addTo(map);
  var marks = L.layerGroup().addTo(map);
  var legend = L.control({ position: 'bottomleft' });
  legend.onAdd = function () {
    var d = L.DomUtil.create('div', 'legend');
    d.innerHTML = '<div><i style="background:#E53935"></i>Concentración de reportes</div><div><i style="background:#2E7D5B"></i>Albergue abierto</div><div><i style="background:#9E9E9E"></i>Albergue lleno/cerrado</div>';
    return d;
  };
  legend.addTo(map);
  var fitted = false;
  window.setData = function (data) {
    heat.setLatLngs(data.points.map(function (p) { return [p.lat, p.lng, p.weight]; }));
    marks.clearLayers();
    data.points.forEach(function (p) {
      L.circleMarker([p.lat, p.lng], { radius: 4, color: '#7F0000', weight: 1, fillOpacity: 0.9 })
        .bindTooltip(p.label, { className: 'tip' }).addTo(marks);
    });
    data.shelters.forEach(function (s) {
      L.circleMarker([s.lat, s.lng], { radius: 8, color: '#fff', weight: 2, fillColor: s.open ? '#2E7D5B' : '#9E9E9E', fillOpacity: 1 })
        .bindTooltip(s.label, { className: 'tip' }).addTo(marks);
    });
    var all = data.points.concat(data.shelters);
    if (!fitted && all.length) {
      fitted = true;
      map.fitBounds(L.latLngBounds(all.map(function (p) { return [p.lat, p.lng]; })).pad(0.15), { maxZoom: 15 });
    }
  };
  var msg = JSON.stringify({ source: 'heat-map', type: 'ready' });
  if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(msg); else if (window.parent) window.parent.postMessage(msg, '*');
</script></body></html>`;
}
