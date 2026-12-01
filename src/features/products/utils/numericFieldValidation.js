export function validateNonNegativeNumber(value, { integer = false } = {}) {
  if (value === '') return 'Este campo es obligatorio.'
  const number = Number(value)
  if (!Number.isFinite(number)) return 'Ingresá un número válido.'
  if (number < 0) return 'No puede ser negativo.'
  if (integer && !Number.isInteger(number)) return 'Ingresá un número entero.'
  return null
}
