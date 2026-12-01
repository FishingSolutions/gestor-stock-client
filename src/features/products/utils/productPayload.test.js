import test from 'node:test'
import assert from 'node:assert/strict'
import { buildProductUpdatePayload } from './productPayload.js'

test('la edición no envía stock_actual: el stock se modifica por el RPC de movimientos', () => {
  const payload = buildProductUpdatePayload({
    codigo: ' SKU-1 ',
    nombre: ' Producto ',
    descripcion: '',
    precioCosto: '12',
    precioVenta: '20',
    stockActual: '99',
    stockMinimo: '2',
    stockMaximo: '10',
    activo: 'activo',
    idCategoria: 'category-id',
  })

  assert.equal(payload.nombre, 'Producto')
  assert.equal(payload.activo, true)
  assert.equal(payload.id_categoria, 'category-id')
  assert.equal(Object.hasOwn(payload, 'stock_actual'), false)
})

test('la edición permite inactivar productos y desvincular una categoría', () => {
  const payload = buildProductUpdatePayload({
    codigo: 'SKU-1',
    nombre: 'Producto',
    descripcion: '',
    precioCosto: 0,
    precioVenta: 0,
    stockMinimo: 0,
    stockMaximo: 0,
    activo: 'inactivo',
    idCategoria: '',
  })

  assert.equal(payload.activo, false)
  assert.equal(payload.id_categoria, null)
})
