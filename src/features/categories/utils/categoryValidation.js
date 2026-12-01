export function validateCategoryName(value) {
  const nombre = value.trim()
  if (!nombre) return 'Ingresá el nombre de la categoría.'
  if (nombre.length > 100) return 'El nombre no puede superar los 100 caracteres.'
  return null
}
