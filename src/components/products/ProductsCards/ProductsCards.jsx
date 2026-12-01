import ProductCard from './ProductCard'

export default function ProductsCards({
  products,
  canManageProducts = false,
  onViewProduct,
  onEditProduct,
  onMovementsProduct,
  onDeleteProduct,
}) {
 return (
  <div className="grid min-h-0 flex-1 auto-rows-min grid-cols-1 content-start gap-3 overflow-y-auto scrollbar-custom sm:grid-cols-2 min-[1281px]:hidden">
   {products.map((product) => (
      <ProductCard
        key={product.id}
        product={product}
        canManage={canManageProducts}
        onView={() => onViewProduct?.(product, 'view')}
        onEdit={() => onEditProduct?.(product, 'edit')}
        onMovements={() => onMovementsProduct?.(product)}
        onDelete={() => onDeleteProduct?.(product)}
      />
   ))}
  </div>
 )
}
