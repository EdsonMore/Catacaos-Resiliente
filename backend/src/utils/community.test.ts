import test from 'node:test';
import assert from 'node:assert/strict';
import { makeInviteCode, normalizeInviteCode, riverLevel, roundCoord, stripLocations } from './community';

test('el código de invitación tiene 8 caracteres legibles', () => {
  for (let i = 0; i < 200; i++) assert.match(makeInviteCode(), /^[A-HJ-NP-Z2-9]{8}$/);
  assert.equal(normalizeInviteCode(' abcd-2345 '), 'ABCD2345');
});

test('se quitan coordenadas y enlaces de mapas de los mensajes de grupo', () => {
  const r = stripLocations('Los niños están en -5.27224, -80.67843 o aquí https://maps.app.goo.gl/xyz');
  assert.equal(r.removed, true);
  assert.doesNotMatch(r.text, /80\.678|goo\.gl/);
  assert.deepEqual(stripLocations('Llevo agua a las 5 pm, somos 3'), { text: 'Llevo agua a las 5 pm, somos 3', removed: false });
});

test('las coordenadas se redondean a ~110 m', () => {
  assert.equal(roundCoord(-5.272246), -5.272);
  assert.equal(roundCoord(null), null);
});

test('el nivel del río sale del caudal y sus umbrales', () => {
  assert.equal(riverLevel(2465, null, 1798), 'rojo');
  assert.equal(riverLevel(1500, 1200, 1798), 'naranja');
  assert.equal(riverLevel(500, 1200, 1798), 'normal');
  assert.equal(riverLevel(null, null, null, 'rojo'), 'rojo'); // quebradas: nivel declarado
});
