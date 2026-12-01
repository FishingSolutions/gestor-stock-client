import { expect, test } from '@playwright/test'

/**
 * Regresión funcional contra StockFX-Testing: cambiar el estado de un solo
 * producto no debe afectar a los demás.
 *
 * Es opt-in. Requiere las mismas credenciales que el resto de la suite y las
 * variables de Supabase para sembrar/limpiar los productos QA por REST:
 *   E2E_ADMIN_EMAIL / E2E_ADMIN_PASSWORD
 *   E2E_SUPABASE_URL / E2E_SUPABASE_ANON_KEY
 *   E2E_CATEGORY (categoría existente donde se crean los productos)
 *
 * La verificación de estados se hace contra la base (REST), no contra el
 * filtro del frontend.
 */

const BASE = process.env.E2E_BASE_URL ?? 'http://127.0.0.1:5199/gestor-stock-client'
const SUPA = process.env.E2E_SUPABASE_URL
const ANON = process.env.E2E_SUPABASE_ANON_KEY
const ADMIN = {
  email: process.env.E2E_ADMIN_EMAIL,
  password: process.env.E2E_ADMIN_PASSWORD,
}
const CATEGORIA = process.env.E2E_CATEGORY ?? 'QA Bebidas'

const RUN_ID = Date.now().toString(36)
const PREFIX = `QA-EST-${RUN_ID}`
const NOMBRE_BASE = `QA Estado ${RUN_ID}`
const SEEDS = [1, 2, 3].map((n) => ({
  nombre: `${NOMBRE_BASE} ${n}`,
  codigo: `${PREFIX}-${n}`,
}))

const hasEnv = Boolean(
  SUPA && ANON && ADMIN.email && ADMIN.password,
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
  return (await response.json()).access_token
}

async function limpiarSeeds() {
  const existentes = await api(
    'producto?select=id_producto,codigo&codigo=like.QA-EST-*&eliminado=eq.false',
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
        descripcion: 'Producto QA para regresión de estado individual',
        precio_costo: 100,
        precio_venta: 150,
        stock_actual: 0,
        stock_minimo: 0,
        stock_maximo: 10,
        activo: true,
        id_categoria: categoriaId,
      }),
    })
    creados.push(producto)
  }
}

/** Estados persistidos de TODOS los productos no eliminados. */
async function snapshot() {
  const rows = await api(
    'producto?select=id_producto,codigo,activo&eliminado=eq.false&order=id_producto',
  )
  return rows.map((row) => ({
    id: row.id_producto,
    codigo: row.codigo,
    activo: row.activo,
  }))
}

function diff(before, after) {
  const prev = new Map(before.map((p) => [p.id, p.activo]))
  return after
    .filter((p) => prev.get(p.id) !== p.activo)
    .map((p) => ({ id: p.id, codigo: p.codigo, antes: prev.get(p.id), despues: p.activo }))
}

function estadoDe(states, codigo) {
  const product = states.find((p) => p.codigo === codigo)
  if (!product) throw new Error(`No está ${codigo} en la base`)
  return product
}

async function login() {
  await page.goto(`${BASE}/login`)
  await page.evaluate(() => window.localStorage.clear())
  await page.goto(`${BASE}/login`)
  await page.locator('input#email').fill(ADMIN.email)
  await page.locator('input#password').fill(ADMIN.password)
  await page.getByRole('button', { name: /ingresar/i }).click()
  await page.waitForURL((url) => !url.pathname.endsWith('/login'), { timeout: 20_000 })
}

async function goProductos() {
  await page.goto(`${BASE}/productos`)
  await expect(page.getByRole('heading', { name: 'Productos', exact: true })).toBeVisible()
}

async function selectStatusFilter(label) {
  await page.getByRole('button', { name: 'Filtrar por estado' }).click()
  await page.getByRole('option', { name: label, exact: true }).click()
}

async function currentFilter() {
  return (await page.getByRole('button', { name: 'Filtrar por estado' }).innerText()).trim()
}

async function searchProducts(term = PREFIX) {
  await page.getByLabel('Buscar productos').fill(term)
}

