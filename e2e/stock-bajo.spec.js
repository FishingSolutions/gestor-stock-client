import { expect, test } from '@playwright/test'

/**
 * Pruebas funcionales de la sección "Stock bajo" contra StockFX-Testing.
 *
 * Es opt-in. Requiere credenciales QA y acceso REST para sembrar/limpiar los
 * productos de prueba:
 *   E2E_ADMIN_EMAIL / E2E_ADMIN_PASSWORD
 *   E2E_EMPLEADO_EMAIL / E2E_EMPLEADO_PASSWORD
 *   E2E_SUPABASE_URL / E2E_SUPABASE_ANON_KEY
 *   E2E_CATEGORY (categoría existente para los productos QA)
 *
 * El criterio de stock bajo se prueba con productos sembrados:
 * - SIN: stock 0, mínimo 0            → Sin stock, sin mínimo
 * - CRIT: stock 1, mínimo 10          → Crítico
 * - BAJO: stock 8, mínimo 10          → Reponer
 * - OK: stock 50, mínimo 5            → no debe aparecer
 * - INACT: inactivo con stock 0       → no debe aparecer
 */

const BASE = process.env.E2E_BASE_URL ?? 'http://127.0.0.1:5199/gestor-stock-client'
const SUPA = process.env.E2E_SUPABASE_URL
const ANON = process.env.E2E_SUPABASE_ANON_KEY
const ADMIN = {
  email: process.env.E2E_ADMIN_EMAIL,
  password: process.env.E2E_ADMIN_PASSWORD,
}
const EMPLEADO = {
  email: process.env.E2E_EMPLEADO_EMAIL,
  password: process.env.E2E_EMPLEADO_PASSWORD,
}
const CATEGORIA = process.env.E2E_CATEGORY ?? 'QA Bebidas'

const RUN_ID = Date.now().toString(36)
const SEEDS = [
  { key: 'SIN', nombre: 'QA SB Sin stock', descripcion: 'Seed sin stock', stock: 0, min: 0, activo: true },
  { key: 'CRIT', nombre: 'QA SB Crítico', descripcion: 'Seed crítico', stock: 1, min: 10, activo: true },
  { key: 'BAJO', nombre: 'QA SB Reponer', descripcion: 'Seed reponer', stock: 8, min: 10, activo: true },
  { key: 'OK', nombre: 'QA SB Suficiente', descripcion: 'Seed suficiente', stock: 50, min: 5, activo: true },
  { key: 'INACT', nombre: 'QA SB Inactivo', descripcion: 'Seed inactivo', stock: 0, min: 5, activo: false },
].map((seed) => ({ ...seed, codigo: `QA-SB-${seed.key}-${RUN_ID}` }))

const hasEnv = Boolean(
  SUPA && ANON && ADMIN.email && ADMIN.password && EMPLEADO.email && EMPLEADO.password,
)

test.describe.configure({ mode: 'serial' })
test.skip(!hasEnv, 'Faltan variables E2E (ver .env.e2e.example).')

let page
let token
let categoriaId
const creados = []

async function api(path, options = {}) {
  const response = await fetch(`${SUPA}/rest/v1/${path}`, {
    ...options,
    headers: {
      apikey: ANON,
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(options.headers ?? {}),
    },
  })

  if (!response.ok) {
    throw new Error(
      `${options.method ?? 'GET'} ${path} → ${response.status}: ${await response.text()}`,
    )
  }

  if (response.status === 204) return null
  const text = await response.text()
  return text ? JSON.parse(text) : null
}

