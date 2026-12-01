import { useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Download, Plus, Sparkles } from 'lucide-react'
import ProductsToolbar from '../../components/products/ProductsToolbar/ProductsToolbar'
import ProductsTable from '../../components/products/ProductsTable/ProductsTable'
import ProductsCards from '../../components/products/ProductsCards/ProductsCards'
import ProductsFooter from '../../components/products/ProductsFooter/ProductsFooter'
import ProductsEmptyState from '../../components/products/ProductsEmptyState/ProductsEmptyState'
import ProductsLoading from '../../components/products/ProductsLoading/ProductsLoading'
import ProductDrawer from '../../components/products/ProductDrawer/ProductDrawer'
import ProductDetailDrawer from '../../components/products/ProductDetailDrawer/ProductDetailDrawer'
import ImportProductsModal from '../../components/products/ImportProductsModal/ImportProductsModal'
import ConfirmDialog from '../../components/ui/ConfirmDialog/ConfirmDialog'
import ErrorState from '../../components/ui/ErrorState/ErrorState'
import { deleteProduct } from '../../features/products/services/productsService'
import { useProducts } from '../../features/products/hooks/useProducts'
import { resolveActiveFilterForChange } from '../../features/products/utils/activeFilter'
import { exportarProductosExcel } from '../../features/import/utils/exportProducts'
import { useAuth } from '../../context/AuthContext'

