import { ArrowLeft, PackageOpen, Tag } from 'lucide-react'
import ActiveBadge from '../../products/ActiveBadge/ActiveBadge'
import { formatPrice } from '../../../features/products/utils/format'

const numberFormat = new Intl.NumberFormat('es-AR')

function EmptyProducts() {
  return (
    <div className="mt-4 rounded-lg border border-dashed border-cream-300 bg-white px-6 py-12 text-center">
      <PackageOpen className="mx-auto text-brown-400" size={26} />
      <p className="mt-3 text-sm font-semibold text-brown-700">
        Esta categoría no tiene productos asociados
      </p>
      <p className="mt-1 text-xs text-brown-500">
        Cuando asignes productos a esta categoría, van a aparecer acá.
      </p>
    </div>
  )
}

function ProductStatus({ product }) {
  return (
    <span className="flex items-center gap-2">
      <ActiveBadge activo={product.activo} />
    </span>
  )
}

/**
 * Detalle de una categoría con el listado de sus productos.
 * Solo lectura: reutiliza los datos que ya carga la pantalla.
 *
 * @param {object}   props
 * @param {object}   props.category
 * @param {Array}    props.products
 * @param {Function} props.onBack
 */
export default function CategoryProductsPanel({ category, products, onBack }) {
  const count = products.length
  const activos = products.filter((product) => product.activo).length
  const inactivos = count - activos

  return (
    <section aria-labelledby="category-products-title" className="mt-5">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 rounded text-[12px] font-semibold text-rust-600 transition-colors hover:text-rust-700 hover:underline hover:decoration-2 hover:underline-offset-4"
      >
        <ArrowLeft size={15} />
        Volver a categorías
      </button>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-cream-100 text-rust-600">
          <Tag size={18} />
        </span>
        <div className="min-w-0">
          <h2
            id="category-products-title"
            className="truncate text-lg font-bold tracking-tight text-brown-900"
          >
            {category.nombre}
          </h2>
          <p className="text-xs text-brown-500">
            {count === 0
              ? 'Sin productos'
              : `${count} ${count === 1 ? 'producto' : 'productos'} · ${activos} ${activos === 1 ? 'activo' : 'activos'} · ${inactivos} ${inactivos === 1 ? 'inactivo' : 'inactivos'}`}
          </p>
        </div>
      </div>

      {category.descripcion && (
        <p className="mt-2 text-sm text-brown-600">{category.descripcion}</p>
      )}

      {count === 0 ? (
        <EmptyProducts />
      ) : (
        <>
          {/* Escritorio: tabla con scroll horizontal si hace falta. */}
          <div className="mt-4 hidden overflow-hidden rounded-lg border border-cream-200 bg-white min-[900px]:block">
            <div className="overflow-x-auto scrollbar-custom">
              <table className="w-full min-w-[620px] border-collapse">
                <thead>
                  <tr>
                    {['Producto', 'Código', 'Precio venta', 'Stock', 'Estado'].map(
                      (label, index) => (
                        <th
                          key={label}
                          className={`h-10 bg-espresso px-3 text-[12.5px] font-bold text-cream-50 ${
                            index >= 2 && index <= 3 ? 'text-right' : 'text-left'
                          }`}
                        >
                          {label}
                        </th>
                      ),
                    )}
                  </tr>
                </thead>
                <tbody>
                  {products.map((product) => (
                    <tr
                      key={product.id}
                      className={`border-t border-cream-200 transition-colors odd:bg-white even:bg-alabaster hover:bg-[#f2eae1] ${
                        product.activo ? '' : 'text-brown-500'
                      }`}
                    >
                      <td className="px-3 py-2.5">
                        <p className="truncate text-[12.5px] font-semibold text-brown-900">
                          {product.nombre}
                        </p>
                        {product.descripcion && (
                          <p className="truncate text-[11px] text-brown-500">
                            {product.descripcion}
                          </p>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-[12px] tabular-nums text-brown-600">
                        {product.codigo}
                      </td>
                      <td className="px-3 py-2.5 text-right text-[12.5px] font-semibold tabular-nums">
                        {formatPrice(product.precioVenta)}
                      </td>
                      <td className="px-3 py-2.5 text-right text-[12.5px] tabular-nums text-brown-600">
                        {numberFormat.format(product.stockActual)} un.
                      </td>
                      <td className="px-3 py-2.5">
                        <ProductStatus product={product} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Móvil: mismas filas apiladas. */}
          <ul className="mt-4 divide-y divide-cream-200 overflow-hidden rounded-lg border border-cream-200 bg-white min-[900px]:hidden">
            {products.map((product) => (
              <li
                key={product.id}
                className={`px-4 py-3 ${product.activo ? '' : 'bg-alabaster'}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-brown-900">
                      {product.nombre}
                    </p>
                    <p className="text-xs text-brown-500">{product.codigo}</p>
                  </div>
                  <ProductStatus product={product} />
                </div>
                <div className="mt-2 flex items-center justify-between text-xs text-brown-600">
                  <span className="tabular-nums">
                    {formatPrice(product.precioVenta)}
                  </span>
                  <span className="tabular-nums">
                    Stock: {numberFormat.format(product.stockActual)} un.
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}
