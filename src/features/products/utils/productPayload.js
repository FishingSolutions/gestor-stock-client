const ESTADOS_VALIDOS = new Set(['activo', 'inactivo'])

/**
 * Normaliza el estado de un producto a booleano.
 *
 * El formulario trabaja con los strings 'activo'/'inactivo', pero la API y la
 * base guardan un boolean. La conversión tiene que conservar explícitamente el
 * `false`: si se resuelve con truthiness (`!!valor`), inactivar un producto
 * termina enviando `true` y el cambio no persiste.
 *
 * @param {boolean|'activo'|'inactivo'} activo
 * @returns {boolean}
 */
export function toActivoBoolean(activo) {
  if (activo === true || activo === false) return activo

  if (typeof activo === 'string') {
    const normalizado = activo.trim().toLowerCase()
    if (ESTADOS_VALIDOS.has(normalizado)) return normalizado === 'activo'
  }

  throw new TypeError(`Estado de producto inválido: ${JSON.stringify(activo)}`)
}

export function buildProductUpdatePayload({
  codigo,
  nombre,
  descripcion,
  precioCosto,
  precioVenta,
  stockMinimo,
  stockMaximo,
  activo,
  idCategoria,
}) {
  return {
    codigo: codigo.trim(),
    nombre: nombre.trim(),
    descripcion: descripcion.trim(),
    precio_costo: Number(precioCosto) || 0,
    precio_venta: Number(precioVenta) || 0,
    stock_minimo: Number(stockMinimo) || 0,
    stock_maximo: Number(stockMaximo) || 0,
    // Siempre presente, incluso cuando vale `false`.
    activo: toActivoBoolean(activo),
    id_categoria: idCategoria || null,
  }
}
