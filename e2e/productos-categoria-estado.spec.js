import { expect, test } from '@playwright/test'

/**
 * Regresión funcional de StockFX contra StockFX-Testing (o el entorno que se
 * indique en E2E_BASE_URL). Es opt-in: sin credenciales QA se saltea entera.
 *
 * Uso:
 *   E2E_ADMIN_EMAIL=... E2E_ADMIN_PASSWORD=... \
 *   E2E_EMPLEADO_EMAIL=... E2E_EMPLEADO_PASSWORD=... \
 *   npm run test:e2e
 */

const BASE = process.env.E2E_BASE_URL ?? 'http://127.0.0.1:5199/gestor-stock-client'
const ADMIN = {
  email: process.env.E2E_ADMIN_EMAIL,
  password: process.env.E2E_ADMIN_PASSWORD,
}
const EMPLEADO = {
  email: process.env.E2E_EMPLEADO_EMAIL,
  password: process.env.E2E_EMPLEADO_PASSWORD,
}
const CATEGORIA = process.env.E2E_CATEGORY ?? 'QA Bebidas'
const CATEGORIA_VACIA = process.env.E2E_EMPTY_CATEGORY ?? 'QA Vacía'

const hasCredentials = Boolean(
  ADMIN.email && ADMIN.password && EMPLEADO.email && EMPLEADO.password,
)

const RUN_ID = Date.now().toString(36)
const NOMBRE = `QA Estado ${RUN_ID}`
const CODIGO = `QA-E2E-${RUN_ID}`

test.describe.configure({ mode: 'serial' })
test.skip(
  !hasCredentials,
  'Faltan E2E_ADMIN_EMAIL/PASSWORD y E2E_EMPLEADO_EMAIL/PASSWORD (ver .env.e2e.example).',
)

let page

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage()
  await page.goto(`${BASE}/login`)
})

test.afterAll(async () => {
  await page?.close()
})

async function login({ email, password }) {
  await page.goto(`${BASE}/login`)
  // Cierra cualquier sesión previa guardada en el navegador.
  await page.evaluate(() => window.localStorage.clear())
  await page.goto(`${BASE}/login`)
  await page.locator('input#email').fill(email)
  await page.locator('input#password').fill(password)
  await page.getByRole('button', { name: /ingresar/i }).click()
  await page.waitForURL((url) => !url.pathname.endsWith('/login'), { timeout: 20_000 })
}

async function goToProductos() {
  await page.goto(`${BASE}/productos`)
  await expect(page.getByRole('heading', { name: 'Productos', exact: true })).toBeVisible()
}

async function selectStatusFilter(label) {
  await page.getByRole('button', { name: 'Filtrar por estado' }).click()
  await page.getByRole('option', { name: label, exact: true }).click()
}

async function searchProduct(term) {
  await page.getByLabel('Buscar productos').fill(term)
}

function productRow() {
  return page.locator('tr', { hasText: CODIGO })
}

async function openEdit() {
  await page.getByRole('button', { name: `Acciones de ${NOMBRE}` }).click()
  await page.getByRole('menuitem', { name: 'Editar producto' }).click()
  await expect(page.getByRole('heading', { name: 'Editar producto' })).toBeVisible()
  // Regresión: al editar no debe montarse además el drawer "Nuevo producto".
  await expect(page.getByRole('dialog')).toHaveCount(1)
}

async function saveEdit() {
  const [response] = await Promise.all([
    page.waitForResponse(
      (res) =>
        res.request().method() === 'PATCH' &&
        res.url().includes('/rest/v1/producto'),
    ),
    page.getByRole('button', { name: 'Guardar cambios' }).click(),
  ])
  expect(response.status()).toBe(200)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  return JSON.parse(response.request().postData() ?? '{}')
}

