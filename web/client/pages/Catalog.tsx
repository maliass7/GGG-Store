import { useState, useMemo, useEffect } from "react";
import { Link, useParams, useNavigate, useSearchParams } from "react-router-dom";
import Layout from "@/components/Layout";
import { useTranslation } from "react-i18next";
import {
  Grid,
  List,
  ChevronLeft,
  ShoppingCart,
  Loader2,
  AlertCircle,
  SlidersHorizontal,
  X,
  Heart,
} from "lucide-react";
import { useProducts } from "../hooks/useProducts";
import { useCategories } from "../hooks/useCategories";
import { useCart } from "../hooks/useCart";
import type { GetProductsQuery } from "../shared/types/product.types";
import ProductCard from "@/components/ProductCard";

// Маппинг slug → categoryId (при наличии у backend категорий с такими slug)
const CATEGORY_NAMES: Record<string, string> = {
  smartphones: "Смартфоны",
  laptops: "Ноутбуки",
  computers: "Компьютеры",
  tvs: "Телевизоры",
  tablets: "Планшеты",
  speakers: "Колонки",
};

const IGNORED_FILTERS = ['Вес', 'Батарея', 'Время работы', 'Камера', 'Датчики', 'Материал', 'Питание', 'Управление'];

export default function Catalog() {
  const { category } = useParams();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [sortBy, setSortBy] = useState("popularity");
  const [page] = useState(1);
  const [selectedAttributes, setSelectedAttributes] = useState<Record<string, string[]>>({});
  const [minPrice, setMinPrice] = useState<string>("");
  const [maxPrice, setMaxPrice] = useState<string>("");
  const [localMin, setLocalMin] = useState<string>("");
  const [localMax, setLocalMax] = useState<string>("");
  const [isFilterDrawerOpen, setIsFilterDrawerOpen] = useState(false);
  const [expandedFilters, setExpandedFilters] = useState<Record<string, boolean>>({});
  const [searchParams, setSearchParams] = useSearchParams();
  const searchQuery = searchParams.get("search");

  // Синхронизация глобального стейта при сбросе фильтров или изменении категории
  useEffect(() => {
    setLocalMin(minPrice);
    setLocalMax(maxPrice);
  }, [minPrice, maxPrice]);

  // Debounce для инпутов цены: ждем 500мс после ввода, затем обновляем глобальный стейт
  useEffect(() => {
    const handler = setTimeout(() => {
      // Игнорируем синхронизацию, если значения временно равны глобальному из-за сбоя (хотя local -> global)
      // В данном случае мы просто всегда пушим локальный в глобальный
      setMinPrice(localMin);
      setMaxPrice(localMax);
    }, 500);

    return () => {
      clearTimeout(handler);
    };
  }, [localMin, localMax]);

  const { data: categoriesData } = useCategories();
  const { addItem } = useCart();

  const activeCategory = searchQuery ? "all" : (category ?? "all");
  const currentCategoryObj = categoriesData?.find(c => c.slug === category);

  // Формируем запрос к API (получаем до 100 товаров для категории, все сортировки работают через бэкенд)
  const query: GetProductsQuery = {
    page: 1,
    limit: 100,
    ...(currentCategoryObj && !searchQuery && { categoryId: currentCategoryObj.id }),
    ...(searchQuery && { search: searchQuery }),
    ...(sortBy === "popularity" && { sortBy: "popular", sortOrder: "desc" as const }),
    ...(sortBy === "price_asc" && { sortBy: "price", sortOrder: "asc" as const }),
    ...(sortBy === "price_desc" && { sortBy: "price", sortOrder: "desc" as const }),
  };

  const { data, isLoading, isError, error } = useProducts(query);
  const baseProducts = data?.data ?? [];

  // Вычисляем доступные характеристики для фильтров
  const availableAttributes = useMemo(() => {
    const attrs: Record<string, Set<string>> = {
      "Бренд": new Set(),
    };
    let minP = Infinity;
    let maxP = -Infinity;

    if (baseProducts && baseProducts.length > 0) {
      baseProducts.forEach((p) => {
        const numericPrice = Number(p.price);
        if (numericPrice < minP) minP = numericPrice;
        if (numericPrice > maxP) maxP = numericPrice;

        if (p.name) {
          const brand = p.name.split(" ")[0];
          if (brand) attrs["Бренд"].add(brand);
        }

        if (activeCategory !== "all") {
          p.attributeValues?.forEach((av) => {
            const attrName = av.attribute?.name;
            if (!attrName || IGNORED_FILTERS.includes(attrName)) return;
            if (!attrs[attrName]) attrs[attrName] = new Set();
            if (av.value != null) {
              attrs[attrName].add(String(av.value));
            }
          });
        }
      });
    }

    const result: Record<string, string[]> = {};
    const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
    
    if (attrs["Бренд"].size > 0) {
      result["Бренд"] = Array.from(attrs["Бренд"]).sort(collator.compare);
    }
    
    for (const key in attrs) {
      if (key === "Бренд") continue;
      if (attrs[key].size > 0) {
        result[key] = Array.from(attrs[key]).sort(collator.compare);
      }
    }

    return {
      attributes: result,
      minPrice: minP === Infinity ? 0 : minP,
      maxPrice: maxP === -Infinity ? 300000 : maxP,
    };
  }, [baseProducts, activeCategory]);

  // Сброс фильтров при смене категории
  useEffect(() => {
    setSelectedAttributes({});
    setMinPrice("");
    setMaxPrice("");
  }, [category]);

  // Локальная фильтрация товаров
  const filteredProducts = useMemo(() => {
    if (!baseProducts) return [];

    return baseProducts.filter((p) => {
      // Фильтр по поиску
      if (searchQuery) {
        const queryLower = searchQuery.toLowerCase();
        if (!p.name?.toLowerCase().includes(queryLower)) {
          return false;
        }
      }

      // Фильтр по цене
      const numericPrice = Number(p.price);
      const currentMin = minPrice ? parseInt(minPrice, 10) : 0;
      const currentMax = maxPrice ? parseInt(maxPrice, 10) : Infinity;
      if (numericPrice < currentMin || numericPrice > currentMax) return false;

      // Фильтр по характеристикам
      for (const [attrName, selectedValues] of Object.entries(selectedAttributes)) {
        if (selectedValues && selectedValues.length > 0) {
          if (attrName === "Бренд") {
            const productBrand = p.name ? p.name.split(" ")[0] : "";
            if (!selectedValues.includes(productBrand)) {
              return false;
            }
            continue;
          }

          const productAttr = p.attributeValues?.find(
            (av) => av.attribute?.name === attrName
          );
          if (!productAttr || !selectedValues.includes(String(productAttr.value))) {
            return false;
          }
        }
      }

      return true;
    });
  }, [baseProducts, minPrice, maxPrice, selectedAttributes, searchQuery]);

  const getCategoryName = () => {
    if (searchQuery) return t("catalog.searchResults", { query: searchQuery });
    if (!category) return t("catalog.title");
    // Сначала пробуем перевести по slug, фоллбэк на имя из БД или статик-маппинг
    const fallbackName = currentCategoryObj?.name ?? CATEGORY_NAMES[category] ?? t("catalog.title");
    return t(`categoryNames.${category}`, { defaultValue: fallbackName });
  };

  const handleCategoryClick = (slug: string) => {
    if (searchQuery) {
      searchParams.delete("search");
      setSearchParams(searchParams);
    }
    if (slug === "all") {
      navigate("/catalog");
    } else {
      navigate(`/catalog/${slug}`);
    }
  };

  const toggleAttributeFilter = (attrName: string, value: string) => {
    setSelectedAttributes((prev) => {
      const current = prev[attrName] || [];
      const updated = current.includes(value)
        ? current.filter((v) => v !== value)
        : [...current, value];
      return { ...prev, [attrName]: updated };
    });
  };

  const toggleExpandedFilter = (attrName: string) => {
    setExpandedFilters((prev) => ({ ...prev, [attrName]: !prev[attrName] }));
  };

  const handleLocalMinChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const onlyNumbers = e.target.value.replace(/\D/g, "");
    setLocalMin(onlyNumbers);
  };

  const handleLocalMaxChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const onlyNumbers = e.target.value.replace(/\D/g, "");
    setLocalMax(onlyNumbers);
  };

  // ── Сайдбар с фильтрами ────────────────────────────────────────────────────
  const renderFiltersSidebar = () => (
    <div>
      {/* Price filter */}
      <div className="mb-6">
        <h3 className="font-medium mb-3 dark:text-white transition-colors">{t("catalog.price")}</h3>
        <div className="flex gap-2 mb-2 items-center">
          <input
            type="text"
            inputMode="numeric"
            placeholder={`от ${availableAttributes.minPrice.toLocaleString("ru-RU")}`}
            value={localMin}
            onChange={handleLocalMinChange}
            className="w-full px-2 py-1.5 border dark:bg-zinc-800 dark:border-zinc-700 dark:text-gray-200 rounded text-sm transition-colors outline-none focus:border-[#091D9E]"
          />
          <span className="text-gray-400">-</span>
          <input
            type="text"
            inputMode="numeric"
            placeholder={`до ${availableAttributes.maxPrice.toLocaleString("ru-RU")}`}
            value={localMax}
            onChange={handleLocalMaxChange}
            className="w-full px-2 py-1.5 border dark:bg-zinc-800 dark:border-zinc-700 dark:text-gray-200 rounded text-sm transition-colors outline-none focus:border-[#091D9E]"
          />
        </div>
      </div>

      {/* Dynamic Attributes Filter */}
      {Object.entries(availableAttributes.attributes).map(([attrName, values]) => {
        const isExpanded = expandedFilters[attrName];
        const visibleValues = isExpanded ? values : values.slice(0, 5);
        const hasMore = values.length > 5;

        return (
          <div key={attrName} className="mb-6 last:mb-0">
            <h3 className="font-medium mb-3 dark:text-white transition-colors">
              {t(`filterNames.${attrName}`, { defaultValue: attrName })}
            </h3>
            <div className="flex flex-col gap-2">
              {visibleValues.map((val) => (
                <label key={val} className="flex items-center gap-2 cursor-pointer group">
                  <input
                    type="checkbox"
                    checked={(selectedAttributes[attrName] || []).includes(val)}
                    onChange={() => toggleAttributeFilter(attrName, val)}
                    className="w-4 h-4 cursor-pointer accent-[#091D9E]"
                  />
                  <span className="text-sm dark:text-gray-300 group-hover:text-[#091D9E] transition-colors">{val}</span>
                </label>
              ))}
            </div>
            {hasMore && (
              <button
                onClick={() => toggleExpandedFilter(attrName)}
                className="mt-2 text-sm text-[#091D9E] hover:underline focus:outline-none transition-colors text-left"
              >
                {isExpanded ? t("catalog.showLess") : t("catalog.showMore")}
              </button>
            )}
          </div>
        );
      })}
    </div>
  );

  // ── Состояние загрузки ─────────────────────────────────────────────────────
  const renderContent = () => {
    if (isLoading) {
      return (
        <div className="flex-1 flex items-center justify-center min-h-[400px]">
          <div className="flex flex-col items-center gap-4 text-[#454545]">
            <Loader2 size={48} className="animate-spin text-[#091D9E]" />
            <p className="text-lg">{t("catalog.loading")}</p>
          </div>
        </div>
      );
    }

    if (isError) {
      return (
        <div className="flex-1 flex items-center justify-center min-h-[400px]">
          <div className="flex flex-col items-center gap-4 text-center">
            <AlertCircle size={48} className="text-red-500" />
            <p className="text-lg text-[#454545]">{t("catalog.loadError")}</p>
            <p className="text-sm text-[#ABABAB]">
              {error instanceof Error ? error.message : t("catalog.checkConnection")}
            </p>
          </div>
        </div>
      );
    }

    if (filteredProducts.length === 0 && !isLoading) {
      return (
        <div className="flex-1 flex items-center justify-center min-h-[400px]">
          <p className="text-lg text-[#454545]">{t("catalog.notFound")}</p>
        </div>
      );
    }

    if (viewMode === "grid") {
      return (
        <div className="flex-1">
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-4 lg:gap-6">
            {filteredProducts.map((product) => (
              <ProductCard
                key={product.id}
                id={String(product.id)}
                name={product.name}
                price={product.price}
                oldPrice={product.oldPrice ?? undefined}
                discount={product.discountPercent ? Math.round(product.discountPercent) : undefined}
                image={product.imageUrl ?? undefined}
                images={product.images}
                inStock={product.stockQuantity > 0}
                badge={!product.oldPrice && product.stockQuantity > 0 ? "NEW" : (product.oldPrice ? "DISCOUNT" : undefined)}
                colors={[]}
                stockQuantity={product.stockQuantity}
              />
            ))}
          </div>
          {data && (
            <div className="mt-6 text-sm text-[#ABABAB] text-center">
              {t("catalog.shown")} {filteredProducts.length} {t("catalog.of")} {filteredProducts.length} {t("catalog.suitable")}
            </div>
          )}
        </div>
      );
    }

    // Режим "список"
    return (
      <div className="flex-1">
        <div className="flex flex-col gap-4">
          {filteredProducts.map((product) => (
            <div
              key={product.id}
              className="border dark:border-zinc-800 dark:bg-zinc-900 rounded-lg p-4 flex gap-4 md:gap-6 hover:shadow-lg transition-all"
            >
              <Link
                to={`/product/${product.id}`}
                className="relative w-24 md:w-48 flex-shrink-0"
              >
                {!product.oldPrice && product.stockQuantity > 0 && (
                  <div className="absolute top-2 left-2 z-10 bg-green-500 text-white px-2 py-1 rounded text-[10px] font-bold">
                    NEW
                  </div>
                )}
                {(product.discountPercent != null && Number(product.discountPercent) > 0 || (product.oldPrice && product.oldPrice > product.price)) && (
                  <div className={`absolute top-2 ${!product.oldPrice && product.stockQuantity > 0 ? "left-14" : "left-2"} z-10 bg-yellow-500 text-black px-2 py-1 rounded text-[10px] font-bold`}>
                    -{product.discountPercent != null && Number(product.discountPercent) > 0 
                      ? Math.round(Number(product.discountPercent)) 
                      : Math.round(((product.oldPrice! - product.price) / product.oldPrice!) * 100)}%
                  </div>
                )}
                <img
                  src={product.imageUrl ?? "/placeholder-product.png"}
                  alt={product.name}
                  className="w-full h-24 md:h-32 object-contain"
                />
              </Link>

              <div className="flex-1 min-w-0">
                <Link to={`/product/${product.id}`}>
                  <h3 className="font-medium mb-2 md:mb-3 text-base md:text-lg hover:text-[#091D9E] dark:text-white dark:hover:text-ggg-purple-light transition-colors line-clamp-2">
                    {product.name}
                  </h3>
                </Link>
                {product.description && (
                  <p className="text-sm text-gray-500 dark:text-gray-400 mb-2 md:mb-3 line-clamp-2 transition-colors hidden sm:block">
                    {product.description}
                  </p>
                )}
                <div
                  className={`text-sm ${product.stockQuantity > 0 ? "text-green-600" : "text-red-600"}`}
                >
                  {product.stockQuantity > 0
                    ? t("catalog.inStockCount", { count: product.stockQuantity })
                    : t("catalog.outOfStock")}
                </div>
              </div>

              <div className="flex flex-col justify-between items-end flex-shrink-0">
                <div className="text-right">
                  <div className="text-xl md:text-2xl font-bold mb-1 dark:text-white transition-colors whitespace-nowrap">
                    {product.price.toLocaleString("ru-RU")} ₽
                  </div>
                  {product.oldPrice && (
                    <div className="text-sm text-gray-400 line-through whitespace-nowrap">
                      {product.oldPrice.toLocaleString("ru-RU")} ₽
                    </div>
                  )}
                </div>
                <div className="flex flex-col gap-2 items-end">
                  <button
                    className="p-2 hover:bg-gray-100 dark:hover:bg-zinc-800 rounded-lg transition-colors"
                    aria-label={t("catalog.addToFavorites")}
                  >
                    <Heart className="w-5 h-5 text-gray-400" />
                  </button>
                  <button
                    onClick={() => addItem(product)}
                    disabled={product.stockQuantity === 0}
                    className="bg-[#091D9E] text-white px-3 md:px-6 py-2 rounded hover:bg-[#0a1a8a] disabled:bg-gray-300 disabled:cursor-not-allowed dark:disabled:bg-zinc-700 dark:disabled:text-gray-500 transition-colors flex items-center gap-2 text-sm"
                  >
                    <ShoppingCart size={16} />
                    <span className="hidden sm:inline">{t("catalog.addToCart")}</span>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <Layout>
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-20 py-6 md:py-8">
        {/* Breadcrumbs */}
        <div className="flex items-center gap-4 mb-6 md:mb-8 text-base">
          <Link to="/" className="text-[#ABABAB] dark:hover:text-white transition-colors">{t("catalog.breadcrumbHome")}</Link>
          <span className="text-[#ABABAB] dark:text-gray-500">/</span>
          <span className="text-[#838383] dark:text-gray-300 transition-colors">{getCategoryName()}</span>
        </div>

        {/* Title with back button */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6 md:mb-8">
          <div className="flex items-center gap-3 md:gap-5 shrink-0">
            <Link to="/" className="flex items-center">
              <ChevronLeft size={26} className="stroke-[#0C0C0C] dark:stroke-white stroke-2 transition-colors" />
            </Link>
            <h1 className="text-2xl md:text-[32px] font-normal text-[#0C0C0C] dark:text-white transition-colors whitespace-nowrap shrink-0">{getCategoryName()}</h1>
            {data && (
              <span className="text-sm text-[#ABABAB] whitespace-nowrap shrink-0">({filteredProducts.length} {t("catalog.items_count")})</span>
            )}
          </div>

          <div className="flex items-center justify-between w-full md:w-auto gap-2 md:gap-4">
            {/* Сортировка */}
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="w-full md:w-auto order-last md:order-none border dark:border-zinc-700 dark:bg-zinc-800 dark:text-white rounded px-2 md:px-3 py-1 text-sm text-[#454545] transition-colors"
            >
              <option value="popularity">{t("catalog.sortPopularity")}</option>
              <option value="price_asc">{t("catalog.sortPriceAsc")}</option>
              <option value="price_desc">{t("catalog.sortPriceDesc")}</option>
            </select>

            {/* View mode toggle */}
            <div className="flex gap-1 md:gap-2">
              <button
                onClick={() => setViewMode("grid")}
                className={`p-2 rounded transition-colors ${viewMode === "grid" ? "bg-gray-200 dark:bg-zinc-700 dark:text-white" : "hover:bg-gray-100 dark:hover:bg-zinc-800 dark:text-gray-400"}`}
              >
                <Grid size={20} />
              </button>
              <button
                onClick={() => setViewMode("list")}
                className={`p-2 rounded transition-colors ${viewMode === "list" ? "bg-gray-200 dark:bg-zinc-700 dark:text-white" : "hover:bg-gray-100 dark:hover:bg-zinc-800 dark:text-gray-400"}`}
              >
                <List size={20} />
              </button>
            </div>
          </div>
        </div>

        {/* ── Category Carousel ─────────────────────────────────────────── */}
        <div className="mb-6">
          <div
            className="flex gap-2 md:gap-3 pb-3 overflow-x-auto snap-x"
            style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
          >
            <button
              onClick={() => handleCategoryClick("all")}
              className={`flex-shrink-0 snap-start px-4 py-1.5 rounded-full text-sm font-medium transition-all whitespace-nowrap ${
                activeCategory === "all"
                  ? "bg-[#091D9E] text-white shadow-md"
                  : "bg-gray-100 dark:bg-zinc-800 text-[#454545] dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-zinc-700"
              }`}
            >
              {t("catalog.all")}
            </button>
            {categoriesData?.map((cat) => (
              <button
                key={cat.id}
                onClick={() => handleCategoryClick(cat.slug)}
                className={`flex-shrink-0 snap-start px-4 py-1.5 rounded-full text-sm font-medium transition-all whitespace-nowrap ${
                  activeCategory === cat.slug
                    ? "bg-[#091D9E] text-white shadow-md"
                    : "bg-gray-100 dark:bg-zinc-800 text-[#454545] dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-zinc-700"
                }`}
              >
                {t(`categoryNames.${cat.slug}`, { defaultValue: cat.name })}
              </button>
            ))}
          </div>
        </div>

        {/* ── Mobile Filter Button + Main Layout ───────────────────────── */}
        <div className="flex flex-col lg:flex-row gap-8">
          {/* Desktop Sidebar */}
          <div className="hidden lg:block w-64 shrink-0">
            {renderFiltersSidebar()}
          </div>

          {/* Products area */}
          <div className="flex-1 min-w-0">
            {/* Mobile Filter Button */}
            <button
              onClick={() => setIsFilterDrawerOpen(true)}
              className="flex lg:hidden items-center gap-2 mb-4 px-4 py-2 border border-gray-300 dark:border-zinc-700 rounded-lg text-sm font-medium text-[#454545] dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-zinc-800 transition-colors"
            >
              <SlidersHorizontal size={16} />
              {t("catalog.filters")}
            </button>

            {renderContent()}
          </div>
        </div>
      </div>

      {/* ── Mobile Filter Drawer ─────────────────────────────────────── */}
      {isFilterDrawerOpen && (
        <>
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black/50 z-40 lg:hidden"
            onClick={() => setIsFilterDrawerOpen(false)}
          />
          {/* Drawer panel */}
          <div className="fixed inset-y-0 left-0 z-50 w-72 bg-white dark:bg-zinc-900 shadow-2xl overflow-y-auto lg:hidden">
            <div className="flex items-center justify-between p-4 border-b dark:border-zinc-700">
              <h2 className="text-lg font-semibold dark:text-white">{t("catalog.filters")}</h2>
              <button
                onClick={() => setIsFilterDrawerOpen(false)}
                className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-zinc-800 transition-colors"
              >
                <X size={20} className="dark:text-white" />
              </button>
            </div>
            <div className="p-4">
              {renderFiltersSidebar()}
              <button
                onClick={() => setIsFilterDrawerOpen(false)}
                className="w-full mt-4 bg-[#091D9E] text-white py-2.5 rounded-lg font-medium hover:bg-[#0a1a8a] transition-colors"
              >
                {t("catalog.apply")}
              </button>
            </div>
          </div>
        </>
      )}
    </Layout>
  );
}
