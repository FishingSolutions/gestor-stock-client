import test from 'node:test'
import assert from 'node:assert/strict'
import {
  countProductsByCategory,
  productsOfCategory,
} from './categoryProducts.js'

const PRODUCTS = [
  { id: '1', nombre: 'Yerba', idCategoria: 'almacen', activo: true },
  { id: '2', nombre: 'Arroz', idCategoria: 'almacen', activo: false },
  { id: '3', nombre: 'Detergente', idCategoria: 'limpieza', activo: true },
  { id: '4', nombre: 'Sin categoría', idCategoria: null, activo: true },
]

test('cuenta productos por categoría e ignora los que no tienen categoría', () => {
  const counts = countProductsByCategory(PRODUCTS)

  assert.equal(counts.get('almacen'), 2)
  assert.equal(counts.get('limpieza'), 1)
  assert.equal(counts.size, 2)
  assert.equal(counts.get('sin-categoria'), undefined)
})

test('devuelve los productos de una categoría ordenados por nombre', () => {
  const result = productsOfCategory(PRODUCTS, 'almacen')

  assert.deepEqual(
    result.map((product) => product.nombre),
    ['Arroz', 'Yerba'],
  )
  assert.deepEqual(productsOfCategory(PRODUCTS, 'inexistente'), [])
  assert.deepEqual(productsOfCategory(PRODUCTS, null), [])
})

test('una categoría sin productos cuenta cero y no devuelve filas', () => {
  const counts = countProductsByCategory(PRODUCTS)

  assert.equal(counts.get('vacia') ?? 0, 0)
  assert.deepEqual(productsOfCategory(PRODUCTS, 'vacia'), [])
})
