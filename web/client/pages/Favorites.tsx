import Layout from "@/components/Layout";
import { Link } from "react-router-dom";
import { Heart } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useQueries } from "@tanstack/react-query";
import { useFavorites } from "@/hooks/useFavorites";
import { getProductById } from "@/shared/api/products.api";
import ProductCard from "@/components/ProductCard";

export default function Favorites() {
  const { t } = useTranslation();
  const { items } = useFavorites();

  // Подтягиваем актуальные данные по каждому избранному товару с бэкенда,
  // чтобы обновлять stockQuantity и не зависеть от устаревшего кэша в localStorage.
  const productQueries = useQueries({
    queries: items.map((p) => ({
      queryKey: ["product", p.id],
      queryFn: () => getProductById(p.id),
      staleTime: 60 * 1000,
    })),
  });

  const freshStockById = new Map<number, number>();
  productQueries.forEach((q, i) => {
    const target = items[i];
    if (q.data && target) {
      freshStockById.set(target.id, q.data.stockQuantity);
    }
  });

  return (
    <Layout>
      <div className="max-w-[1440px] mx-auto px-4 md:px-10 lg:px-20 py-6 md:py-10">
        <div className="flex items-center gap-3 md:gap-4 mb-6 md:mb-8 text-sm md:text-base">
          <Link to="/" className="text-ggg-gray-300 hover:text-ggg-gray-600 dark:hover:text-white transition-colors">{t("favorites.breadcrumbHome")}</Link>
          <span className="text-ggg-gray-300">/</span>
          <span className="text-ggg-gray-600 dark:text-gray-300 transition-colors">{t("favorites.title")}</span>
        </div>

        <h1 className="text-2xl md:text-3xl font-normal text-ggg-gray-600 dark:text-white mb-6 md:mb-8 transition-colors">{t("favorites.title")}</h1>

        {items.length === 0 ? (
          <div className="min-h-[400px] md:min-h-[500px] flex items-center justify-center">
            <div className="text-center space-y-4 md:space-y-6 px-4">
              <div className="w-24 h-24 md:w-32 md:h-32 mx-auto mb-4 md:mb-6 flex items-center justify-center">
                <Heart className="w-full h-full text-ggg-purple" strokeWidth={1.5} />
              </div>
              <h2 className="text-xl md:text-2xl font-normal text-ggg-gray-600 dark:text-gray-200 transition-colors">{t("favorites.empty")}</h2>
              <p className="text-base md:text-lg text-ggg-gray-500 dark:text-gray-400 transition-colors">
                {t("favorites.emptyHint")}
              </p>
              <Link
                to="/"
                className="inline-block bg-ggg-blue hover:bg-ggg-blue/90 text-white py-3 px-6 md:px-8 rounded-lg text-sm md:text-base font-medium transition-colors"
              >
                {t("favorites.goToCatalog")}
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-4 lg:gap-6">
            {items.map((product) => {
              const freshStock = freshStockById.get(product.id);
              const effectiveStock = freshStock ?? product.stockQuantity;
              return (
                <ProductCard
                  key={product.id}
                  id={String(product.id)}
                  name={product.name}
                  price={product.price}
                  oldPrice={product.oldPrice ?? undefined}
                  image={product.imageUrl ?? undefined}
                  images={product.images}
                  inStock={effectiveStock > 0}
                  stockQuantity={effectiveStock}
                />
              );
            })}
          </div>
        )}
      </div>
    </Layout>
  );
}
