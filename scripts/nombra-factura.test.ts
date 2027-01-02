import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NOMBRA_FACTURA } from './nombra-factura';

test('«manufacturing», «manufactura» y «manufatura» no cuentan como nombrar facturas', () => {
  for (const texto of ['aircraft manufacturing', 'Manufactura de calzado', 'manufatura de móveis']) {
    assert.equal(NOMBRA_FACTURA.test(texto), false, texto);
  }
});

test('las facturas y la nota fiscal se siguen encontrando, también al lado de «manufactura»', () => {
  for (const texto of ['Para facturar', 'Sua fatura', 'FATURAMENTO', 'invoice', 'nota fiscal', 'manufactura y facturación']) {
    assert.equal(NOMBRA_FACTURA.test(texto), true, texto);
  }
});
