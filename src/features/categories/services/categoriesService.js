import { supabase } from '../../../lib/supabase'

export async function fetchCategories() {
  const { data, error } = await supabase
    .from('categoria')
    .select('id_categoria, nombre, descripcion')
    .order('nombre', { ascending: true })

  if (error) throw error
  return data ?? []
}

export async function saveCategory({ id, nombre, descripcion }) {
  const values = { nombre: nombre.trim(), descripcion: descripcion.trim() || null }
  const query = id
    ? supabase.from('categoria').update(values).eq('id_categoria', id)
    : supabase.from('categoria').insert(values)
  const { error } = await query
  if (error) throw error
}

export async function deleteCategory(id) {
  const { error } = await supabase.from('categoria').delete().eq('id_categoria', id)
  if (error) throw error
}