async function loginApi({ email, password }) {
  const response = await fetch(`${SUPA}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: ANON, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
  if (!response.ok) {
    throw new Error(`Login API falló: ${response.status} ${await response.text()}`)
  }
  const data = await response.json()
  return data.access_token
}

async function limpiarSeeds() {
  const existentes = await api(
    'producto?select=id_producto,codigo&codigo=like.QA-SB-*&eliminado=eq.false',
  )
  for (const producto of existentes ?? []) {
    await api(`producto?id_producto=eq.${producto.id_producto}`, { method: 'DELETE' })
  }
}

async function sembrar() {
  const [categoria] = await api(
    `categoria?select=id_categoria&nombre=eq.${encodeURIComponent(CATEGORIA)}&limit=1`,
  )
  if (!categoria) throw new Error(`No existe la categoría ${CATEGORIA} en Testing`)
  categoriaId = categoria.id_categoria

  for (const seed of SEEDS) {
    const [producto] = await api('producto', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({
        codigo: seed.codigo,
        nombre: seed.nombre,
        descripcion: seed.descripcion,
        precio_costo: 100,
        precio_venta: 150,
        stock_actual: seed.stock,
        stock_minimo: seed.min,
        stock_maximo: 50,
        activo: seed.activo,
        id_categoria: categoriaId,
      }),
    })
    creados.push(producto)
  }
}

async function login({ email, password }) {
  await page.goto(`${BASE}/login`)
  await page.evaluate(() => window.localStorage.clear())
  await page.goto(`${BASE}/login`)
  await page.locator('input#email').fill(email)
  await page.locator('input#password').fill(password)
  await page.getByRole('button', { name: /ingresar/i }).click()
  await page.waitForURL((url) => !url.pathname.endsWith('/login'), { timeout: 20_000 })
}

async function abrirStockBajo() {
  await page.goto(`${BASE}/stock-bajo`)
  await expect(page.getByRole('heading', { name: 'Stock bajo', exact: true })).toBeVisible()
  await Promise.race([
    page.waitForSelector('[aria-label^="Para reponer:"]'),
    page.getByText('No hay productos con stock bajo').waitFor(),
  ])
}

async function contador(prefijo) {
  const contenedor = page.locator(`[aria-label^="${prefijo}:"]`).first()
  try {
    const texto = await contenedor.innerText({ timeout: 1000 })
    const numero = texto.match(/(\d[\d.]*)/)
    return Number((numero?.[1] ?? '0').replace(/\./g, ''))
  } catch {
    // Mientras recarga, los contadores no están en el DOM.
    return -1
  }
}

test.beforeAll(async ({ browser }) => {
  if (!hasEnv) return
  token = await loginApi(ADMIN)
  await limpiarSeeds()
  page = await browser.newPage()
})

test.afterAll(async () => {
  if (hasEnv && token) {
    await limpiarSeeds().catch(() => {})
  }
  await page?.close()
})

test('muestra el estado vacío cuando no hay productos para reponer', async () => {
  await login(ADMIN)
  await abrirStockBajo()

  const total = await contador('Para reponer')
  if (total > 0) {
    test.skip(true, 'Testing ya tiene productos con stock bajo; el vacío se cubre con unitarias.')
  }

  await expect(page.getByText('No hay productos con stock bajo')).toBeVisible()
  await expect(page.getByText('Todo el inventario activo tiene stock por encima del mínimo.')).toBeVisible()
})

test('muestra sin stock, crítico y reponer, excluyendo OK e inactivos', async () => {
  await sembrar()
  await abrirStockBajo()

  const filas = page.locator('table tbody tr')
  const textos = await filas.allInnerTexts()
  const posiciones = ['SIN', 'CRIT', 'BAJO'].map((key) => {
    const seed = SEEDS.find((item) => item.key === key)
    return textos.findIndex((texto) => texto.includes(seed.codigo))
  })

  // Los tres aparecen y no aparecen los que no corresponden.
  expect(posiciones.every((posicion) => posicion >= 0)).toBe(true)
  for (const key of ['OK', 'INACT']) {
    const seed = SEEDS.find((item) => item.key === key)
    expect(textos.some((texto) => texto.includes(seed.codigo))).toBe(false)
  }

  // Orden por prioridad: sin stock → crítico → reponer.
  expect(posiciones[0]).toBeLessThan(posiciones[1])
  expect(posiciones[1]).toBeLessThan(posiciones[2])

  const sinStock = SEEDS.find((item) => item.key === 'SIN')
  const critico = SEEDS.find((item) => item.key === 'CRIT')
  const reponer = SEEDS.find((item) => item.key === 'BAJO')

  const filaSin = filas.filter({ hasText: sinStock.codigo })
  await expect(filaSin).toContainText(sinStock.nombre)
  await expect(filaSin).toContainText(sinStock.descripcion)
  await expect(filaSin).toContainText(CATEGORIA)
  await expect(filaSin).toContainText('$150.00')
  await expect(filaSin).toContainText('Sin stock')
  await expect(filaSin).toContainText('Activo')

  const filaCritico = filas.filter({ hasText: critico.codigo })
  await expect(filaCritico).toContainText('Crítico')
  await expect(filaCritico).toContainText('1 / 10 un.')

  const filaReponer = filas.filter({ hasText: reponer.codigo })
  await expect(filaReponer).toContainText('Reponer')
  await expect(filaReponer).toContainText('8 / 10 un.')
})

test('los contadores coinciden con los KPI del dashboard', async () => {
  await abrirStockBajo()
  const paraReponer = await contador('Para reponer')
  const sinStock = await contador('Sin stock')
  const stockBajo = await contador('Stock bajo')

  expect(paraReponer).toBe(sinStock + stockBajo)

  await page.goto(`${BASE}/`)
  await expect(page.getByRole('heading', { name: 'Dashboard', exact: true })).toBeVisible()

  // Los KPI arrancan en 0 mientras cargan los productos: esperamos a que
  // terminen y coincidan con los contadores de la sección.
  await expect.poll(() => contador('Stock bajo')).toBe(stockBajo)
  await expect.poll(() => contador('Sin stock')).toBe(sinStock)
})

test('el admin edita desde la sección y el listado se refresca', async () => {
  await abrirStockBajo()
  const reponer = SEEDS.find((item) => item.key === 'BAJO')

  await page.getByRole('button', { name: `Editar ${reponer.nombre}` }).click()
  await expect(page.getByRole('heading', { name: 'Editar producto' })).toBeVisible()

  const form = page.locator('#product-detail-form')
  await form.locator('textarea').fill('Descripción actualizada desde Stock bajo')
  await page.getByRole('button', { name: 'Guardar cambios' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)

  await expect(
    page.locator('table tbody tr').filter({ hasText: reponer.codigo }),
  ).toContainText('Descripción actualizada desde Stock bajo')
})

test('el listado se actualiza cuando cambia el stock', async () => {
  await abrirStockBajo()
  const reponer = SEEDS.find((item) => item.key === 'BAJO')
  const [producto] = await api(
    `producto?select=id_producto&codigo=eq.${encodeURIComponent(reponer.codigo)}&limit=1`,
  )

  const fila = page.locator('table tbody tr').filter({ hasText: reponer.codigo })
  await expect(fila).toBeVisible()
  const totalAntes = await contador('Para reponer')

  // Movimiento real de stock: +30 deja al producto por encima del mínimo.
  await api('rpc/ajustar_stock', {
    method: 'POST',
    body: JSON.stringify({
      p_id_producto: producto.id_producto,
      p_diferencia: 30,
      p_motivo: 'E2E stock bajo: subir por encima del mínimo',
    }),
  })

  await page.getByRole('button', { name: 'Actualizar listado' }).click()
  await expect.poll(() => contador('Para reponer')).toBe(totalAntes - 1)
  await expect(fila).toHaveCount(0)

  // Se restaura el stock y vuelve a aparecer como producto a reponer.
  await api('rpc/ajustar_stock', {
    method: 'POST',
    body: JSON.stringify({
      p_id_producto: producto.id_producto,
      p_diferencia: -30,
      p_motivo: 'E2E stock bajo: restaurar stock de prueba',
    }),
  })

  await page.getByRole('button', { name: 'Actualizar listado' }).click()
  await expect.poll(() => contador('Para reponer')).toBe(totalAntes)
  await expect(fila).toBeVisible()
})

test('el empleado puede ver el detalle pero no editar ni eliminar', async () => {
  await login(EMPLEADO)
  await abrirStockBajo()

  const reponer = SEEDS.find((item) => item.key === 'BAJO')
  await expect(page.getByRole('button', { name: `Ver ${reponer.nombre}` })).toBeVisible()
  await expect(page.getByRole('button', { name: `Editar ${reponer.nombre}` })).toHaveCount(0)

  await page.getByRole('button', { name: `Ver ${reponer.nombre}` }).click()
  await expect(page.getByRole('heading', { name: reponer.nombre })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Editar', exact: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Eliminar producto' })).toHaveCount(0)
  await expect(
    page.getByRole('button', { name: 'Cerrar', exact: true }).last(),
  ).toBeVisible()
})

test('limpia los productos sembrados', async () => {
  await login(ADMIN)
  token = await loginApi(ADMIN)
  await limpiarSeeds()

  await abrirStockBajo()
  const filas = page.locator('table tbody tr')
  const textos = await filas.allInnerTexts()
  for (const seed of SEEDS) {
    expect(textos.some((texto) => texto.includes(seed.codigo))).toBe(false)
  }

  const total = await contador('Para reponer')
  if (total === 0) {
    await expect(page.getByText('No hay productos con stock bajo')).toBeVisible()
  }
})
