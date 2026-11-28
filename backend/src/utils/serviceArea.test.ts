import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isWithinServiceArea } from './serviceArea';

test('Catacaos y sus centros poblados están dentro', () => {
  assert.equal(isWithinServiceArea({ lat: -5.26548, lng: -80.67608 }), true); // Plaza de Armas
  assert.equal(isWithinServiceArea({ lat: -5.2722, lng: -80.6784 }), true); // Monte Sullón
  assert.equal(isWithinServiceArea({ lat: -5.29355, lng: -80.68706 }), true); // Narihualá
  assert.equal(isWithinServiceArea({ lat: -5.24627, lng: -80.65017 }), true); // Simbilá
});

test('un distrito vecino no atendido (Castilla) se rechaza', () => {
  assert.equal(isWithinServiceArea({ lat: -5.1116108, lng: -80.5354521 }), false);
});

test('un punto fuera de los distritos atendidos se rechaza', () => {
  assert.equal(isWithinServiceArea({ lat: -5.194, lng: -80.632 }), false); // Piura cercado
  assert.equal(isWithinServiceArea({ lat: -4.9, lng: -80.7 }), false);
});
