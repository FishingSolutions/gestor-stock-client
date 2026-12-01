import test from 'node:test'
import assert from 'node:assert/strict'
import {
  buildLowStockProducts,
  summarizeLowStock,
} from './dashboard.js'
import { buildInventoryKpis } from './kpis.js'

const PRODUCTS = [
  { id: '1', nombre: 'Sin stock', codigo: 'SIN', activo: true, stockActual: 0, stockMinimo: 5 },
  { id: '2', nombre: 'Crítico', codigo: 'CRIT', activo: true, stockActual: 2, stockMinimo: 10 },
  { id: '3', nombre: 'Crítico 2', codigo: 'CRIT2', activo: true, stockActual: 1, stockMinimo: 10 },
  { id: '4', nombre: 'Reponer', codigo: 'LOW', activo: true, stockActual: 8, stockMinimo: 10 },
  { id: '5', nombre: 'OK', codigo: 'OK', activo: true, stockActual: 50, stockMinimo: 5 },
  {
    id: '6',
    nombre: 'Inactivo sin stock',
    codigo: 'INACT',
    activo: false,
    stockActual: 0,
    stockMinimo: 5,
  },
  { id: '7', nombre: 'Sin mínimo', codigo: 'NOMIN', activo: true, stockActual: 10, stockMinimo: 0 },
  {
    id: '8',
    nombre: 'Sin stock sin mínimo',
    codigo: 'SIN0',
    activo: true,
    stockActual: 0,
    stockMinimo: 0,
  },
]

test('stock bajo excluye inactivos y productos con stock suficiente', () => {
  const codes = buildLowStockProducts(PRODUCTS).map((product) => product.codigo)

  assert.deepEqual(codes, ['SIN', 'SIN0', 'CRIT2', 'CRIT', 'LOW'])
  assert.equal(codes.includes('OK'), false)
  assert.equal(codes.includes('INACT'), false)
  assert.equal(codes.includes('NOMIN'), false)
})

test('ordena por prioridad: sin stock, crítico y por último reponer', () => {
  const list = buildLowStockProducts(PRODUCTS)

  assert.deepEqual(
    list.map((product) => product.level.code),
    ['empty', 'empty', 'critical', 'critical', 'low'],
  )
})

test('el resumen separa sin stock de stock bajo', () => {
  const summary = summarizeLowStock(PRODUCTS)

  assert.equal(summary.total, 5)
  assert.equal(summary.out, 2)
  assert.equal(summary.low, 3)
  assert.equal(summary.products.length, 5)
})

test('los contadores del dashboard coinciden con el resumen de stock bajo', () => {
  const summary = summarizeLowStock(PRODUCTS)
  const kpis = buildInventoryKpis(PRODUCTS)
  const lowKpi = kpis.find((kpi) => kpi.key === 'low')
  const outKpi = kpis.find((kpi) => kpi.key === 'out')

  assert.equal(Number(lowKpi.value), summary.low)
  assert.equal(Number(outKpi.value), summary.out)
})

test('sin productos para reponer el resumen queda vacío', () => {
  const summary = summarizeLowStock([
    { id: 'ok', nombre: 'OK', activo: true, stockActual: 20, stockMinimo: 5 },
    { id: 'off', nombre: 'Inactivo', activo: false, stockActual: 0, stockMinimo: 5 },
  ])

  assert.equal(summary.total, 0)
  assert.equal(summary.out, 0)
  assert.equal(summary.low, 0)
  assert.deepEqual(summary.products, [])
})
