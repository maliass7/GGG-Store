import { useState, useEffect, useRef } from "react";
import Layout from "@/components/Layout";
import CategoryCard from "@/components/CategoryCard";
import ProductCard from "@/components/ProductCard";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { usePromotions } from "../hooks/usePromotions";
import { useProducts } from "../hooks/useProducts";
import { useCategories } from "../hooks/useCategories";
import type { Product } from "../shared/types/product.types";
import { useBanners } from "../hooks/useBanners";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";

function ProductList({ title, products, isLoading }: { title: string; products: Product[]; isLoading: boolean }) {
  const scrollRef = useRef<HTMLDivElement>(null);

  const scroll = (direction: "left" | "right") => {
    if (scrollRef.current) {
      scrollRef.current.scrollBy({ left: direction === "left" ? -300 : 300, behavior: "smooth" });
    }
  };

  return (
    <section className="max-w-[1440px] mx-auto px-4 md:px-20 py-6 md:py-10">
      <h2 className="text-2xl md:text-3xl font-normal text-ggg-gray-600 dark:text-gray-200 mb-6 md:mb-8">{title}</h2>

      {isLoading ? (
        <div className="flex items-center justify-center h-48">
          <Loader2 size={40} className="animate-spin text-[#091D9E]" />
        </div>
      ) : (
        <div className="relative group">
          {/* Left Arrow */}
          <button 
            onClick={() => scroll("left")}
            className="hidden md:flex absolute -left-5 top-1/2 -translate-y-1/2 w-10 h-10 bg-white border border-[#091D9E] rounded-full items-center justify-center text-[#091D9E] shadow-sm z-10 opacity-0 group-hover:opacity-100 transition-opacity"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
          
          {/* Scroll Container */}
          <div ref={scrollRef} className="flex flex-row overflow-x-auto snap-x snap-mandatory scrollbar-hide gap-4 pb-4">
            {products.map((product) => (
              <div key={product.id} className="min-w-[220px] md:min-w-[260px] shrink-0 snap-start">
                <ProductCard
                  id={String(product.id)}
                  name={product.name}
                  price={product.price}
                  oldPrice={product.oldPrice ?? undefined}
                  discount={product.discountPercent ? Math.round(product.discountPercent) : undefined}
                  image={product.imageUrl ?? undefined}
                  images={product.images}
                  inStock={product.stockQuantity > 0}
                  stockQuantity={product.stockQuantity}
                  badge={product.oldPrice ? "DISCOUNT" : undefined}
                  colors={[]}
                />
              </div>
            ))}
          </div>

          {/* Right Arrow */}
          <button 
            onClick={() => scroll("right")}
            className="hidden md:flex absolute -right-5 top-1/2 -translate-y-1/2 w-10 h-10 bg-white border border-[#091D9E] rounded-full items-center justify-center text-[#091D9E] shadow-sm z-10 opacity-0 group-hover:opacity-100 transition-opacity"
          >
            <ChevronRight className="w-6 h-6" />
          </button>
        </div>
      )}
    </section>
  );
}

