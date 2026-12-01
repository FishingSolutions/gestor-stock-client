import test from 'node:test'
import assert from 'node:assert/strict'
import { validateCategoryName } from './categoryValidation.js'

test('valida nombre requerido y longitud máxima de la base', () => {
  assert.equal(validateCategoryName('   '), 'Ingresá el nombre de la categoría.')
  assert.equal(validateCategoryName('a'.repeat(101)), 'El nombre no puede superar los 100 caracteres.')
  assert.equal(validateCategoryName(` ${'a'.repeat(100)} `), null)
})
