/**
 * Decide qué filtro de estado dejar activo después de guardar un producto.
 *
 * El problema que resuelve: si el usuario desactiva un producto desde el
 * filtro "Activos", saltar automáticamente al filtro "Inactivos" hace que la
 * tabla muestre solo los inactivos y parezca que todo el inventario cambió.
 *
 * En su lugar, cuando el producto deja de coincidir con el filtro actual,
 * pasamos a "Ambos": el producto editado sigue visible, se ve su nuevo estado
 * y también el resto de los productos, sin sugerir una actualización masiva.
 *
 * @param {'activos' | 'inactivos' | 'todos'} current filtro actual
 * @param {boolean} activo estado guardado del producto
 * @returns {'activos' | 'inactivos' | 'todos'}
 */
export function resolveActiveFilterForChange(current, activo) {
  if (current === 'todos') return current

  const stillMatches =
    current === 'activos' ? Boolean(activo) : !activo

  return stillMatches ? current : 'todos'
}
