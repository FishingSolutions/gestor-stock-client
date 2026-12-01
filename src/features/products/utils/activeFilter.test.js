import test from 'node:test'
import assert from 'node:assert/strict'
import { resolveActiveFilterForChange } from './activeFilter.js'

test('desactivar desde Activos pasa a Ambos, nunca a Inactivos', () => {
  assert.equal(resolveActiveFilterForChange('activos', false), 'todos')
})

test('activar desde Inactivos pasa a Ambos, nunca a Activos', () => {
  assert.equal(resolveActiveFilterForChange('inactivos', true), 'todos')
})

test('si el producto sigue coincidiendo con el filtro, no lo cambia', () => {
  assert.equal(resolveActiveFilterForChange('activos', true), 'activos')
  assert.equal(resolveActiveFilterForChange('inactivos', false), 'inactivos')
})

test('el filtro Ambos se mantiene en cualquier cambio de estado', () => {
  assert.equal(resolveActiveFilterForChange('todos', true), 'todos')
  assert.equal(resolveActiveFilterForChange('todos', false), 'todos')
})
