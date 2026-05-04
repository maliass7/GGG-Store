import { useState } from "react";
import { Heart, ShoppingCart, ChevronLeft, ChevronRight } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useCart } from "../hooks/useCart";
import { useFavorites } from "../hooks/useFavorites";
import { useTranslation } from "react-i18next";

interface ProductCardProps {
  id: string;
  name: string;
  price: number;
  oldPrice?: number;
  discount?: number;
  image?: string;
  images?: { id: number; url: string; isMain: boolean; sortOrder: number }[];
  inStock: boolean;
  badge?: "NEW" | "DISCOUNT";
  colors?: string[];
  stockQuantity?: number;
}

export default function ProductCard({
  id,
  name,
  price,
  oldPrice,
  discount,
  image,
  images = [],
  inStock,
  badge,
  colors = [],
  stockQuantity = 0,
}: ProductCardProps) {
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const { items: cartItems, addItem } = useCart();
  const { toggleFavorite, isFavorite } = useFavorites();
  const { t } = useTranslation();
  const navigate = useNavigate();

  const numId = Number(id);
  const favorite = isFavorite(numId);
  const inCart = cartItems.some(i => i.productId === numId);

  // Формируем динамический массив изображений
  const imagesList = images.length > 0 
    ? [...images].sort((a, b) => a.sortOrder - b.sortOrder).map(i => i.url)
    : (image ? [image] : ["/placeholder-product.png"]);

  const handlePrevImage = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setCurrentImageIndex((prev) => (prev > 0 ? prev - 1 : imagesList.length - 1));
  };

  const handleNextImage = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setCurrentImageIndex((prev) => (prev < imagesList.length - 1 ? prev + 1 : 0));
  };

  // Fallback on missing stockQuantity mapping when inStock is forced true
  const actualStock = stockQuantity === 0 && inStock ? 100 : stockQuantity;

  const handleAddToCart = (e: React.MouseEvent) => {
    e.preventDefault();
    if (inCart) {
      navigate('/cart');
      return;
    }
    addItem({
      productId: numId,
      name,
      price,
      oldPrice,
      quantity: 1,
      imageUrl: image ?? null,
      stockQuantity: actualStock,
    });
  };

  const handleToggleFavorite = (e: React.MouseEvent) => {
    e.preventDefault();
    toggleFavorite({
      id: numId,
      name,
      price,
      oldPrice: oldPrice || null,
      imageUrl: image || null,
      images,
      // Сохраняем РЕАЛЬНЫЙ сток, а не подстраховочный actualStock (100),
      // иначе в Избранном кнопка "В корзину" всегда будет считаться активной.
      stockQuantity: stockQuantity,
    });
  };

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg overflow-hidden group relative h-full flex flex-col border border-transparent hover:border-[#E8E8E8] dark:hover:border-gray-600 dark:border-gray-700 hover:shadow-lg transition-all">
      {/* Badges */}
      {badge === "NEW" && (
        <div className="absolute top-4 right-4 z-10 px-3 py-1 rounded bg-green-500 text-white text-sm font-medium">
          NEW
        </div>
      )}
      {(discount != null && Number(discount) > 0 || (oldPrice && oldPrice > price)) && (
        <div className={`absolute top-4 ${badge === "NEW" ? "right-20" : "right-4"} z-10 px-3 py-1 rounded bg-yellow-500 text-black text-sm font-medium`}>
          -{discount != null && Number(discount) > 0
            ? Math.round(Number(discount))
            : Math.round(((oldPrice! - price) / oldPrice!) * 100)}%
        </div>
      )}

      {/* Image Carousel */}
      <div className="relative h-48 flex-shrink-0 group/carousel flex items-center justify-center p-4">
        <Link to={`/product/${id}`} className="block relative w-full h-full">
          <img
            src={imagesList[currentImageIndex]}
            alt={name}
            className="w-full h-full object-contain transition-opacity duration-300"
          />
        </Link>

        {imagesList.length > 1 && (
          <>
            <button
              onClick={handlePrevImage}
              className="absolute left-2 top-1/2 -translate-y-1/2 w-7 h-7 bg-white/90 rounded-full flex items-center justify-center opacity-0 group-hover/carousel:opacity-100 shadow-sm transition-all z-10 hover:bg-white hover:scale-110"
            >
              <ChevronLeft className="w-4 h-4 text-gray-700" />
            </button>
            <button
              onClick={handleNextImage}
              className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 bg-white/90 rounded-full flex items-center justify-center opacity-0 group-hover/carousel:opacity-100 shadow-sm transition-all z-10 hover:bg-white hover:scale-110"
            >
              <ChevronRight className="w-4 h-4 text-gray-700" />
            </button>
            
            {/* Carousel Dots */}
            <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex gap-1.5 z-10">
              {imagesList.map((_, idx) => (
                <button
                  key={idx}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setCurrentImageIndex(idx);
                  }}
                  className={`w-1.5 h-1.5 rounded-full transition-colors ${
                    idx === currentImageIndex ? "bg-[#091D9E]" : "bg-gray-300/80 hover:bg-gray-400"
                  }`}
                />
              ))}
            </div>
          </>
        )}

        {/* Color dots indicator (если мы показываем цвета для одежды/смартфонов, но нет фоток) */}
        {imagesList.length <= 1 && colors && colors.length > 0 && (
          <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex gap-1 z-10">
            {colors.map((color, idx) => (
              <div
                key={idx}
                className={`w-2 h-2 rounded-full ${idx === 0 ? "bg-ggg-blue" : "bg-ggg-gray-600"}`}
              />
            ))}
          </div>
        )}
      </div>

      {/* Content */}
      <div className="p-4 flex-1 flex flex-col">
        <Link to={`/product/${id}`}>
          <h3 className="text-sm md:text-base font-normal text-ggg-gray-600 dark:text-gray-200 hover:text-ggg-purple transition-colors line-clamp-2 mb-2">
            {name}
          </h3>
        </Link>

        {/* Stock Status */}
        <p className={`text-xs font-light ${inStock ? "text-green-600" : "text-ggg-gray-400 dark:text-gray-500"}`}>
          {inStock ? t("catalog.inStock") : t("catalog.outOfStock")}
        </p>

        {/* Нижний блок, прижатый к низу */}
        <div className="mt-auto pt-4 space-y-3">
          {/* Price and Actions */}
          <div className="flex items-center justify-between">
            <div className="flex flex-col">
              <div className="flex items-baseline gap-2">
                <span className="text-lg font-medium text-ggg-gray-600 dark:text-white">
                  {price.toLocaleString("ru-RU")} ₽
                </span>
              </div>
              {oldPrice && (
                <span className="text-sm text-ggg-gray-300 dark:text-gray-500 line-through">
                  {oldPrice.toLocaleString("ru-RU")} ₽
                </span>
              )}
            </div>

            <button
              onClick={handleToggleFavorite}
              className={`p-2 rounded-lg transition-colors ${
                favorite 
                  ? "text-[#750DC5] hover:bg-[#750DC5]/10 dark:hover:bg-[#750DC5]/20" 
                  : "text-ggg-gray-500 dark:text-gray-400 hover:bg-ggg-gray-50 dark:hover:bg-gray-700"
              }`}
              aria-label={t("catalog.addToFavorites")}
            >
              <Heart 
                className="w-5 h-5 transition-transform active:scale-75" 
                fill={favorite ? "currentColor" : "none"} 
              />
            </button>
          </div>

          {(() => {
            const outOfStock = !inStock || stockQuantity <= 0;
            return (
              <button
                onClick={handleAddToCart}
                disabled={outOfStock && !inCart}
                className={`w-full py-2.5 px-4 rounded-lg font-medium text-sm transition-colors flex items-center justify-center whitespace-nowrap 
                  ${inCart 
                    ? "bg-green-100 hover:bg-green-200 text-green-700 dark:bg-green-900/40 dark:text-green-400 border border-green-200 dark:border-green-800" 
                    : "bg-[#091D9E] hover:bg-[#0a1a8a] text-white disabled:bg-gray-300 dark:disabled:bg-gray-600 dark:disabled:text-gray-400 disabled:cursor-not-allowed"}
                `}
              >
                {inCart ? t("catalog.inCart") : (outOfStock ? t("catalog.outOfStock") : t("catalog.addToCart"))}
              </button>
            );
          })()}
        </div>
      </div>
    </div>
  );
}
