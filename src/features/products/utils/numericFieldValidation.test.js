import test from 'node:test'
import assert from 'node:assert/strict'
import { validateNonNegativeNumber } from './numericFieldValidation.js'

test('rechaza campos numéricos vacíos, negativos, no finitos y stock fraccionario', () => {
  assert.equal(validateNonNegativeNumber(''), 'Este campo es obligatorio.')
  assert.equal(validateNonNegativeNumber('-1'), 'No puede ser negativo.')
  assert.equal(validateNonNegativeNumber('NaN'), 'Ingresá un número válido.')
  assert.equal(validateNonNegativeNumber('1.5', { integer: true }), 'Ingresá un número entero.')
  assert.equal(validateNonNegativeNumber('1.5'), null)
})
