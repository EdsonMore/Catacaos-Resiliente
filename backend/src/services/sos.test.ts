import { test } from 'node:test';
import assert from 'node:assert/strict';
import { roundCoord } from './sos.service';
import { createEmergencyReportSchema, sosSchema } from '../utils/validators';

test('el SOS redondea la ubicación a 3 decimales (~110 m) y tolera la falta de GPS', () => {
  assert.equal(roundCoord(-5.265489), -5.265);
  assert.equal(roundCoord(-80.676081), -80.676);
  assert.equal(roundCoord(null), null);
  assert.equal(roundCoord(Number.NaN), null);
});

test('un SOS sin coordenadas es válido; con coordenadas fuera de rango no', () => {
  assert.equal(sosSchema.safeParse({}).success, true);
  assert.equal(sosSchema.safeParse({ lat: -5.26, lng: -80.67 }).success, true);
  assert.equal(sosSchema.safeParse({ lat: 120, lng: 0 }).success, false);
});

test("la categoría 'sos' no se puede elegir desde el formulario de reportes", () => {
  const base = { zone_id: '00000000-0000-4000-8000-000000000000', description: 'Necesito ayuda urgente' };
  assert.equal(createEmergencyReportSchema.safeParse({ ...base, category: 'sos' }).success, false);
});
