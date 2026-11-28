import test from 'node:test';
import assert from 'node:assert/strict';
import { dbError } from './errorHandler';

test('un RAISE EXCEPTION propio de la base (P0001) llega al vecino con su mensaje', () => {
  const err = dbError('Error al crear el reporte', { message: 'Enviaste demasiados reportes seguidos.', code: 'P0001' });
  assert.equal(err.message, 'Enviaste demasiados reportes seguidos.');
  assert.equal(err.statusCode, 400);
});

test('cualquier otro error de la base no filtra nombres de tablas ni columnas', () => {
  const err = dbError('Error al consultar reportes', {
    message: 'column vulnerability_reports.secret does not exist',
    code: '42703',
  });
  assert.equal(err.message, 'Error al consultar reportes');
});

test('dbError respeta el codigo HTTP indicado', () => {
  assert.equal(dbError('Error', { message: 'x' }, 500).statusCode, 500);
});
