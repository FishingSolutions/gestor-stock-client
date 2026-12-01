import { useMemo, useState } from 'react'
import { Eye, PackageCheck, Pencil, RefreshCw, TriangleAlert } from 'lucide-react'
import ErrorState from '../../components/ui/ErrorState/ErrorState'
import ActiveBadge from '../../components/products/ActiveBadge/ActiveBadge'
import ProductDetailDrawer from '../../components/products/ProductDetailDrawer/ProductDetailDrawer'
import StockMeter from '../../components/products/StockMeter/StockMeter'
import StockTag from '../../components/products/StockTag/StockTag'
import { useProducts } from '../../features/products/hooks/useProducts'
import { summarizeLowStock } from '../../features/products/utils/dashboard'
import { formatPrice } from '../../features/products/utils/format'
import { useAuth } from '../../context/AuthContext'

const numberFormat = new Intl.NumberFormat('es-AR')

const rowToneClassName = {
  empty: 'bg-stock-red-bg/50',
  critical: 'bg-stock-amber-bg/40',
  low: 'bg-stock-amber-bg/25',
}

function SummaryCard({ label, value, tone, ariaLabel }) {
  return (
    <div
      aria-label={ariaLabel}
      className="rounded-lg border border-cream-200 bg-white px-3.5 py-2.5"
    >
      <p className="text-[10.5px] font-semibold uppercase tracking-wide text-brown-500">
        {label}
      </p>
      <p className={`mt-0.5 text-xl font-bold tabular-nums ${tone}`}>{value}</p>
    </div>
  )
}

function StockBajoSkeleton() {
  return (
    <div aria-busy="true" aria-live="polite" className="mt-4 flex flex-col gap-2">
      <span className="sr-only">Cargando productos con stock bajo...</span>
      {Array.from({ length: 4 }, (_, index) => (
        <span key={index} className="h-14 animate-pulse rounded-lg bg-white" />
      ))}
    </div>
  )
}

function EmptyStockBajo() {
  return (
    <div className="mt-5 rounded-lg border border-dashed border-cream-300 bg-white px-6 py-14 text-center">
      <PackageCheck className="mx-auto text-stock-green" size={30} />
      <p className="mt-3 text-sm font-semibold text-brown-700">
        No hay productos con stock bajo
      </p>
      <p className="mt-1 text-xs text-brown-500">
        Todo el inventario activo tiene stock por encima del mínimo.
      </p>
    </div>
  )
}

function StockInfo({ product }) {
  return (
    <div className="flex items-center gap-2">
      <p className="shrink-0 text-[12.5px] tabular-nums text-brown-700">
        <b className="font-bold text-brown-900">{numberFormat.format(product.stockActual)}</b>
        {' / '}
        {product.stockMinimo > 0 ? numberFormat.format(product.stockMinimo) : '—'} un.
      </p>
      <StockMeter
        product={product}
        level={product.level}
        className="w-[72px] shrink-0"
      />
    </div>
  )
}

function MinStock({ product }) {
  return product.stockMinimo > 0 ? (
    <span className="tabular-nums">{numberFormat.format(product.stockMinimo)} un.</span>
  ) : (
    <span className="text-brown-400">Sin mínimo</span>
  )
}

/**
 * Sección "Stock bajo": productos activos que necesitan reposición, con el
 * mismo criterio que el dashboard (getStockLevel / summarizeLowStock).
 */