export default function ProductsPage() {
 const navigate = useNavigate()
 const location = useLocation()
 const { products, loading, error, reload } = useProducts()
 const { profile } = useAuth()
 // El rol es un string (por ahora solo existe ADMINISTRADOR). Ese rol habilita
 // editar, cambiar stock, eliminar y crear productos.
 const isAdmin = profile?.rol?.toLowerCase() === 'administrador'
 const [deleteTarget, setDeleteTarget] = useState(null)
 const [deleting, setDeleting] = useState(false)
 const [importOpen, setImportOpen] = useState(false)
 const [exportError, setExportError] = useState(null)
 const [statusNotice, setStatusNotice] = useState(null)

 const [search, setSearch] = useState('')
 const [category, setCategory] = useState('all')
 const [activeFilter, setActiveFilter] = useState('activos')
 const [sort, setSort] = useState('recent')
 const [page, setPage] = useState(1)
 const [pageSize, setPageSize] = useState(10)
 const [drawerOpen, setDrawerOpen] = useState(false)
 const [detail, setDetail] = useState(null)
 const chatbotDraft = isAdmin ? location.state?.productDraft : null
 // Llegada desde movimientos: abre la ficha del producto elegido.
 const stateProduct = location.state?.productId
  ? products.find((product) => product.id === location.state.productId) ?? null
  : null
 // Cada drawer tiene su propio disparador: el detalle (ver/editar) no debe
 // montar también el formulario de "Nuevo producto" detrás.
 const newProductOpen = drawerOpen || Boolean(chatbotDraft)
 const detailOpen = Boolean(stateProduct || detail)

 const closeProductDrawer = () => {
  setDrawerOpen(false)
  setDetail(null)

  if (location.state?.productDraft || location.state?.productId) {
   navigate(location.pathname, { replace: true, state: null })
  }
 }

 // Tras guardar, si el nuevo estado no coincide con el filtro actual pasamos
 // a "Ambos" (nunca al filtro opuesto). Así el producto editado sigue
 // visible, se ve su nuevo estado y también el resto del inventario, sin
 // que parezca que se modificaron todos los productos.
 const handleProductUpdated = (changes) => {
  reload()

  if (typeof changes?.activo !== 'boolean') return
  // Solo los cambios de estado justifican el aviso y el ajuste de filtro.
  if (changes.estadoCambiado === false) return

  const nextFilter = resolveActiveFilterForChange(activeFilter, changes.activo)

  setActiveFilter(nextFilter)
  setStatusNotice({
   id: changes.id ?? null,
   nombre: changes.nombre?.trim() || 'El producto',
   activo: changes.activo,
   filterChanged: nextFilter !== activeFilter,
  })
 }

 const categoryOptions = useMemo(() => {
  const byId = new Map()

  products.forEach((product) => {
   if (product.idCategoria) {
    byId.set(product.idCategoria, product.categoria)
   }
  })

  return [...byId.entries()]
   .map(([value, label]) => ({ value, label }))
   .sort((a, b) => a.label.localeCompare(b.label, 'es'))
 }, [products])

 const categories = useMemo(
  () => categoryOptions.map((option) => option.label),
  [categoryOptions],
 )

 const filtered = useMemo(() => {
  const term = search.trim().toLowerCase()

  return products.filter((product) => {
   if (category !== 'all' && product.categoria !== category) return false
   if (activeFilter === 'activos' && !product.activo) return false
   if (activeFilter === 'inactivos' && product.activo) return false
   if (!term) return true

   return [product.nombre, product.codigo, product.categoria].some((value) =>
    value?.toLowerCase().includes(term),
   )
  })
 }, [products, search, category, activeFilter])

 const sorted = useMemo(() => {
  const list = [...filtered]
  const byName = (a, b) => a.nombre.localeCompare(b.nombre, 'es')

  switch (sort) {
   case 'name':
    return list.sort(byName)
   case 'stock-desc':
    return list.sort((a, b) => b.stockActual - a.stockActual || byName(a, b))
   case 'stock-asc':
    return list.sort((a, b) => a.stockActual - b.stockActual || byName(a, b))
   case 'price-desc':
    return list.sort((a, b) => b.precioVenta - a.precioVenta || byName(a, b))
   default:
    return list
  }
 }, [filtered, sort])

 const total = sorted.length
 const pageCount = Math.max(1, Math.ceil(total / pageSize))
 const currentPage = Math.min(page, pageCount)
 const pageItems = sorted.slice(
  (currentPage - 1) * pageSize,
  currentPage * pageSize,
 )

 const noticeProduct = statusNotice?.id
  ? products.find((product) => product.id === statusNotice.id) ?? null
  : null

 const resetPage = () => setPage(1)

 // Exporta exactamente lo que se está viendo: búsqueda, categoría, estado y orden.
 // El archivo se puede volver a importar con "Importar con IA".
 const handleExportar = () => {
  setExportError(null)

  if (sorted.length === 0) {
   setExportError('No hay productos para exportar con los filtros actuales.')
   return
  }

  try {
   const partes = [
    search.trim(),
    category !== 'all' ? category : '',
    activeFilter !== 'todos' ? activeFilter : '',
   ].filter(Boolean)

   const sufijo = partes.join('-').replace(/[^\w-]+/g, '_').slice(0, 40)
   exportarProductosExcel(sorted, { sufijo })
  } catch (error) {
   setExportError(error.message ?? 'No se pudo exportar el archivo.')
  }
 }

 const clearFilters = () => {
  setSearch('')
  setCategory('all')
  setActiveFilter('activos')
  setSort('recent')
  setPage(1)
 }

 const footerProps = {
  total,
  page: currentPage,
  pageSize,
  pageCount,
  onPageChange: setPage,
  onPageSizeChange: (size) => {
   setPageSize(size)
   setPage(1)
  },
  onLoadMore: () => setPage((value) => Math.min(value + 1, pageCount)),
 }

 return (
  <>
   <div className="mx-auto flex h-full min-h-0 w-full max-w-[1460px] flex-col px-4 py-4 min-[900px]:px-7 min-[900px]:py-6">
    <header className="flex shrink-0 flex-col gap-3 min-[900px]:flex-row min-[900px]:items-start min-[900px]:justify-between">
     <div>
      <p className="text-[11px] font-semibold text-rust-600">Inventario / Productos</p>
      <h1 className="mt-1 text-2xl font-bold tracking-tight text-rust-600">
       Productos
      </h1>
     </div>

     <div className="flex flex-wrap gap-2">
      <button
       type="button"
       onClick={handleExportar}
       title="Exportar el listado filtrado a Excel"
       className="flex flex-1 items-center justify-center gap-2 rounded bg-espresso px-3.5 py-2 text-[12.5px] font-semibold text-cream-50 transition-colors hover:bg-espresso-light min-[900px]:flex-none"
      >
       <Download size={16} />
       Exportar
      </button>
      {isAdmin && (
       <button
        type="button"
        onClick={() => setImportOpen(true)}
        className="flex flex-1 items-center justify-center gap-2 rounded bg-cream-200 px-3.5 py-2 text-[12.5px] font-semibold text-brown-700 transition-colors hover:bg-cream-300 min-[900px]:flex-none"
       >
        <Sparkles size={16} />
        Importar con IA
       </button>
      )}
      {isAdmin && (
       <button
        type="button"
        onClick={() => {
         setDrawerOpen(true)
        }}
        className="flex flex-1 items-center justify-center gap-2 rounded bg-rust-600 px-3.5 py-2 text-[12.5px] font-semibold text-cream-50 transition-colors hover:bg-rust-700 min-[900px]:flex-none"
       >
        <Plus size={16} />
        Nuevo producto
       </button>
      )}
     </div>
    </header>

    {exportError && (
     <div className="mt-3 flex items-center justify-between gap-3 rounded bg-stock-red-bg px-3 py-2 text-[11.5px] text-stock-red">
      <span>{exportError}</span>
      <button
       type="button"
       onClick={() => setExportError(null)}
       className="font-semibold underline-offset-2 hover:underline"
      >
       Cerrar
      </button>
     </div>
    )}

    {statusNotice && (
     <div
      role="status"
      className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded bg-stock-green-bg px-3 py-2 text-[11.5px] text-brown-700"
     >
      <span>
       <b>{statusNotice.nombre}</b> ahora está{' '}
       <b>{statusNotice.activo ? 'Activo' : 'Inactivo'}</b>.
       {statusNotice.filterChanged &&
        ' Se muestran todos los productos para que puedas verificarlo.'}
      </span>
      <div className="flex items-center gap-3">
       {noticeProduct && (
        <button
         type="button"
         onClick={() => setDetail({ product: noticeProduct, mode: 'view' })}
         className="font-semibold text-rust-600 underline-offset-2 hover:underline"
        >
         Ver producto
        </button>
       )}
       <button
        type="button"
        onClick={() => setStatusNotice(null)}
        className="font-semibold text-brown-500 underline-offset-2 hover:underline"
       >
        Ocultar
       </button>
      </div>
     </div>
    )}

    {loading ? (
     <div className="mt-3 flex min-h-0 flex-1 flex-col overflow-y-auto scrollbar-custom">
      <ProductsLoading />
     </div>
    ) : error ? (
     <div className="mt-3 flex min-h-0 flex-1 flex-col overflow-y-auto scrollbar-custom">
      <ErrorState
       title="No pudimos cargar los productos"
       error={error}
       onRetry={reload}
      />
     </div>
    ) : products.length === 0 ? (
     <div className="mt-3 flex min-h-0 flex-1 flex-col overflow-y-auto scrollbar-custom">
      <ProductsEmptyState
       title="Todavía no hay productos"
       description="Cuando cargues el primero, va a aparecer en esta tabla."
      />
     </div>
    ) : (
     <>
      <div className="mt-5 shrink-0">
       <ProductsToolbar
        search={search}
        onSearchChange={(value) => {
         setSearch(value)
         resetPage()
        }}
        category={category}
        categories={categories}
        onCategoryChange={(value) => {
         setCategory(value)
         resetPage()
        }}
        activeFilter={activeFilter}
        onActiveFilterChange={(value) => {
         setActiveFilter(value)
         resetPage()
        }}
        sort={sort}
        onSortChange={(value) => {
         setSort(value)
         resetPage()
        }}
       />
      </div>

      {total === 0 ? (
       <div className="mt-3 flex min-h-0 flex-1 flex-col overflow-y-auto scrollbar-custom">
        <ProductsEmptyState
         actionLabel="Limpiar filtros"
         onAction={clearFilters}
        />
       </div>
      ) : (
       <>
        <div className="mt-3 hidden min-h-0 flex-1 flex-col min-[1281px]:flex">
         <ProductsTable
          products={pageItems}
          canManageProducts={isAdmin}
          onViewProduct={(product, mode) => setDetail({ product, mode })}
          onEditProduct={(product, mode) => setDetail({ product, mode })}
          onMovementsProduct={() => navigate('/movimientos')}
          onDeleteProduct={(product) => setDeleteTarget(product)}
          footer={<ProductsFooter variant="desktop" {...footerProps} />}
         />
        </div>

        <div className="mt-3 flex min-h-0 flex-1 flex-col gap-3 min-[1281px]:hidden">
          <ProductsCards
           products={pageItems}
           canManageProducts={isAdmin}
           onViewProduct={(product, mode) => setDetail({ product, mode })}
           onEditProduct={(product, mode) => setDetail({ product, mode })}
           onMovementsProduct={() => navigate('/movimientos')}
           onDeleteProduct={(product) => setDeleteTarget(product)}
          />
         <ProductsFooter variant="mobile" {...footerProps} />
        </div>
       </>
      )}
     </>
    )}
   </div>

   {newProductOpen && (
    <ProductDrawer
     categories={categoryOptions}
     initialValues={chatbotDraft}
     onClose={closeProductDrawer}
     onCreated={reload}
    />
   )}

   {detailOpen && (
    <ProductDetailDrawer
     product={detail?.product ?? stateProduct}
     initialMode={detail?.mode ?? 'view'}
     canManage={isAdmin}
     categories={categoryOptions}
     onClose={closeProductDrawer}
     onUpdated={handleProductUpdated}
     onDeleted={reload}
    />
   )}

   <ConfirmDialog
    open={Boolean(deleteTarget)}
    title="¿Eliminar este producto?"
    message={
     deleteTarget ? (
      <>
       Vas a eliminar <b>{deleteTarget.nombre}</b> ({deleteTarget.codigo}).
       Esta acción no se puede deshacer.
      </>
     ) : null
    }
    confirmLabel="Sí, eliminar"
    busy={deleting}
    onCancel={() => setDeleteTarget(null)}
    onConfirm={async () => {
     if (deleting || !deleteTarget) return
     setDeleting(true)
     try {
      await deleteProduct(deleteTarget.id)
      setDeleteTarget(null)
      reload()
     } catch {
      setDeleteTarget(null)
      reload()
     } finally {
      setDeleting(false)
     }
    }}
   />
   {importOpen && (
    <ImportProductsModal
     onClose={() => setImportOpen(false)}
     onImported={reload}
    />
   )}
  </>
 )
}
