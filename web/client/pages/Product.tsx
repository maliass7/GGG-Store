import { useState, useRef, useCallback, useMemo, useEffect } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import Layout from "@/components/Layout";
import { ChevronLeft, ChevronRight, Heart, ShoppingCart, X } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import { useQuery } from "@tanstack/react-query";
import { useProduct } from "../hooks/useProduct";
import { useCart } from "../hooks/useCart";
import { useFavorites } from "../hooks/useFavorites";
import { useTranslation } from "react-i18next";
import { getProductReviews, type Review } from "../shared/api/reviews.api";

// ── Звёздный рейтинг ────────────────────────────────────────────────────────
// Отрисовывает 5 звёзд с точной процентной заливкой.
// Дробный rating (например 4.5) даёт 4 полные звезды + одну наполовину закрашенную.
function Stars({ rating, size = 14 }: { rating: number; size?: number }) {
  const safeRating = Math.max(0, Math.min(5, rating || 0));

  const StarPath = () => (
    <path d="M7.524 1.476a.5.5 0 0 1 .952 0l1.199 3.718a.5.5 0 0 0 .476.345l3.906.009c.486 0 .688.622.295.906L11.187 8.726a.5.5 0 0 0-.182.558l1.215 3.712c.151.461-.38.845-.772.559L8.295 11.255a.5.5 0 0 0-.59 0L4.55 13.556c-.392.286-.923-.098-.772-.559l1.215-3.712a.5.5 0 0 0-.182-.558L1.648 6.454c-.393-.284-.191-.906.295-.906l3.906-.009a.5.5 0 0 0 .476-.345L7.524 1.476Z" />
  );

  return (
    <div className="flex gap-0.5">
      {[0, 1, 2, 3, 4].map((i) => {
        // Сколько процентов текущей звезды закрашено (0-100)
        const fillPercent = Math.max(0, Math.min(1, safeRating - i)) * 100;
        return (
          <div key={i} className="relative" style={{ width: size, height: size }}>
            {/* Фон: пустая (серая) звезда */}
            <svg
              width={size}
              height={size}
              viewBox="0 0 16 16"
              className="absolute inset-0"
              fill="#D1D1D1"
            >
              <StarPath />
            </svg>
            {/* Поверх: закрашенная часть по ширине fillPercent% */}
            {fillPercent > 0 && (
              <div
                className="absolute inset-0 overflow-hidden"
                style={{ width: `${fillPercent}%` }}
              >
                <svg
                  width={size}
                  height={size}
                  viewBox="0 0 16 16"
                  fill="#750DC5"
                  style={{ display: "block" }}
                >
                  <StarPath />
                </svg>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ── Форматирование даты отзыва ──────────────────────────────────────────────
function formatReviewDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString("ru-RU");
  } catch {
    return "";
  }
}

// ── Модальное окно полного отзыва ───────────────────────────────────────────
function ReviewModal({
  review,
  open,
  onClose,
  onPhotoClick,
}: {
  review: Review | null;
  open: boolean;
  onClose: () => void;
  onPhotoClick?: (index: number, photos: string[]) => void;
}) {
  const { t } = useTranslation();
  if (!review) return null;

  const author = review.user.publicName ?? "—";
  const avatar = review.user.avatarUrl ?? "/placeholder.svg";
  const photos = review.media.map((m) => m.url);

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-lg w-full p-0 overflow-hidden rounded-2xl">
        <DialogTitle className="sr-only">{author}</DialogTitle>

        {/* Шапка модалки */}
        <div className="flex items-start justify-between p-6 pb-4 border-b border-[#F0F0F0]">
          <div className="flex items-center gap-3">
            <img
              src={avatar}
              alt={author}
              className="w-12 h-12 rounded-full object-cover flex-shrink-0"
            />
            <div>
              <p className="text-base font-medium text-[#0C0C0C]">{author}</p>
              <Stars rating={review.rating} size={14} />
            </div>
          </div>
          <div className="flex items-center gap-3 pr-6">
            <span className="text-sm text-[#ABABAB]">{formatReviewDate(review.createdAt)}</span>
          </div>
        </div>

        {/* Тело отзыва */}
        <div className="p-6 overflow-y-auto max-h-[60vh] scrollbar-hide">
          <div className="flex flex-col gap-4">
            {review.pros && (
              <div>
                <span className="text-sm font-semibold text-[#0C0C0C]">{t("product.reviewPros")}</span>
                <p className="text-sm text-[#454545] mt-1 leading-relaxed">{review.pros}</p>
              </div>
            )}
            {review.cons && (
              <div>
                <span className="text-sm font-semibold text-[#0C0C0C]">{t("product.reviewCons")}</span>
                <p className="text-sm text-[#454545] mt-1 leading-relaxed">{review.cons}</p>
              </div>
            )}

            {/* Фотографии из отзыва */}
            {photos.length > 0 && (
              <div>
                <span className="text-sm font-semibold text-[#0C0C0C] block mb-2">
                  {t("product.reviewPhotos", { count: photos.length })}
                </span>
                <div className="flex gap-3 flex-wrap">
                  {photos.map((photo, i) => (
                    <div
                      key={i}
                      onClick={() => onPhotoClick?.(i, photos)}
                      className="w-28 h-28 rounded-xl overflow-hidden flex-shrink-0 cursor-pointer hover:ring-2 hover:ring-[#091D9E] transition-all"
                    >
                      <img
                        src={photo}
                        alt={t("product.photoAlt", { n: i + 1 })}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ── Главный компонент страницы товара ───────────────────────────────────────
export default function Product() {
  const { id } = useParams<{ id: string }>();
  const productId = id ? Number(id) : undefined;
  const navigate = useNavigate();
  const { t } = useTranslation();

  const [activeSlide, setActiveSlide] = useState(0);
  const [selectedReview, setSelectedReview] = useState<Review | null>(null);
  const [showAllSpecs, setShowAllSpecs] = useState(false);
  const [lightbox, setLightbox] = useState<{ isOpen: boolean; index: number; images: string[] }>({ isOpen: false, index: 0, images: [] });
  const reviewsScrollRef = useRef<HTMLDivElement>(null);
  const [reviewsOverflow, setReviewsOverflow] = useState(false);

  const { data: product, isLoading, isError } = useProduct(productId);
  const { items: cartItems, addItem, updateQty } = useCart();
  const { toggleFavorite, isFavorite } = useFavorites();

  const cartItem = product ? cartItems.find((item) => item.productId === product.id) : undefined;
  const favorite = product ? isFavorite(product.id) : false;
  const inCart = Boolean(cartItem);
  const outOfStock = !product || product.stockQuantity <= 0;

  // Отзывы с бэкенда
  const { data: reviewsData } = useQuery({
    queryKey: ["product-reviews", productId],
    queryFn: () => getProductReviews(productId!),
    enabled: Boolean(productId),
  });

  const reviews = reviewsData?.reviews ?? [];
  // Храним точное значение рейтинга (может быть дробным, например 4.5),
  // чтобы звёзды и число отражали реальные данные с бэка.
  const averageRating = reviewsData?.averageRating ?? 0;
  const averageRatingDisplay = averageRating.toFixed(1);
  const reviewCount = reviewsData?.reviewCount ?? 0;

  // Все фото из всех отзывов (для общей ленты)
  const allReviewPhotos = useMemo(
    () => reviews.flatMap((r) => r.media.map((m) => m.url)),
    [reviews],
  );

  // Характеристики из attributeValues
  const specs = useMemo(
    () =>
      (product?.attributeValues ?? []).map((av) => ({
        label: av.attribute.name,
        value: av.attribute.unit ? `${av.value} ${av.attribute.unit}` : av.value,
      })),
    [product?.attributeValues],
  );

  const imagesList = product?.images && product.images.length > 0
    ? [...product.images].sort((a, b) => (a.isMain === b.isMain ? a.sortOrder - b.sortOrder : a.isMain ? -1 : 1)).map(i => i.url)
    : (product?.imageUrl ? [product.imageUrl] : ["/placeholder-product.png"]);

  const goToSlide = useCallback(
    (idx: number) => setActiveSlide((idx + imagesList.length) % imagesList.length),
    [imagesList.length],
  );

  const scrollReviews = (dir: "right" | "left") => {
    reviewsScrollRef.current?.scrollBy({
      left: dir === "right" ? 280 : -280,
      behavior: "smooth",
    });
  };

  // Следим, помещаются ли отзывы в контейнер (учитываем ресайз окна)
  useEffect(() => {
    const el = reviewsScrollRef.current;
    if (!el) return;

    const check = () => setReviewsOverflow(el.scrollWidth > el.clientWidth + 1);
    check();

    const ro = new ResizeObserver(check);
    ro.observe(el);
    window.addEventListener("resize", check);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", check);
    };
  }, [reviews.length]);

  const openLightbox = (index: number, imagesSrc: string[]) => {
    setLightbox({ isOpen: true, index, images: imagesSrc });
  };
  const closeLightbox = () => setLightbox(prev => ({ ...prev, isOpen: false }));

  const nextLightboxImage = (e: React.MouseEvent) => {
    e.stopPropagation();
    setLightbox(prev => ({ ...prev, index: (prev.index + 1) % prev.images.length }));
  };

  const prevLightboxImage = (e: React.MouseEvent) => {
    e.stopPropagation();
    setLightbox(prev => ({ ...prev, index: (prev.index - 1 + prev.images.length) % prev.images.length }));
  };

  const handleAddToCart = () => {
    if (!product) return;
    if (inCart) {
      navigate("/cart");
      return;
    }
    if (!outOfStock) addItem(product);
  };
  const handleIncrease = () => {
    if (product && cartItem) updateQty(cartItem.productId, cartItem.quantity + 1);
  };
  const handleDecrease = () => {
    if (product && cartItem) updateQty(cartItem.productId, cartItem.quantity - 1);
  };

  const handleToggleFavorite = () => {
    if (!product) return;
    toggleFavorite({
      id: product.id,
      name: product.name,
      price: product.price,
      oldPrice: product.oldPrice ?? null,
      imageUrl: product.imageUrl ?? null,
      images: product.images,
      stockQuantity: product.stockQuantity,
    });
  };

  const handleBuyNow = () => {
    if (product) {
      navigate(`/checkout?productId=${product.id}&type=one-click`);
    }
  };

  // ── Загрузка ────────────────────────────────────────────────────────────
  if (isLoading) {
    return (
      <Layout>
        <div className="flex items-center justify-center min-h-[60vh]">
          <div className="w-10 h-10 border-4 border-[#091D9E] border-t-transparent rounded-full animate-spin" />
        </div>
      </Layout>
    );
  }

  if (isError || !product) {
    return (
      <Layout>
        <div className="max-w-[1280px] mx-auto px-20 py-16 text-center">
          <p className="text-xl text-[#454545] mb-4">{t("product.notFound")}</p>
          <button onClick={() => navigate(-1)} className="text-[#091D9E] underline">{t("product.back")}</button>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="max-w-[1280px] mx-auto px-4 md:px-20 pt-6 pb-32 lg:py-10">

        {/* Breadcrumbs */}
        <div className="flex items-center gap-2 mb-6 text-sm text-[#ABABAB]">
          <Link to="/" className="hover:text-[#454545] transition-colors">{t("product.breadcrumbHome")}</Link>
          <span>/</span>
          <Link to="/catalog" className="hover:text-[#454545] transition-colors">
            {product.category?.name ?? t("product.breadcrumbCategory")}
          </Link>
          <span>/</span>
          <span className="text-[#454545] line-clamp-1">{product.name}</span>
        </div>

        {/* Заголовок */}
        <div className="flex items-center gap-3 mb-8">
          <button onClick={() => navigate(-1)} className="p-1 hover:bg-gray-100 rounded-lg transition-colors">
            <ChevronLeft size={26} strokeWidth={2} className="text-[#0C0C0C]" />
          </button>
          <h1 className="text-[28px] font-normal text-[#0C0C0C]">{t("product.title")}</h1>
        </div>

        {/* Основная сетка */}
        <div className="flex flex-col lg:flex-row gap-8 mb-10">

          {/* 1. Слайдер */}
          <div className="flex-shrink-0 w-full lg:w-[320px] max-w-sm mx-auto lg:max-w-none lg:mx-0">
            <div className="relative w-full aspect-[3/4] bg-[#F6F6F6] rounded-2xl overflow-hidden mb-3 group">
              {/* Бейджи */}
              <div className="absolute top-4 left-4 z-10 flex flex-col gap-2">
                {product.oldPrice && product.oldPrice > product.price && (
                  <span className="bg-[#FFB42B] text-black text-xs font-semibold px-2 py-1 rounded">
                    -{Math.round(((product.oldPrice - product.price) / product.oldPrice) * 100)}%
                  </span>
                )}
              </div>

              {/* Избранное (только на мобилке) */}
              <button
                onClick={handleToggleFavorite}
                className={`absolute top-4 right-4 z-10 w-9 h-9 lg:hidden rounded-full flex items-center justify-center border shadow-sm transition-colors ${
                  favorite ? "bg-[#750DC5]/10 border-[#750DC5]" : "bg-white border-[#E0E0E0]"
                }`}
              >
                <Heart size={16} className={favorite ? "fill-[#750DC5] stroke-[#750DC5]" : "stroke-[#0C0C0C]"} />
              </button>

              <img
                src={imagesList[activeSlide]}
                onClick={() => openLightbox(activeSlide, imagesList)}
                alt={product.name}
                className="w-full h-full object-contain mix-blend-multiply transition-opacity duration-300 cursor-pointer"
              />
              {imagesList.length > 1 && (
                <>
                  <button
                    onClick={(e) => { e.stopPropagation(); goToSlide(activeSlide - 1); }}
                    className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 bg-white/80 hover:bg-white rounded-full flex items-center justify-center shadow opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <ChevronLeft size={16} className="text-[#0C0C0C]" />
                  </button>
                  <button
                    onClick={(e) => { e.stopPropagation(); goToSlide(activeSlide + 1); }}
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 bg-white/80 hover:bg-white rounded-full flex items-center justify-center shadow opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <ChevronRight size={16} className="text-[#0C0C0C]" />
                  </button>
                </>
              )}
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5">
                {imagesList.map((_, i) => (
                  <button
                    key={i}
                    onClick={() => goToSlide(i)}
                    className={`h-1.5 rounded-full transition-all duration-300 ${
                      i === activeSlide ? "w-5 bg-[#091D9E]" : "w-1.5 bg-[#091D9E]/30"
                    }`}
                  />
                ))}
              </div>
            </div>
            {/* Миниатюры */}
            {imagesList.length > 1 && (
              <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
                {imagesList.map((img, i) => (
                  <button
                    key={i}
                    onClick={() => { goToSlide(i); }}
                    className={`flex-shrink-0 w-14 h-14 rounded-xl overflow-hidden border-2 transition-all cursor-pointer ${
                      i === activeSlide ? "border-[#091D9E]" : "border-transparent opacity-50 hover:opacity-80"
                    }`}
                  >
                    <img src={img} alt={t("product.photoAlt", { n: i + 1 })} className="w-full h-full object-contain bg-[#F6F6F6]" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* 2. Характеристики и описание */}
          <div className="flex-1 min-w-0 pt-2">
            <h2 className="text-[26px] font-normal text-[#0C0C0C] mb-2 leading-snug">
              {product.name}
            </h2>
            {product.sku && (
              <p className="text-xs text-[#ABABAB] mb-6">
                {t("product.sku", { defaultValue: "Артикул" })}: {product.sku}
              </p>
            )}

            {product.description && (
              <p className="text-sm text-[#454545] mb-6 leading-relaxed whitespace-pre-line">
                {product.description}
              </p>
            )}

            {specs.length > 0 && (
              <>
                <h3 className="text-base font-medium text-[#0C0C0C] mb-4">{t("product.specs")}</h3>
                <div className="flex flex-col gap-3 mb-4">
                  {specs.slice(0, showAllSpecs ? specs.length : 5).map((spec, i) => (
                    <div key={i} className="flex items-end gap-1">
                      <span className="text-sm text-[#454545] whitespace-nowrap flex-shrink-0 leading-tight">
                        {spec.label}:
                      </span>
                      <span className="flex-1 border-b border-dotted border-[#ABABAB] mb-0.5 min-w-[12px]" />
                      <span className="text-sm text-[#454545] whitespace-nowrap flex-shrink-0 leading-tight">
                        {spec.value}
                      </span>
                    </div>
                  ))}
                </div>
                {specs.length > 5 && (
                  <button
                    onClick={() => setShowAllSpecs(!showAllSpecs)}
                    className="text-sm text-[#091D9E] hover:underline"
                  >
                    {showAllSpecs ? t("product.hideSpecs") : t("product.showAllSpecs")}
                  </button>
                )}
              </>
            )}
          </div>

          {/* 3. Блок покупки */}
          <div className="lg:w-[240px] flex-shrink-0 pt-2 pb-24 lg:pb-0">
            <div className="fixed bottom-16 left-0 w-full z-50 bg-white p-4 border-t border-[#E8E8E8] shadow-[0_-4px_20px_rgba(0,0,0,0.05)] lg:bg-[#F6F6F6] lg:rounded-2xl lg:p-5 lg:border-t-0 lg:shadow-none lg:sticky lg:top-8 lg:bottom-auto">

              {/* Цена */}
              <div className="mb-4 lg:mb-5 flex lg:flex-col items-baseline lg:items-start gap-2 lg:gap-0 justify-between lg:justify-start">
                <div>
                  <p className="text-[22px] font-semibold text-[#0C0C0C] leading-tight">
                    {product.price.toLocaleString("ru-RU")} ₽
                  </p>
                  {product.oldPrice && product.oldPrice > product.price && (
                    <p className="text-sm text-[#ABABAB] line-through mt-0.5 hidden lg:block">
                      {product.oldPrice.toLocaleString("ru-RU")} ₽
                    </p>
                  )}
                </div>
                <p className={`lg:hidden text-xs ${!outOfStock ? "text-green-600" : "text-red-500"}`}>
                  {!outOfStock ? t("product.inStock") : t("product.outOfStock")}
                </p>
              </div>

              {/* Кнопки */}
              {cartItem ? (
                <div className="flex gap-2 mb-3">
                  <button
                    onClick={handleToggleFavorite}
                    className={`hidden lg:flex w-11 h-11 flex-shrink-0 rounded-xl items-center justify-center border transition-colors ${
                      favorite
                        ? "bg-[#750DC5]/10 border-[#750DC5]"
                        : "bg-white border-[#E0E0E0] hover:border-[#750DC5]"
                    }`}
                  >
                    <Heart
                      size={18}
                      className={favorite ? "fill-[#750DC5] stroke-[#750DC5]" : "stroke-[#0C0C0C]"}
                    />
                  </button>

                  <div className="flex-1 h-11 border border-[#091D9E] rounded-xl flex items-center justify-between px-3 text-[#091D9E]">
                    <button onClick={handleDecrease} className="w-8 h-8 flex items-center justify-center text-2xl font-light hover:bg-[#091D9E]/5 rounded-lg transition-colors">
                      -
                    </button>
                    <span className="font-medium text-[#0C0C0C]">{cartItem.quantity}</span>
                    <button onClick={handleIncrease} className="w-8 h-8 flex items-center justify-center text-xl font-light hover:bg-[#091D9E]/5 rounded-lg transition-colors">
                      +
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex gap-2 mb-3">
                  <button
                    onClick={handleToggleFavorite}
                    className={`hidden lg:flex w-11 h-11 flex-shrink-0 rounded-xl items-center justify-center border transition-colors ${
                      favorite
                        ? "bg-[#750DC5]/10 border-[#750DC5]"
                        : "bg-white border-[#E0E0E0] hover:border-[#750DC5]"
                    }`}
                  >
                    <Heart
                      size={18}
                      className={favorite ? "fill-[#750DC5] stroke-[#750DC5]" : "stroke-[#0C0C0C]"}
                    />
                  </button>

                  <button
                    onClick={handleAddToCart}
                    disabled={outOfStock}
                    className="flex-1 h-11 bg-[#091D9E] hover:bg-[#0a1a8a] disabled:bg-gray-300 disabled:cursor-not-allowed text-white rounded-xl text-sm font-medium transition-colors flex items-center justify-center gap-1.5"
                  >
                    <ShoppingCart size={15} strokeWidth={2} />
                    {outOfStock ? t("product.outOfStock") : t("product.addToCart")}
                  </button>
                </div>
              )}

              {!cartItem && !outOfStock && (
                <button
                  onClick={handleBuyNow}
                  className="w-full h-10 rounded-xl border border-[#091D9E] text-[#091D9E] text-sm font-medium hover:bg-[#091D9E]/5 transition-colors"
                >
                  {t("product.buyNow")}
                </button>
              )}

              {cartItem && (
                <Link
                  to="/cart"
                  className="w-full h-10 flex items-center justify-center rounded-xl bg-[#091D9E] text-white text-sm font-medium hover:bg-[#0a1a8a] transition-colors"
                >
                  {t("product.checkout")}
                </Link>
              )}

              {/* Наличие (десктоп) */}
              <p className={`hidden lg:block text-xs text-center mt-3 ${!outOfStock ? "text-green-600" : "text-red-500"}`}>
                {!outOfStock ? t("product.inStock") : t("product.outOfStock")}
              </p>
            </div>
          </div>
        </div>

        {/* Секция отзывов */}
        <div className="mb-10">
          <div className="flex items-center gap-4 mb-5 flex-wrap">
            <h3 className="text-2xl font-medium text-[#0C0C0C]">{t("product.reviews")}</h3>
            <span className="text-sm text-[#454545]">{t("product.reviewsCount", { count: reviewCount })}</span>
            <span className="text-sm text-[#454545]">
              {t("product.ordersCount", {
                count: product._count?.orderItems ?? 0,
                defaultValue: "{{count}} заказов",
              })}
            </span>
          </div>

          {reviewCount === 0 ? (
            /* Плейсхолдер — тот же фиолетовый блок, но с текстом «пока нет отзывов» */
            <div className="bg-[#E8E5FF] rounded-2xl p-6 flex flex-col items-center justify-center text-center min-h-[180px]">
              <div className="flex items-center gap-3 mb-2">
                <span className="text-4xl font-medium text-[#0C0C0C]">0.0</span>
                <Stars rating={0} size={24} />
              </div>
              <p className="text-base text-[#454545]">
                {(product._count?.orderItems ?? 0) > 0
                  ? t("product.noReviewsYetWithOrders", {
                      defaultValue: "Пока никто не оставил отзыв — станьте первым!",
                    })
                  : t("product.noReviewsYet", {
                      defaultValue: "Пока нет отзывов и заказов — станьте первым!",
                    })}
              </p>
            </div>
          ) : (
          <div className="bg-[#E8E5FF] rounded-2xl p-6">
              {/* Горизонтальная лента фото */}
              {allReviewPhotos.length > 0 && (
                <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide mb-5">
                  {allReviewPhotos.map((photo, i) => (
                    <div
                      key={i}
                      onClick={() => openLightbox(i, allReviewPhotos)}
                      className="flex-shrink-0 w-[130px] h-[130px] rounded-xl overflow-hidden cursor-pointer hover:ring-2 hover:ring-[#091D9E] transition-all"
                    >
                      <img src={photo} alt={t("product.reviewPhotoAlt", { n: i + 1 })} className="w-full h-full object-cover" />
                    </div>
                  ))}
                </div>
              )}

              {/* Общий рейтинг */}
              <div className="flex items-center gap-3 mb-5">
                <span className="text-4xl font-medium text-[#0C0C0C]">{averageRatingDisplay}</span>
                <Stars rating={averageRating} size={24} />
              </div>

              {/* Карточки отзывов */}
              <div className="relative">
                <div
                  ref={reviewsScrollRef}
                  className="flex gap-4 overflow-x-auto pb-1 scrollbar-hide scroll-smooth"
                >
                  {reviews.map((review) => {
                    const author = review.user.publicName ?? "—";
                    const avatar = review.user.avatarUrl ?? "/placeholder.svg";
                    return (
                      <div
                        key={review.id}
                        className="flex-shrink-0 w-[258px] bg-white rounded-2xl p-5 flex flex-col gap-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <img
                              src={avatar}
                              alt={author}
                              className="w-10 h-10 rounded-full object-cover flex-shrink-0"
                            />
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-[#0C0C0C] truncate leading-tight">
                                {author}
                              </p>
                              <Stars rating={review.rating} size={12} />
                            </div>
                          </div>
                          <span className="text-xs text-[#ABABAB] flex-shrink-0 mt-0.5">{formatReviewDate(review.createdAt)}</span>
                        </div>

                        <div className="flex flex-col gap-1.5 flex-1">
                          {review.pros && (
                            <p className="text-sm text-[#454545] leading-snug line-clamp-2">
                              <span className="font-medium text-[#0C0C0C]">{t("product.reviewPros")}: </span>
                              {review.pros}
                            </p>
                          )}
                          {review.cons && (
                            <p className="text-sm text-[#454545] leading-snug line-clamp-1">
                              <span className="font-medium text-[#0C0C0C]">{t("product.reviewCons")}: </span>
                              {review.cons}
                            </p>
                          )}
                        </div>

                        <button
                          onClick={() => setSelectedReview(review)}
                          className="text-sm text-[#091D9E] font-medium text-left hover:underline"
                        >
                          {t("product.readMore")}
                        </button>
                      </div>
                    );
                  })}
                </div>

                {reviewsOverflow && (
                  <button
                    onClick={() => scrollReviews("right")}
                    className="absolute -right-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white border border-[#E0E0E0] shadow-md flex items-center justify-center hover:shadow-lg transition-shadow z-10"
                  >
                    <ChevronRight size={18} className="text-[#0C0C0C]" />
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Модальное окно: полный отзыв */}
      <ReviewModal
        review={selectedReview}
        open={selectedReview !== null}
        onClose={() => setSelectedReview(null)}
        onPhotoClick={openLightbox}
      />

      {/* Lightbox */}
      {lightbox.isOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 backdrop-blur-sm"
          onClick={closeLightbox}
        >
          <button onClick={closeLightbox} className="absolute top-6 right-6 text-white hover:text-gray-300 transition-colors z-[110]">
            <X size={32} />
          </button>

          {lightbox.images.length > 1 && (
            <button
              onClick={prevLightboxImage}
              className="absolute left-4 md:left-8 top-1/2 -translate-y-1/2 w-12 h-12 md:w-16 md:h-16 bg-white/10 hover:bg-white/20 rounded-full flex items-center justify-center text-white transition-colors z-[110]"
            >
              <ChevronLeft size={32} />
            </button>
          )}

          <img
            src={lightbox.images[lightbox.index]}
            alt="Fullscreen Preview"
            className="max-w-[95vw] max-h-[90vh] object-contain select-none"
            onClick={(e) => e.stopPropagation()}
          />

          {lightbox.images.length > 1 && (
            <button
              onClick={nextLightboxImage}
              className="absolute right-4 md:right-8 top-1/2 -translate-y-1/2 w-12 h-12 md:w-16 md:h-16 bg-white/10 hover:bg-white/20 rounded-full flex items-center justify-center text-white transition-colors z-[110]"
            >
              <ChevronRight size={32} />
            </button>
          )}

          {lightbox.images.length > 1 && (
            <div className="absolute bottom-6 left-1/2 -translate-x-1/2 text-white/50 text-base font-medium z-[110]">
              {lightbox.index + 1} / {lightbox.images.length}
            </div>
          )}
        </div>
      )}
    </Layout>
  );
}
