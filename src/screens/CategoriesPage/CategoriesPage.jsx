import { useCallback, useEffect, useMemo, useState } from 'react'
import { Pencil, Plus, Tag, Trash2 } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import ConfirmDialog from '../../components/ui/ConfirmDialog/ConfirmDialog'
import ErrorState from '../../components/ui/ErrorState/ErrorState'
import CategoryProductsPanel from '../../components/categories/CategoryProductsPanel/CategoryProductsPanel'
import {
  deleteCategory,
  fetchCategories,
  saveCategory,
} from '../../features/categories/services/categoriesService'
import {
  countProductsByCategory,
  productsOfCategory,
} from '../../features/categories/utils/categoryProducts'
import { validateCategoryName } from '../../features/categories/utils/categoryValidation'
import { fetchProducts } from '../../features/products/services/productsService'

const emptyForm = { id: null, nombre: '', descripcion: '' }

export default function CategoriesPage() {
  const { profile } = useAuth()
  const isAdmin = profile?.rol?.toLowerCase() === 'administrador'
  const [categories, setCategories] = useState([])
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [form, setForm] = useState(null)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [formError, setFormError] = useState('')
  const [selectedCategoryId, setSelectedCategoryId] = useState(null)

  const load = useCallback(async () => {
    const [nextCategories, nextProducts] = await Promise.all([
      fetchCategories(),
      fetchProducts(),
    ])
    return { nextCategories, nextProducts }
  }, [])

  const reload = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const { nextCategories, nextProducts } = await load()
      setCategories(nextCategories)
      setProducts(nextProducts)
      setSelectedCategoryId((current) =>
        nextCategories.some((category) => category.id_categoria === current)
          ? current
          : null,
      )
    } catch (cause) {
      setError(cause)
    } finally {
      setLoading(false)
    }
  }, [load])

  useEffect(() => {
    let active = true
    load()
      .then(({ nextCategories, nextProducts }) => {
        if (active) {
          setCategories(nextCategories)
          setProducts(nextProducts)
          setLoading(false)
        }
      })
      .catch((cause) => {
        if (active) {
          setError(cause)
          setLoading(false)
        }
      })
    return () => {
      active = false
    }
  }, [load])

  const productCounts = useMemo(
    () => countProductsByCategory(products),
    [products],
  )

  const selectedCategory = selectedCategoryId
    ? categories.find((category) => category.id_categoria === selectedCategoryId) ?? null
    : null

  const selectedProducts = useMemo(
    () => productsOfCategory(products, selectedCategory?.id_categoria),
    [products, selectedCategory],
  )

  const handleSave = async (event) => {
    event.preventDefault()
    if (saving) return
    const nombre = form.nombre.trim()
    const validationError = validateCategoryName(form.nombre)
    if (validationError) {
      setFormError(validationError)
      return
    }
    setSaving(true)
    setFormError('')
    try {
      await saveCategory({ ...form, id: form.id_categoria, nombre })
      setForm(null)
      await reload()
    } catch (cause) {
      setFormError(
        cause?.code === '23505'
          ? 'Ya existe una categoría con ese nombre.'
          : cause?.message || 'No se pudo guardar la categoría.',
      )
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget || deleting) return
    setDeleting(true)
    try {
      await deleteCategory(deleteTarget.id_categoria)
      setDeleteTarget(null)
      await reload()
    } catch (cause) {
      setError(cause)
      setDeleteTarget(null)
    } finally {
      setDeleting(false)
    }
  }

  const openCategory = (category) => {
    setSelectedCategoryId(category.id_categoria)
  }

  return (
    <div className="mx-auto flex h-full min-h-0 w-full max-w-[1460px] flex-col overflow-y-auto px-4 py-4 min-[900px]:px-7 min-[900px]:py-6">
      <header className="flex shrink-0 flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold text-rust-600">Inventario</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-rust-600">Categorías</h1>
          <p className="mt-1 text-sm text-brown-500">
            Organizá los productos por categoría.
          </p>
        </div>
        {isAdmin && !selectedCategory && (
          <button
            type="button"
            onClick={() => setForm({ ...emptyForm })}
            className="flex items-center gap-2 rounded bg-rust-600 px-3.5 py-2 text-[12.5px] font-semibold text-cream-50 transition-colors hover:bg-rust-700"
          >
            <Plus size={16} />
            Nueva categoría
          </button>
        )}
      </header>

      {error ? (
        <div className="mt-5">
          <ErrorState title="No pudimos cargar las categorías" error={error} onRetry={reload} />
        </div>
      ) : loading ? (
        <p className="mt-6 text-sm text-brown-500">Cargando categorías…</p>
      ) : selectedCategory ? (
        <CategoryProductsPanel
          category={selectedCategory}
          products={selectedProducts}
          onBack={() => setSelectedCategoryId(null)}
        />
      ) : categories.length === 0 ? (
        <div className="mt-6 rounded-lg border border-dashed border-cream-300 bg-white px-6 py-12 text-center">
          <Tag className="mx-auto text-brown-400" size={24} />
          <p className="mt-3 text-sm font-semibold text-brown-700">Todavía no hay categorías</p>
          {isAdmin && <p className="mt-1 text-xs text-brown-500">Creá una para organizar tus productos.</p>}
        </div>
      ) : (
        <div className="mt-5 overflow-hidden rounded-lg border border-cream-200 bg-white">
          <ul className="divide-y divide-cream-200">
            {categories.map((category) => {
              const count = productCounts.get(category.id_categoria) ?? 0
              return (
                <li key={category.id_categoria} className="flex items-center gap-3 px-4 py-3">
                  <button
                    type="button"
                    onClick={() => openCategory(category)}
                    aria-label={`Ver productos de ${category.nombre}`}
                    className="group flex min-w-0 flex-1 items-center gap-3 rounded text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-rust-500/30"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-cream-100 text-rust-600 transition-colors group-hover:bg-cream-200">
                      <Tag size={16} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-sm font-semibold text-brown-900">
                          {category.nombre}
                        </span>
                        <span className="shrink-0 rounded-full bg-cream-100 px-2 py-0.5 text-[10.5px] font-semibold text-brown-600">
                          {count} {count === 1 ? 'producto' : 'productos'}
                        </span>
                      </span>
                      <span className="block truncate text-xs text-brown-500">
                        {category.descripcion || 'Sin descripción'}
                      </span>
                    </span>
                  </button>
                  {isAdmin && (
                    <div className="flex shrink-0 gap-1">
                      <button
                        type="button"
                        aria-label={`Editar ${category.nombre}`}
                        onClick={() => setForm({ ...category })}
                        className="rounded p-2 text-brown-500 transition-colors hover:bg-cream-100 hover:text-rust-600"
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        type="button"
                        aria-label={`Eliminar ${category.nombre}`}
                        onClick={() => setDeleteTarget(category)}
                        className="rounded p-2 text-brown-500 transition-colors hover:bg-stock-red-bg hover:text-wine-600"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      )}

      {form && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-espresso/50 p-4">
          <form onSubmit={handleSave} className="w-full max-w-md rounded-xl bg-white p-5 shadow-2xl">
            <h2 className="text-lg font-bold text-brown-900">
              {form.id_categoria ? 'Editar categoría' : 'Nueva categoría'}
            </h2>
            {formError && <p role="alert" className="mt-3 rounded bg-stock-red-bg px-3 py-2 text-xs text-wine-600">{formError}</p>}
            <label className="mt-4 flex flex-col gap-1.5 text-xs font-semibold text-brown-600">
              Nombre
              <input
                autoFocus
                maxLength={100}
                value={form.nombre}
                onChange={(event) => setForm((current) => ({ ...current, nombre: event.target.value }))}
                className="h-10 rounded bg-cream-100 px-3 text-sm font-normal text-brown-900 outline-none focus:ring-2 focus:ring-rust-500/20"
              />
            </label>
            <label className="mt-3 flex flex-col gap-1.5 text-xs font-semibold text-brown-600">
              Descripción <span className="font-normal text-brown-400">(opcional)</span>
              <textarea
                value={form.descripcion || ''}
                onChange={(event) => setForm((current) => ({ ...current, descripcion: event.target.value }))}
                className="min-h-20 rounded bg-cream-100 px-3 py-2 text-sm font-normal text-brown-900 outline-none focus:ring-2 focus:ring-rust-500/20"
              />
            </label>
            <footer className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setForm(null)} disabled={saving} className="h-9 rounded bg-cream-100 px-4 text-xs font-semibold text-brown-700 hover:bg-cream-200">Cancelar</button>
              <button type="submit" disabled={saving} className="h-9 rounded bg-rust-600 px-4 text-xs font-semibold text-cream-50 hover:bg-rust-700 disabled:opacity-60">{saving ? 'Guardando…' : 'Guardar'}</button>
            </footer>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="¿Eliminar esta categoría?"
        message={<>Los productos asociados quedarán sin categoría. Esta acción no elimina productos.</>}
        confirmLabel="Eliminar categoría"
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </div>
  )
}
