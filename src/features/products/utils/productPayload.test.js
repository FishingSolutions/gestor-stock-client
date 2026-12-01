import test from 'node:test'
import assert from 'node:assert/strict'
import {
  buildProductUpdatePayload,
  toActivoBoolean,
} from './productPayload.js'

const BASE = {
  codigo: ' SKU-1 ',
  nombre: ' Producto ',
  descripcion: '',
  precioCosto: '12',
  precioVenta: '20',
  stockActual: '99',
  stockMinimo: '2',
  stockMaximo: '10',
  idCategoria: 'category-id',
}

test('la edición no envía stock_actual: el stock se modifica por el RPC de movimientos', () => {
  const payload = buildProductUpdatePayload({
    ...BASE,
    activo: 'activo',
  })

  assert.equal(payload.nombre, 'Producto')
  assert.equal(payload.activo, true)
  assert.equal(payload.id_categoria, 'category-id')
  assert.equal(Object.hasOwn(payload, 'stock_actual'), false)
})

test('la edición permite inactivar productos y desvincular una categoría', () => {
  const payload = buildProductUpdatePayload({
    ...BASE,
    activo: 'inactivo',
    idCategoria: '',
  })

  assert.equal(payload.activo, false)
  assert.equal(payload.id_categoria, null)
})

test('inactivar envía la clave activo con valor false (no se pierde por truthiness)', () => {
  const payload = buildProductUpdatePayload({
    ...BASE,
    activo: 'inactivo',
  })

  // La clave tiene que existir y valer exactamente `false`: si se omite o se
  // convierte a `true`, la base conserva el estado anterior.
  assert.equal(Object.hasOwn(payload, 'activo'), true)
  assert.strictEqual(payload.activo, false)
  assert.notEqual(payload.activo, true)
})

test('toActivoBoolean conserva el booleano false y acepta ambos formatos', () => {
  assert.strictEqual(toActivoBoolean(false), false)
  assert.strictEqual(toActivoBoolean(true), true)
  assert.strictEqual(toActivoBoolean('activo'), true)
  assert.strictEqual(toActivoBoolean('inactivo'), false)
  assert.strictEqual(toActivoBoolean(' Inactivo '), false)
})

test('toActivoBoolean rechaza estados inválidos en lugar de asumir true', () => {
  assert.throws(() => toActivoBoolean(undefined), TypeError)
  assert.throws(() => toActivoBoolean(''), TypeError)
  assert.throws(() => toActivoBoolean('tal vez'), TypeError)
  assert.throws(() => toActivoBoolean(null), TypeError)
})

test('round-trip: activo → inactivo → activo conserva cada valor', () => {
  const inactivo = buildProductUpdatePayload({ ...BASE, activo: 'inactivo' })
  const activo = buildProductUpdatePayload({ ...BASE, activo: 'activo' })

  assert.strictEqual(inactivo.activo, false)
  assert.strictEqual(activo.activo, true)
})