function row(codigo) {
  return page.locator('tr', { hasText: codigo })
}

async function openEdit(seed) {
  await page.getByRole('button', { name: `Acciones de ${seed.nombre}` }).click()
  await page.getByRole('menuitem', { name: 'Editar producto' }).click()
  await expect(page.getByRole('heading', { name: 'Editar producto' })).toBeVisible()
}

async function setEstado(label) {
  const form = page.locator('#product-detail-form')
  await form.getByRole('button', { name: label, exact: true }).click()
}

/**
 * Guarda y devuelve todas las solicitudes PATCH a /producto que se dispararon
 * durante el guardado. Se espera un pequeño margen para detectar cualquier
 * PATCH extra (por ejemplo, un supuesto update masivo).
 */
async function saveAndCapturePatches() {
  const patches = []
  const onRequest = (request) => {
    if (
      request.method() === 'PATCH' &&
      request.url().includes('/rest/v1/producto')
    ) {
      patches.push(request)
    }
  }

  page.on('request', onRequest)

  const [response] = await Promise.all([
    page.waitForResponse(
      (res) =>
        res.request().method() === 'PATCH' &&
        res.url().includes('/rest/v1/producto'),
    ),
    page.getByRole('button', { name: 'Guardar cambios' }).click(),
  ])

  await expect(page.getByRole('dialog')).toHaveCount(0)
  // Margen para que cualquier PATCH adicional (si existiera) entre al arreglo.
  await page.waitForTimeout(500)
  page.off('request', onRequest)

  return {
    response,
    patches: patches.map((request) => ({
      url: request.url(),
      payload: JSON.parse(request.postData() ?? '{}'),
    })),
  }
}

function idFromPatchUrl(url) {
  const parsed = new URL(url)
  return parsed.searchParams.get('id_producto')
}

test.beforeAll(async ({ browser }) => {
  if (!hasEnv) return
  token = await loginApi(ADMIN)
  await limpiarSeeds()
  await sembrar()
  page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await login()
})

test.afterAll(async () => {
  if (hasEnv && token) {
    await limpiarSeeds().catch(() => {})
  }
  await page?.close()
})