test('crea un producto QA para las pruebas', async () => {
  await login(ADMIN)
  await goToProductos()
  await selectStatusFilter('Ambos')

  await page.getByRole('button', { name: 'Nuevo producto' }).click()
  const form = page.locator('#product-form')
  await expect(form).toBeVisible()

  await form.locator('input[type="text"]').nth(0).fill(NOMBRE)
  await form.locator('input[type="text"]').nth(1).fill(CODIGO)
  await form.getByRole('button', { name: 'Categoría', exact: true }).click()
  await page.getByRole('option', { name: CATEGORIA, exact: true }).click()

  await form.locator('textarea').fill('Producto de prueba funcional')
  const numbers = form.locator('input[type="number"]')
  await numbers.nth(0).fill('100')
  await numbers.nth(1).fill('150')
  // Stock 0: StockFX-Testing no tiene aplicada la migración del RPC de stock
  // inicial. El alta y el cambio de estado no lo necesitan.
  await numbers.nth(2).fill('0')
  await numbers.nth(3).fill('1')
  await numbers.nth(4).fill('20')

  await page.getByRole('button', { name: 'Guardar producto' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)

  await searchProduct(CODIGO)
  await expect(productRow()).toBeVisible()
  await expect(productRow()).toContainText(NOMBRE)
})

test('activo → inactivo guarda false, lo muestra y persiste tras recargar', async () => {
  await openEdit()

  const detailForm = page.locator('#product-detail-form')
  await detailForm.getByRole('button', { name: 'Inactivo', exact: true }).click()
  const payload = await saveEdit()

  // Verificación central de la regresión: la clave existe y vale false.
  expect(Object.hasOwn(payload, 'activo')).toBe(true)
  expect(payload.activo).toBe(false)
  expect(payload).not.toHaveProperty('stock_actual')

  // Tras guardar el producto sigue visible (el filtro acompaña al nuevo estado).
  await expect(productRow()).toBeVisible()

  // Persistencia real: recargar y volver a filtrar Inactivos.
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Productos', exact: true })).toBeVisible()
  await selectStatusFilter('Inactivos')
  await searchProduct(CODIGO)
  await expect(productRow()).toBeVisible()
  await expect(productRow().getByText('Inactivo', { exact: true })).toBeVisible()
})

test('inactivo → activo guarda true y persiste tras recargar', async () => {
  await openEdit()

  const detailForm = page.locator('#product-detail-form')
  await detailForm.getByRole('button', { name: 'Activo', exact: true }).click()
  const payload = await saveEdit()

  expect(Object.hasOwn(payload, 'activo')).toBe(true)
  expect(payload.activo).toBe(true)

  await expect(productRow()).toBeVisible()

  await page.reload()
  await expect(page.getByRole('heading', { name: 'Productos', exact: true })).toBeVisible()
  await selectStatusFilter('Activos')
  await searchProduct(CODIGO)
  await expect(productRow()).toBeVisible()
  await expect(productRow().getByText('Activo', { exact: true })).toBeVisible()
})

test('editar otros campos no altera el estado y persiste', async () => {
  await openEdit()

  const detailForm = page.locator('#product-detail-form')
  await detailForm.locator('textarea').fill('Descripción editada por la prueba E2E')
  await detailForm.locator('input[type="number"]').nth(1).fill('999')
  const payload = await saveEdit()

  expect(payload.activo).toBe(true)
  expect(payload.descripcion).toBe('Descripción editada por la prueba E2E')
  expect(payload.precio_venta).toBe(999)

  await page.reload()
  await expect(page.getByRole('heading', { name: 'Productos', exact: true })).toBeVisible()
  await selectStatusFilter('Activos')
  await searchProduct(CODIGO)
  await expect(productRow()).toBeVisible()
  await expect(productRow()).toContainText('$999.00')
  await expect(productRow()).toContainText('Descripción editada por la prueba E2E')
})

test('Categorías muestra el conteo y el detalle de productos', async () => {
  await page.goto(`${BASE}/categorias`)
  await expect(page.getByRole('heading', { name: 'Categorías' })).toBeVisible()

  const botonCategoria = page.getByRole('button', {
    name: `Ver productos de ${CATEGORIA}`,
  })
  await expect(botonCategoria).toBeVisible()
  await expect(page.locator('li', { hasText: CATEGORIA })).toContainText(
    /\d+ productos?/,
  )

  await botonCategoria.click()
  await expect(page.getByRole('heading', { name: CATEGORIA })).toBeVisible()

  const panel = page.locator('section[aria-labelledby="category-products-title"]')
  await expect(panel.getByText(NOMBRE, { exact: true }).first()).toBeVisible()
  await expect(panel).toContainText(CODIGO)
  await expect(panel).toContainText('$999.00')
  await expect(panel).toContainText('0 un.')
  await expect(panel.getByText('Activo', { exact: true }).first()).toBeVisible()

  await page.getByRole('button', { name: 'Volver a categorías' }).click()
  await expect(page.getByRole('heading', { name: 'Categorías' })).toBeVisible()
})

test('Categorías muestra el estado vacío de una categoría sin productos', async () => {
  await page.getByRole('button', { name: `Ver productos de ${CATEGORIA_VACIA}` }).click()
  await expect(
    page.getByText('Esta categoría no tiene productos asociados'),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Volver a categorías' }).click()
})

test('el empleado solo puede consultar: sin crear ni editar', async () => {
  await login(EMPLEADO)

  await goToProductos()
  await selectStatusFilter('Ambos')
  await searchProduct(CODIGO)

  await expect(productRow()).toBeVisible()
  await expect(page.getByRole('button', { name: 'Nuevo producto' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Importar con IA' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: `Acciones de ${NOMBRE}` })).toHaveCount(0)
  await expect(page.getByRole('button', { name: `Ver ${NOMBRE}` })).toBeVisible()

  await page.goto(`${BASE}/categorias`)
  await expect(page.getByRole('heading', { name: 'Categorías' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Nueva categoría' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /^Editar / })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /^Eliminar / })).toHaveCount(0)
  await expect(
    page.getByRole('button', { name: `Ver productos de ${CATEGORIA}` }),
  ).toBeVisible()
})

test('la importación con IA abre y cierra sin ejecutar análisis', async () => {
  await login(ADMIN)
  await goToProductos()

  await page.getByRole('button', { name: 'Importar con IA' }).click()
  await expect(
    page.getByRole('dialog', { name: /Importar productos con IA/i }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Cerrar', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('limpia el producto QA creado', async () => {
  await goToProductos()
  await selectStatusFilter('Ambos')
  await searchProduct(CODIGO)

  await page.getByRole('button', { name: `Acciones de ${NOMBRE}` }).click()
  await page.getByRole('menuitem', { name: 'Eliminar producto' }).click()

  const [response] = await Promise.all([
    page.waitForResponse(
      (res) =>
        res.request().method() === 'DELETE' &&
        res.url().includes('/rest/v1/producto'),
    ),
    page.getByRole('button', { name: 'Sí, eliminar' }).click(),
  ])
  expect(response.status()).toBeLessThan(300)

  await page.reload()
  await expect(page.getByRole('heading', { name: 'Productos', exact: true })).toBeVisible()
  await selectStatusFilter('Ambos')
  await searchProduct(CODIGO)
  await expect(productRow()).toHaveCount(0)
})
