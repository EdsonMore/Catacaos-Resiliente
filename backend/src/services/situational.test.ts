import { test } from 'node:test';
import assert from 'node:assert/strict';
import { affectsPiura, parseSenamhiAvisos } from './senamhi.service';
import { distanceMeters, nearestHealthCenters } from './healthCenters.service';
import { IPRESS_PIURA } from '../data/ipressPiura';

// Fragmento con el mismo formato que la tabla de https://www.senamhi.gob.pe/?p=aviso-meteorologico
const HTML = `<table><tr>
  <td  class="vigente"><a href="./?p=aviso-meteorologico-vigente&a=2026&b=29404&c=00&d=SENA">PRECIPITACIONES EN LA COSTA NORTE Y SIERRA</td>
  <td  class="vigente"><a href="./?p=aviso-meteorologico-vigente&a=2026&b=29404&c=00&d=SENA">486 (vigente) </td>
  <td  class="vigente">2026-11-25</td><td  class="vigente">2026-11-27</td><td  class="vigente">2026-11-29</td>
  <td  class="vigente">71 Hrs. </td><td  class="vigente"><span class="cuatro">ROJO</span></td>
</tr><tr>
  <td  class="vigente"><a href="./?p=x">LLOVIZNA EN LA COSTA CENTRO Y SUR</td><td  class="vigente">485 (vigente)</td>
  <td  class="vigente">2026-11-24</td><td  class="vigente">2026-11-25</td><td  class="vigente">2026-11-28</td>
  <td  class="vigente">95 Hrs.</td><td  class="vigente"><span class="dos">AMARILLO</span></td>
</tr><tr>
  <td ><a href="./?p=y">INCREMENTO DE VIENTO EN LA COSTA</td><td >483 </td><td >2026-11-23</td><td >2026-11-25</td>
  <td >2026-11-27</td><td >71 Hrs. </td><td ><span class="dos">AMARILLO</span></td>
</tr></table>`;

test('parseSenamhiAvisos lee solo los vigentes, con nivel, fechas y enlace absoluto', () => {
  const avisos = parseSenamhiAvisos(HTML);
  assert.equal(avisos.length, 2);
  assert.deepEqual(avisos[0], {
    number: '486',
    title: 'PRECIPITACIONES EN LA COSTA NORTE Y SIERRA',
    level: 'rojo',
    issued_on: '2026-11-25',
    valid_from: '2026-11-27',
    valid_until: '2026-11-29',
    duration: '71 Hrs.',
    url: 'https://www.senamhi.gob.pe/?p=aviso-meteorologico-vigente&a=2026&b=29404&c=00&d=SENA',
    affects_piura: true,
  });
  assert.equal(avisos[1]!.affects_piura, false);
  assert.deepEqual(parseSenamhiAvisos('<html>cambió el formato</html>'), []);
});

test('affectsPiura', () => {
  assert.equal(affectsPiura('LLUVIA EN TUMBES Y PIURA'), true);
  assert.equal(affectsPiura('INCREMENTO DE TEMPERATURA DIURNA EN LA COSTA Y SIERRA'), true);
  assert.equal(affectsPiura('LLUVIA EN LA SELVA'), false);
});

test('nearestHealthCenters filtra por radio y ordena por distancia', () => {
  const plaza = { lat: -5.26548, lng: -80.67608 }; // Plaza de Armas de Catacaos
  const cerca = nearestHealthCenters(plaza, 5);
  assert.ok(cerca.length > 3);
  assert.ok(cerca.every((c, i) => c.distance_m <= 5000 && (i === 0 || cerca[i - 1]!.distance_m <= c.distance_m)));
  assert.match(cerca[0]!.name, /CATACAOS/);
  assert.equal(nearestHealthCenters({ lat: -12.05, lng: -77.04 }, 5).length, 0); // Lima: fuera del padrón
  assert.ok(IPRESS_PIURA.length > 100);
  assert.ok(Math.abs(distanceMeters({ lat: 0, lng: 0 }, { lat: 1, lng: 0 }) - 111_195) < 10);
});