test('desactivar un producto solo modifica ese registro y persiste', async () => {
  const [uno, dos, tres] = SEEDS
  const p2 = creados[1]

  await goProductos()
  await selectStatusFilter('Activos')
  await searchProducts()

  await expect(row(uno.codigo)).toBeVisible()
  await expect(row(dos.codigo)).toBeVisible()
  await expect(row(tres.codigo)).toBeVisible()

  const antes = await snapshot()
  expect(estadoDe(antes, uno.codigo).activo).toBe(true)
  expect(estadoDe(antes, dos.codigo).activo).toBe(true)
  expect(estadoDe(antes, tres.codigo).activo).toBe(true)

  // Activo → inactivo desde el segundo producto.
  await openEdit(dos)
  await setEstado('Inactivo')
  const { response, patches } = await saveAndCapturePatches()

  // Se actualizó un único registro y con el id del producto elegido.
  expect(response.status()).toBe(200)
  expect(patches).toHaveLength(1)
  expect(patches[0].url).toContain('/rest/v1/producto')
  expect(idFromPatchUrl(patches[0].url)).toBe(`eq.${p2.id_producto}`)
  expect(patches[0].payload).toMatchObject({ activo: false })
  expect(patches[0].payload).not.toHaveProperty('stock_actual')

  // El estado persistido: solo el segundo quedó inactivo.
  const despues = await snapshot()
  expect(diff(antes, despues)).toEqual([
    { id: p2.id_producto, codigo: dos.codigo, antes: true, despues: false },
  ])
  expect(estadoDe(despues, uno.codigo).activo).toBe(true)
  expect(estadoDe(despues, dos.codigo).activo).toBe(false)
  expect(estadoDe(despues, tres.codigo).activo).toBe(true)

  // La interfaz pasa a "Ambos" (no a "Inactivos") y muestra los tres.
  expect(await currentFilter()).toContain('Ambos')
  await expect(row(uno.codigo)).toBeVisible()
  await expect(row(dos.codigo)).toBeVisible()
  await expect(row(tres.codigo)).toBeVisible()
  await expect(row(uno.codigo).getByText('Activo', { exact: true })).toBeVisible()
  await expect(row(dos.codigo).getByText('Inactivo', { exact: true })).toBeVisible()
  await expect(row(tres.codigo).getByText('Activo', { exact: true })).toBeVisible()

  const aviso = page.getByRole('status')
  await expect(aviso).toContainText(dos.nombre)
  await expect(aviso).toContainText('Inactivo')

  // Recarga: los tres estados siguen iguales.
  await page.reload()
  await goProductos()
  await selectStatusFilter('Ambos')
  await searchProducts()
  await expect(row(uno.codigo).getByText('Activo', { exact: true })).toBeVisible()
  await expect(row(dos.codigo).getByText('Inactivo', { exact: true })).toBeVisible()
  await expect(row(tres.codigo).getByText('Activo', { exact: true })).toBeVisible()

  // Inactivo → activo del segundo producto.
  await openEdit(dos)
  await setEstado('Activo')
  const reactivacion = await saveAndCapturePatches()

  expect(reactivacion.response.status()).toBe(200)
  expect(reactivacion.patches).toHaveLength(1)
  expect(idFromPatchUrl(reactivacion.patches[0].url)).toBe(`eq.${p2.id_producto}`)
  expect(reactivacion.patches[0].payload).toMatchObject({ activo: true })

  const final = await snapshot()
  expect(diff(despues, final)).toEqual([
    { id: p2.id_producto, codigo: dos.codigo, antes: false, despues: true },
  ])
  expect(estadoDe(final, uno.codigo).activo).toBe(true)
  expect(estadoDe(final, dos.codigo).activo).toBe(true)
  expect(estadoDe(final, tres.codigo).activo).toBe(true)

  await page.reload()
  await goProductos()
  await selectStatusFilter('Ambos')
  await searchProducts()
  await expect(row(uno.codigo).getByText('Activo', { exact: true })).toBeVisible()
  await expect(row(dos.codigo).getByText('Activo', { exact: true })).toBeVisible()
  await expect(row(tres.codigo).getByText('Activo', { exact: true })).toBeVisible()
})

test('el cambio automático de filtro no dispara actualizaciones masivas', async () => {
  const [, dos, tres] = SEEDS
  const p2 = creados[1]

  await goProductos()
  await selectStatusFilter('Activos')
  await searchProducts()

  const antes = await snapshot()
  const activosAntes = antes.filter((p) => p.activo).length

  await openEdit(dos)
  await setEstado('Inactivo')
  const { patches } = await saveAndCapturePatches()

  // Un único PATCH, al producto elegido. El ajuste de filtro es solo UI.
  expect(patches).toHaveLength(1)
  expect(idFromPatchUrl(patches[0].url)).toBe(`eq.${p2.id_producto}`)

  const despues = await snapshot()
  expect(diff(antes, despues)).toHaveLength(1)
  expect(diff(antes, despues)[0].id).toBe(p2.id_producto)
  expect(despues.filter((p) => p.activo).length).toBe(activosAntes - 1)

  // Los otros dos productos QA siguen activos en la base y en la UI.
  expect(estadoDe(despues, dos.codigo).activo).toBe(false)
  expect(estadoDe(despues, tres.codigo).activo).toBe(true)

  expect(await currentFilter()).toContain('Ambos')
  await expect(row(tres.codigo).getByText('Activo', { exact: true })).toBeVisible()
  await expect(row(dos.codigo).getByText('Inactivo', { exact: true })).toBeVisible()

  // Restaura el segundo producto para no dejar datos de prueba inactivos.
  await openEdit(dos)
  await setEstado('Activo')
  const restauracion = await saveAndCapturePatches()
  expect(restauracion.patches).toHaveLength(1)

  const final = await snapshot()
  expect(estadoDe(final, dos.codigo).activo).toBe(true)
})
