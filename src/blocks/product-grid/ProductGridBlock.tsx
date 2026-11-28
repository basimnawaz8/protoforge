import { ShoppingBag, Heart } from 'lucide-react'
import type { BlockConfig } from '../types'

interface ProductItem {
  id: string
  name: string
  price: string
  originalPrice?: string
  badge?: string
  rating?: number
  reviewsCount?: number
  imageUrl?: string
  category?: string
}

interface ProductGridProps {
  title?: string
  subtitle?: string
  label?: string
  ctaText?: string
  items?: ProductItem[]
}

const defaultProducts: ProductItem[] = [
  {
    id: 'prod-1',
    name: 'Minimalist Cashmere Overcoat',
    price: '$890.00',
    badge: 'New Season',
    rating: 5,
    reviewsCount: 38,
    category: 'Outerwear',
    imageUrl: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=600&q=80',
  },
  {
    id: 'prod-2',
    name: 'Structured Leather Weekender',
    price: '$640.00',
    originalPrice: '$750.00',
    badge: 'Limited Edition',
    rating: 5,
    reviewsCount: 64,
    category: 'Leather Goods',
    imageUrl: 'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?auto=format&fit=crop&w=600&q=80',
  },
  {
    id: 'prod-3',
    name: 'Tailored Silk Blend Trousers',
    price: '$380.00',
    rating: 4,
    reviewsCount: 22,
    category: 'Apparel',
    imageUrl: 'https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=600&q=80',
  },
  {
    id: 'prod-4',
    name: 'Architectural Sculptural Mule',
    price: '$460.00',
    badge: 'Bestseller',
    rating: 5,
    reviewsCount: 89,
    category: 'Footwear',
    imageUrl: 'https://images.unsplash.com/photo-1543163521-1bf539c55dd2?auto=format&fit=crop&w=600&q=80',
  },
]

export function ProductGridBlock({ block }: { block: BlockConfig }) {
  const props = block.props as ProductGridProps
  const label = props.label || 'Curated Collection'
  const title = props.title || 'Exceptional Craftsmanship'
  const subtitle = props.subtitle || 'Timeless silhouettes crafted from ethically sourced premium materials.'
  const items = Array.isArray(props.items) && props.items.length > 0 ? props.items : defaultProducts

  return (
    <section className="px-6 @md:px-10 py-16 @md:py-24 bg-bg-0">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col @md:flex-row items-start @md:items-end justify-between gap-4 mb-10 pb-4 border-b border-border-subtle">
          <div>
            {label && (
              <span className="text-[11px] font-bold text-indigo-400 uppercase tracking-widest block mb-2 font-mono">
                {label}
              </span>
            )}
            <h2 className="text-2xl @md:text-3xl font-bold text-text-0 tracking-tight">{title}</h2>
            {subtitle && <p className="text-sm text-text-2 mt-1 max-w-xl">{subtitle}</p>}
          </div>

          <button className="text-sm font-semibold text-indigo-400 hover:text-indigo-300 flex items-center gap-1.5 transition-colors">
            <span>View All Products</span>
            <span>&rarr;</span>
          </button>
        </div>

        {/* Product Cards Grid */}
        <div className="grid grid-cols-1 @sm:grid-cols-2 @lg:grid-cols-4 gap-6">
          {items.map((prod) => (
            <div
              key={prod.id}
              className="group flex flex-col rounded-xl overflow-hidden bg-bg-2 border border-border-default hover:border-indigo-500/40 transition-all hover:shadow-xl hover:shadow-black/30"
            >
              {/* Product Image Stage */}
              <div className="aspect-[3/4] w-full bg-bg-3 relative overflow-hidden">
                {prod.imageUrl ? (
                  <img
                    src={prod.imageUrl}
                    alt={prod.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-text-3 font-mono text-xs">
                    Product Image
                  </div>
                )}

                {/* Badge Tag */}
                {prod.badge && (
                  <div className="absolute top-3 left-3 px-2.5 py-1 rounded-full text-[10px] font-bold tracking-wider uppercase bg-bg-1/90 backdrop-blur-md text-text-0 border border-border-default">
                    {prod.badge}
                  </div>
                )}

                {/* Wishlist Button */}
                <button className="absolute top-3 right-3 w-8 h-8 rounded-full bg-bg-1/80 backdrop-blur-md border border-border-default flex items-center justify-center text-text-2 hover:text-rose-400 transition-colors opacity-0 group-hover:opacity-100">
                  <Heart className="w-4 h-4" />
                </button>
              </div>

              {/* Product Details */}
              <div className="p-4 flex flex-col flex-1 justify-between gap-3">
                <div>
                  {prod.category && (
                    <span className="text-[10px] font-mono text-text-3 uppercase tracking-wider block mb-1">
                      {prod.category}
                    </span>
                  )}
                  <h3 className="text-sm font-semibold text-text-0 line-clamp-1 group-hover:text-indigo-400 transition-colors">
                    {prod.name}
                  </h3>
                </div>

                <div className="pt-2 border-t border-border-subtle flex items-center justify-between">
                  <div className="flex items-baseline gap-2">
                    <span className="text-base font-bold text-text-0 font-mono">{prod.price}</span>
                    {prod.originalPrice && (
                      <span className="text-xs text-text-3 line-through font-mono">{prod.originalPrice}</span>
                    )}
                  </div>

                  <button className="p-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white transition-colors shadow-sm">
                    <ShoppingBag className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
