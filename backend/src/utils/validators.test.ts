import test from 'node:test';
import assert from 'node:assert/strict';
import { createEmergencyReportSchema, MAX_SYNC_OPERATIONS, syncBatchSchema } from './validators';

const base = { description: 'Calle inundada frente al colegio' };

test('un reporte sin categoría es válido (la base lo guarda como "otro")', () => {
  assert.equal(createEmergencyReportSchema.safeParse(base).success, true);
});

test('solo se aceptan categorías y niveles de agua conocidos', () => {
  assert.equal(createEmergencyReportSchema.safeParse({ ...base, category: 'persona_atrapada' }).success, true);
  assert.equal(createEmergencyReportSchema.safeParse({ ...base, category: 'huaico' }).success, false);
  assert.equal(createEmergencyReportSchema.safeParse({ ...base, water_level: 'cintura' }).success, true);
  assert.equal(createEmergencyReportSchema.safeParse({ ...base, water_level: 'tobillo' }).success, false);
});

test('reported_at debe ser una fecha ISO con zona horaria', () => {
  assert.equal(createEmergencyReportSchema.safeParse({ ...base, reported_at: '2026-11-28T10:00:00-05:00' }).success, true);
  assert.equal(createEmergencyReportSchema.safeParse({ ...base, reported_at: 'ayer' }).success, false);
});

const operation = (n: number) => ({
  client_id: `c0a80101-1234-4567-89ab-01a1b442bf${String(n).padStart(2, '0')}`,
  operation: 'create_vulnerability_report',
  payload: {},
});

test('un lote de sincronizacion admite hasta MAX_SYNC_OPERATIONS operaciones', () => {
  const ok = Array.from({ length: MAX_SYNC_OPERATIONS }, (_, i) => operation(i % 100));
  assert.equal(syncBatchSchema.safeParse(ok).success, true);
  assert.equal(syncBatchSchema.safeParse([...ok, operation(1)]).success, false);
  assert.equal(syncBatchSchema.safeParse({ operations: [...ok, operation(1)] }).success, false);
});
