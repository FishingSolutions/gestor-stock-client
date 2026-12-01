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
    activo: activo === true || activo === 'activo',
    id_categoria: idCategoria || null,
  }
}