export default function StockBajoPage() {
  const { products, loading, error, reload } = useProducts()
  const { profile } = useAuth()
  const isAdmin = profile?.rol?.toLowerCase() === 'administrador'
  const [detail, setDetail] = useState(null)

  const summary = useMemo(() => summarizeLowStock(products), [products])

  const categoryOptions = useMemo(() => {
    const byId = new Map()
    products.forEach((product) => {
      if (product.idCategoria) byId.set(product.idCategoria, product.categoria)
    })
    return [...byId.entries()]
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label, 'es'))
  }, [products])

  const detailProduct = detail
    ? products.find((product) => product.id === detail.productId) ?? null
    : null

  const openDetail = (product, mode) => setDetail({ productId: product.id, mode })

  const closeDetail = () => setDetail(null)

  const handleUpdated = () => {
    reload()
    closeDetail()
  }

  const handleDeleted = () => {
    reload()
    closeDetail()
  }

  return (
    <>
      <div className="mx-auto flex h-full min-h-0 w-full max-w-[1460px] flex-col overflow-y-auto px-4 py-4 min-[900px]:px-7 min-[900px]:py-6">
        <header className="flex shrink-0 flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold text-rust-600">Inventario / Alertas</p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-rust-600">
              Stock bajo
            </h1>
            <p className="mt-1 text-sm text-brown-500">
              Productos activos que necesitan reposición, ordenados por prioridad.
            </p>
          </div>
          <button
            type="button"
            onClick={reload}
            aria-label="Actualizar listado"
            className="flex items-center gap-2 rounded bg-cream-200 px-3.5 py-2 text-[12.5px] font-semibold text-brown-700 transition-colors hover:bg-cream-300"
          >
            <RefreshCw size={15} />
            Actualizar
          </button>
        </header>

        {!loading && !error && (
          <div className="mt-4 grid shrink-0 grid-cols-1 gap-2 min-[520px]:grid-cols-3">
            <SummaryCard
              label="Para reponer"
              value={numberFormat.format(summary.total)}
              tone="text-brown-900"
              ariaLabel={`Para reponer: ${summary.total}`}
            />
            <SummaryCard
              label="Sin stock"
              value={numberFormat.format(summary.out)}
              tone="text-stock-red"
              ariaLabel={`Sin stock: ${summary.out}`}
            />
            <SummaryCard
              label="Stock bajo"
              value={numberFormat.format(summary.low)}
              tone="text-stock-amber"
              ariaLabel={`Stock bajo: ${summary.low}`}
            />
          </div>
        )}

        {loading ? (
          <StockBajoSkeleton />
        ) : error ? (
          <div className="mt-5">
            <ErrorState
              title="No pudimos cargar los productos"
              error={error}
              onRetry={reload}
            />
          </div>
        ) : summary.total === 0 ? (
          <EmptyStockBajo />
        ) : (
          <>
            {/* Escritorio */}
            <div className="mt-4 hidden overflow-hidden rounded-lg border border-cream-200 bg-white min-[900px]:block">
              <div className="overflow-x-auto scrollbar-custom">
                <table className="w-full min-w-[980px] border-collapse">
                  <thead>
                    <tr>
                      {[
                        ['Producto', 'text-left'],
                        ['Código', 'text-left'],
                        ['Categoría', 'text-left'],
                        ['Precio', 'text-right'],
                        ['Stock actual / mínimo', 'text-left'],
                        ['Estado', 'text-left'],
                        ['Acciones', 'text-right'],
                      ].map(([label, align]) => (
                        <th
                          key={label}
                          className={`h-10 bg-espresso px-3 text-[12.5px] font-bold text-cream-50 ${align}`}
                        >
                          {label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {summary.products.map((product) => (
                      <tr
                        key={product.id}
                        className={`border-t border-cream-200 ${rowToneClassName[product.level.code] ?? ''}`}
                      >
                        <td className="px-3 py-2.5">
                          <button
                            type="button"
                            onClick={() => openDetail(product, 'view')}
                            className="block max-w-full text-left"
                          >
                            <p className="truncate text-[12.5px] font-semibold text-brown-900 hover:underline hover:decoration-2 hover:underline-offset-4">
                              {product.nombre}
                            </p>
                            <p className="truncate text-[11px] text-brown-500">
                              {product.descripcion || 'Sin descripción'}
                            </p>
                          </button>
                        </td>
                        <td className="px-3 py-2.5 text-[12px] tabular-nums text-brown-600">
                          {product.codigo}
                        </td>
                        <td className="px-3 py-2.5 text-[12px] text-brown-600">
                          {product.categoria || 'Sin categoría'}
                        </td>
                        <td className="px-3 py-2.5 text-right text-[12.5px] font-semibold tabular-nums">
                          {formatPrice(product.precioVenta)}
                        </td>
                        <td className="px-3 py-2.5">
                          <StockInfo product={product} />
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <StockTag level={product.level} />
                            <ActiveBadge activo={product.activo} />
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              aria-label={`Ver ${product.nombre}`}
                              onClick={() => openDetail(product, 'view')}
                              className="inline-flex h-7 w-7 items-center justify-center rounded text-brown-500 transition-colors hover:bg-cream-200 hover:text-brown-900"
                            >
                              <Eye size={15} />
                            </button>
                            {isAdmin && (
                              <button
                                type="button"
                                aria-label={`Editar ${product.nombre}`}
                                onClick={() => openDetail(product, 'edit')}
                                className="inline-flex h-7 w-7 items-center justify-center rounded text-brown-500 transition-colors hover:bg-cream-200 hover:text-brown-900"
                              >
                                <Pencil size={15} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Móvil */}
            <ul className="mt-4 flex flex-col gap-2 min-[900px]:hidden">
              {summary.products.map((product) => (
                <li
                  key={product.id}
                  className={`rounded-lg border border-cream-200 px-4 py-3 ${
                    product.level.code === 'empty' ? 'bg-stock-red-bg/50' : 'bg-white'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => openDetail(product, 'view')}
                      className="min-w-0 text-left"
                    >
                      <p className="truncate text-sm font-semibold text-brown-900">
                        {product.nombre}
                      </p>
                      <p className="text-xs text-brown-500">{product.codigo}</p>
                    </button>
                    <div className="flex shrink-0 flex-wrap justify-end gap-1.5">
                      <StockTag level={product.level} />
                      <ActiveBadge activo={product.activo} />
                    </div>
                  </div>

                  <p className="mt-2 text-xs text-brown-600">
                    {product.descripcion || 'Sin descripción'}
                  </p>

                  <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-[11.5px] text-brown-600">
                    <div className="flex justify-between gap-2">
                      <dt className="text-brown-500">Categoría</dt>
                      <dd className="truncate text-right">{product.categoria || 'Sin categoría'}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-brown-500">Precio</dt>
                      <dd className="tabular-nums">{formatPrice(product.precioVenta)}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-brown-500">Stock actual</dt>
                      <dd className="tabular-nums">{numberFormat.format(product.stockActual)} un.</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-brown-500">Stock mínimo</dt>
                      <dd className="tabular-nums">
                        <MinStock product={product} />
                      </dd>
                    </div>
                  </dl>

                  <div className="mt-3 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => openDetail(product, 'view')}
                      className="inline-flex h-8 items-center gap-1.5 rounded bg-cream-100 px-3 text-[12px] font-semibold text-brown-700 transition-colors hover:bg-cream-200"
                    >
                      <Eye size={14} />
                      Ver
                    </button>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => openDetail(product, 'edit')}
                        className="inline-flex h-8 items-center gap-1.5 rounded bg-rust-600 px-3 text-[12px] font-semibold text-cream-50 transition-colors hover:bg-rust-700"
                      >
                        <Pencil size={14} />
                        Editar
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>

            <p className="mt-3 flex items-center gap-1.5 text-[11px] text-brown-400">
              <TriangleAlert size={13} />
              Los productos inactivos no se incluyen en las alertas de reposición.
            </p>
          </>
        )}
      </div>

      {detailProduct && (
        <ProductDetailDrawer
          product={detailProduct}
          initialMode={detail?.mode ?? 'view'}
          canManage={isAdmin}
          categories={categoryOptions}
          onClose={closeDetail}
          onUpdated={handleUpdated}
          onDeleted={handleDeleted}
        />
      )}
    </>
  )
}
