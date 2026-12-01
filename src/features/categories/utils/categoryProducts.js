/**
 * Utilidades para agrupar el catálogo por categoría sin consultas nuevas:
 * la pantalla ya carga los productos con `fetchProducts()`.
 */

/**
 * Cuenta productos por `idCategoria`. Los productos sin categoría no se
 * asignan a ninguna fila, porque no pertenecen a una categoría existente.
 *
 * @param {Array<{idCategoria?: string|null}>} products
 * @returns {Map<string, number>}
 */
export function countProductsByCategory(products = []) {
  const counts = new Map()

  for (const product of products) {
    const idCategoria = product?.idCategoria
    if (!idCategoria) continue
    counts.set(idCategoria, (counts.get(idCategoria) ?? 0) + 1)
  }

  return counts
}

/**
 * Productos de una categoría, ordenados por nombre para una lectura estable.
 *
 * @param {Array<{idCategoria?: string|null, nombre?: string}>} products
 * @param {string|null|undefined} idCategoria
 * @returns {Array}
 */
export function productsOfCategory(products = [], idCategoria) {
  if (!idCategoria) return []

  return products
    .filter((product) => product?.idCategoria === idCategoria)
    .sort((a, b) => (a.nombre ?? '').localeCompare(b.nombre ?? '', 'es'))
}