export default function Index() {
  const [currentSlide, setCurrentSlide] = useState(0);
  const categoryScrollRef = useRef<HTMLDivElement>(null);
  const { t } = useTranslation();

  const { data: banners, isLoading: bannersLoading } = useBanners();
  const { data: categoriesData, isLoading: categoriesLoading } = useCategories();
  const { data: promotions, isLoading: promotionsLoading } = usePromotions(10);
  const { data: newProductsData, isLoading: newProductsLoading } = useProducts({ limit: 10 });

  useEffect(() => {
    if (!banners || banners.length === 0) return;
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % banners.length);
    }, 15000);
    return () => clearInterval(timer);
  }, [banners, currentSlide]);

  const nextSlide = () => {
    if (!banners) return;
    setCurrentSlide((prev) => (prev + 1) % banners.length);
  };
  const prevSlide = () => {
    if (!banners) return;
    setCurrentSlide((prev) => (prev - 1 + banners.length) % banners.length);
  };

  const scrollCategories = (direction: "left" | "right") => {
    if (categoryScrollRef.current) {
      categoryScrollRef.current.scrollBy({
        left: direction === "left" ? -300 : 300,
        behavior: "smooth"
      });
    }
  };

  return (
    <Layout>
      <div className="pb-24 lg:pb-0 dark:bg-gray-900 min-h-screen">
        
        {/* Hero Banner */}
        <section className="max-w-[1440px] mx-auto px-4 md:px-20 pt-6 pb-2 md:py-10">
          <div className="relative bg-black rounded-lg overflow-hidden h-[220px] md:h-[400px]">
            {bannersLoading ? (
              <div className="flex items-center justify-center h-full bg-gray-900">
                <Loader2 size={40} className="animate-spin text-white opacity-50" />
              </div>
            ) : banners && banners.length > 0 ? (
              <>
                <Link 
                  to={banners[currentSlide]?.targetUrl || "#"}
                  className="absolute inset-0 flex items-center justify-between px-6 md:px-16"
                  {...(banners[currentSlide]?.targetUrl.startsWith('http') ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                >
                  <div className="text-white space-y-1 md:space-y-4 max-w-[60%] z-10 ml-8 md:ml-12">
                    <h1 className="text-2xl md:text-5xl font-normal leading-tight">
                      {banners[currentSlide]?.title}
                    </h1>
                    {banners[currentSlide]?.discount && (
                      <p className="text-base md:text-3xl font-bold text-[#EBBA1A]">
                        {t("home.discount")} {banners[currentSlide].discount.replace('-', '')}
                      </p>
                    )}
                    <p className="text-xs md:text-xl font-light opacity-80">
                      {banners[currentSlide]?.subtitle}
                    </p>
                  </div>
                  <div className="h-full flex items-center justify-end z-0">
                    {banners[currentSlide]?.imageUrl && (
                      <img
                        key={banners[currentSlide].id}
                        src={banners[currentSlide].imageUrl}
                        alt={banners[currentSlide].title}
                        className="h-[140px] md:h-4/5 object-contain -translate-x-2 md:-translate-x-10 transition-opacity duration-300"
                      />
                    )}
                  </div>
                </Link>
                
                {/* Navigation Arrows (десктоп) */}
                {banners.length > 1 && (
                  <>
                    <button 
                      onClick={prevSlide}
                      className="hidden md:block absolute left-4 top-1/2 -translate-y-1/2 p-2 hover:scale-110 transition-transform z-20"
                      aria-label={t("home.prevBanner")}
                    >
                      <ChevronLeft className="w-10 h-10 text-white stroke-1 opacity-70 hover:opacity-100 transition-opacity" />
                    </button>
                    <button 
                      onClick={nextSlide}
                      className="hidden md:block absolute right-4 top-1/2 -translate-y-1/2 p-2 hover:scale-110 transition-transform z-20"
                      aria-label={t("home.nextBanner")}
                    >
                      <ChevronRight className="w-10 h-10 text-white stroke-1 opacity-70 hover:opacity-100 transition-opacity" />
                    </button>
                  </>
                )}
              </>
            ) : null}
          </div>
        </section>

        {/* Categories */}
        <section className="max-w-[1440px] mx-auto px-4 md:px-20 py-6 md:py-10">
          <h2 className="text-2xl md:text-3xl font-normal text-ggg-gray-600 dark:text-gray-200 mb-6 md:mb-8">{t("home.catalog")}</h2>
          {categoriesLoading ? (
            <div className="flex items-center justify-center h-32">
              <Loader2 size={32} className="animate-spin text-[#091D9E]" />
            </div>
          ) : (
            <div className="relative group">
              <button 
                onClick={() => scrollCategories("left")}
                className="hidden md:flex absolute -left-5 top-1/2 -translate-y-1/2 w-10 h-10 bg-white border border-[#091D9E] rounded-full items-center justify-center text-[#091D9E] shadow-sm z-10 opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
              
              <div 
                ref={categoryScrollRef}
                className="flex flex-row overflow-x-auto snap-x snap-mandatory scrollbar-hide gap-6 py-4 w-full"
              >
                {(categoriesData ?? []).map((category) => (
                  <div key={category.id} className="min-w-[130px] shrink-0 snap-start">
                    <CategoryCard category={category} />
                  </div>
                ))}
              </div>

              <button 
                onClick={() => scrollCategories("right")}
                className="hidden md:flex absolute -right-5 top-1/2 -translate-y-1/2 w-10 h-10 bg-white border border-[#091D9E] rounded-full items-center justify-center text-[#091D9E] shadow-sm z-10 opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            </div>
          )}
        </section>

        {/* Promotions */}
        <ProductList 
          title={t("home.promotions")}
          products={promotions ?? []} 
          isLoading={promotionsLoading} 
        />

        {/* New Products */}
        <ProductList 
          title={t("home.newProducts")}
          products={newProductsData?.data ?? []} 
          isLoading={newProductsLoading} 
        />

      </div>
    </Layout>
  );
}
