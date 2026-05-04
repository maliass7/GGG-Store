import { useState, useEffect, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import Layout from "@/components/Layout";
import { ChevronLeft, X, Loader2, KeyRound, Heart } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useQuery, useQueries, useMutation, useQueryClient } from "@tanstack/react-query";
import { useCart } from "@/hooks/useCart";
import { useFavorites } from "@/hooks/useFavorites";
import { useAuth } from "@/hooks/useAuth";
import { getMyOrders, type Order } from "@/shared/api/orders.api";
import {
  getProductReviews,
  createReview,
  updateReview,
  type Review as ApiReview,
} from "@/shared/api/reviews.api";
import { uploadFileApi } from "@/shared/api/files.api";
import type { Product } from "@/shared/types/product.types";

// ─── Stars Component ─────────────────────────────────────────────────────────

function InteractiveStars({ rating, onRatingChange, size = 20 }: { rating: number; onRatingChange?: (r: number) => void; size?: number }) {
  const [hoverRating, setHoverRating] = useState(0);

  return (
    <div className="flex gap-1" onMouseLeave={() => setHoverRating(0)}>
      {[1, 2, 3, 4, 5].map((star) => (
        <svg
          key={star}
          width={size}
          height={size}
          viewBox="0 0 16 16"
          fill="none"
          className={`cursor-pointer transition-transform ${onRatingChange ? "hover:scale-110" : ""}`}
          onMouseEnter={() => setHoverRating(star)}
          onClick={() => onRatingChange?.(star)}
        >
          <path
            d="M7.524 1.476a.5.5 0 0 1 .952 0l1.199 3.718a.5.5 0 0 0 .476.345l3.906.009c.486 0 .688.622.295.906L11.187 8.726a.5.5 0 0 0-.182.558l1.215 3.712c.151.461-.38.845-.772.559L8.295 11.255a.5.5 0 0 0-.59 0L4.55 13.556c-.392.286-.923-.098-.772-.559l1.215-3.712a.5.5 0 0 0-.182-.558L1.648 6.454c-.393-.284-.191-.906.295-.906l3.906-.009a.5.5 0 0 0 .476-.345L7.524 1.476Z"
            fill={star <= (hoverRating || rating) ? "#750DC5" : "#D1D1D1"}
          />
        </svg>
      ))}
    </div>
  );
}

// ─── Review Modal ─────────────────────────────────────────────────────────────

interface ReviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  productId: number | null;
  productName: string;
  initialRating: number;
  existingReview: ApiReview | null;
}

function ReviewModal({ isOpen, onClose, productId, productName, initialRating, existingReview }: ReviewModalProps) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [rating, setRating] = useState(initialRating);
  const [pros, setPros] = useState("");
  const [cons, setCons] = useState("");
  const [mediaUrls, setMediaUrls] = useState<string[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Initialize fields when modal opens or existing review changes
  useEffect(() => {
    if (isOpen) {
      setError(null);
      if (existingReview) {
        setRating(existingReview.rating);
        setPros(existingReview.pros ?? "");
        setCons(existingReview.cons ?? "");
        setMediaUrls(existingReview.media.map((m) => m.url));
      } else {
        setRating(initialRating);
        setPros("");
        setCons("");
        setMediaUrls([]);
      }
    }
  }, [isOpen, existingReview, initialRating]);

  // Загрузка выбранных файлов на /files/upload — получаем готовые URL
  const handleFilesSelected = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setError(null);
    setIsUploading(true);
    try {
      const uploaded = await Promise.all(
        Array.from(files).map((f) => uploadFileApi(f)),
      );
      setMediaUrls((prev) => [...prev, ...uploaded.map((u) => u.url)]);
    } catch (err: any) {
      setError(err?.response?.data?.message ?? err?.message ?? "Не удалось загрузить фото");
    } finally {
      setIsUploading(false);
    }
  };

  const handleRemovePhoto = (url: string) => {
    setMediaUrls((prev) => prev.filter((u) => u !== url));
  };

  const createMutation = useMutation({
    mutationFn: (dto: { rating: number; pros?: string; cons?: string; mediaUrls?: string[] }) => {
      if (!productId) throw new Error("productId is required");
      return createReview(productId, dto);
    },
    onSuccess: () => {
      if (productId) {
        queryClient.invalidateQueries({ queryKey: ["product-reviews", productId] });
        queryClient.invalidateQueries({ queryKey: ["my-reviews"] });
      }
      onClose();
    },
    onError: (err: any) => {
      setError(err?.response?.data?.message ?? err?.message ?? "Ошибка отправки");
    },
  });

  const updateMutation = useMutation({
    mutationFn: (dto: { rating: number; pros?: string; cons?: string; mediaUrls?: string[] }) => {
      if (!productId || !existingReview) throw new Error("review context missing");
      return updateReview(productId, existingReview.id, dto);
    },
    onSuccess: () => {
      if (productId) {
        queryClient.invalidateQueries({ queryKey: ["product-reviews", productId] });
        queryClient.invalidateQueries({ queryKey: ["my-reviews"] });
      }
      onClose();
    },
    onError: (err: any) => {
      setError(err?.response?.data?.message ?? err?.message ?? "Ошибка сохранения");
    },
  });

  const isSubmitting = createMutation.isPending || updateMutation.isPending;

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!productId) return;
    setError(null);
    const payload = {
      rating,
      pros: pros.trim() || undefined,
      cons: cons.trim() || undefined,
      mediaUrls: mediaUrls.length > 0 ? mediaUrls : undefined,
    };
    if (existingReview) {
      updateMutation.mutate(payload);
    } else {
      createMutation.mutate(payload);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" onClick={onClose}>
      <div className="bg-white dark:bg-zinc-900 w-full max-w-lg rounded-2xl shadow-xl overflow-hidden flex flex-col" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-gray-100 dark:border-zinc-800">
          <h3 className="font-medium text-[#0C0C0C] dark:text-white">
            {existingReview ? t("review_modal.editTitle") : t("review_modal.title")} {productName}
          </h3>
          <button onClick={onClose} className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-white transition-colors">
            <X size={20} />
          </button>
        </div>

        {/* Content */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div className="flex flex-col items-center justify-center gap-3 py-2">
            <p className="text-sm font-medium text-gray-600 dark:text-gray-300">{t("review_modal.rating")}</p>
            <InteractiveStars rating={rating} onRatingChange={setRating} size={32} />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-600 dark:text-gray-400 mb-2">{t("review_modal.pros")}</label>
            <textarea
              value={pros}
              onChange={(e) => setPros(e.target.value)}
              className="w-full p-3 bg-gray-50 dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#750DC5]/50 transition-all resize-none text-sm dark:text-white"
              rows={2}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-600 dark:text-gray-400 mb-2">{t("review_modal.cons")}</label>
            <textarea
              value={cons}
              onChange={(e) => setCons(e.target.value)}
              className="w-full p-3 bg-gray-50 dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#750DC5]/50 transition-all resize-none text-sm dark:text-white"
              rows={2}
            />
          </div>

          {/* Загрузка фото */}
          <div>
            <label className="block text-sm font-medium text-gray-600 dark:text-gray-400 mb-2">
              {t("review_modal.addPhoto")}
            </label>

            {mediaUrls.length > 0 && (
              <div className="flex gap-2 flex-wrap mb-3">
                {mediaUrls.map((url) => (
                  <div
                    key={url}
                    className="relative w-20 h-20 rounded-lg overflow-hidden border border-gray-200 dark:border-zinc-700"
                  >
                    <img src={url} alt="" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => handleRemovePhoto(url)}
                      className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80"
                      aria-label="remove"
                    >
                      <X size={12} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <label className="flex items-center justify-center w-full p-4 border-2 border-dashed border-gray-300 dark:border-zinc-700 rounded-xl cursor-pointer hover:border-[#750DC5] hover:bg-[#750DC5]/5 transition-all text-sm font-medium text-[#750DC5]">
              {isUploading
                ? t("review_modal.sending", { defaultValue: "Загрузка..." })
                : t("review_modal.addPhoto")}
              <input
                type="file"
                multiple
                accept="image/*"
                className="hidden"
                disabled={isUploading}
                onChange={(e) => {
                  handleFilesSelected(e.target.files);
                  e.target.value = "";
                }}
              />
            </label>
          </div>

          {error && (
            <p className="text-sm text-red-500 text-center">{error}</p>
          )}

          <button
            type="submit"
            disabled={rating === 0 || isSubmitting || isUploading || !productId}
            className="w-full py-3.5 mt-2 bg-[#091D9E] text-white text-base font-semibold rounded-xl hover:bg-[#0a1a8a] transition-colors disabled:opacity-50"
          >
            {isSubmitting 
              ? t("review_modal.sending") 
              : existingReview 
                ? t("review_modal.saveChanges") 
                : t("review_modal.submit")}
          </button>
        </form>
      </div>
    </div>
  );
}

// ─── Purchases Component ──────────────────────────────────────────────────────

// Допустимые статусы заказа с бэкенда — см. shared/types/orders.types.ts
type OrderStatus =
  | "new"
  | "processing"
  | "shipped"
  | "ready_for_pickup"
  | "delivered"
  | "cancelled";
type BadgeColor = "green" | "blue" | "amber" | "red" | "gray";

// Ключ i18n для подписи бейджа (соответствует ключам в locales/*.json → orderStatus.status)
type StatusKey =
  | "new"
  | "processing"
  | "readyForPickup"
  | "shipped"
  | "delivered"
  | "cancelled";

interface MockPurchase {
  id: string;
  orderId: number;
  product: Product;
  orderStatus: OrderStatus | string;
  deliveryType: string | null;
  statusKey: StatusKey | string;
  badgeColor: BadgeColor;
  pickupCode?: string;
  rating: number;
  date: string;
  specs: { label: string; value: string }[];
}

// Маппинг статуса заказа → ключ i18n и цвет бейджа.
// 'ready_for_pickup' — отдельный статус (бэкенд гарантирует, что он ставится
// только для deliveryType === 'pickup'), поэтому больше не вычисляем его
// из комбинации SHIPPED + PICKUP.
function mapOrderStatus(
  orderStatus: string,
): { key: StatusKey | string; color: BadgeColor } {
  switch (orderStatus) {
    case "new":
      return { key: "new", color: "gray" };
    case "processing":
      return { key: "processing", color: "amber" };
    case "shipped":
      return { key: "shipped", color: "amber" };
    case "ready_for_pickup":
      return { key: "readyForPickup", color: "blue" };
    case "delivered":
      return { key: "delivered", color: "green" };
    case "cancelled":
      return { key: "cancelled", color: "red" };
    default:
      return { key: orderStatus, color: "gray" };
  }
}

// Tailwind-классы для каждого цвета бейджа
const BADGE_CLASSES: Record<BadgeColor, string> = {
  green: "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300",
  blue: "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300",
  amber: "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300",
  red: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300",
  gray: "bg-gray-100 text-gray-700 dark:bg-zinc-800 dark:text-gray-300",
};

// Плоский список покупок из массива заказов
function flattenOrdersToPurchases(orders: Order[]): MockPurchase[] {
  return orders.flatMap((order) => {
    const { key, color } = mapOrderStatus(order.status);
    return order.items.map<MockPurchase>((item) => ({
      id: `${order.id}-${item.id}`,
      orderId: order.id,
      product: item.product,
      orderStatus: order.status,
      deliveryType: order.deliveryType ?? null,
      statusKey: key,
      badgeColor: color,
      pickupCode: order.pickupCode ?? undefined,
      rating: 0,
      date: order.createdAt,
      specs: [],
    }));
  });
}

export default function Purchases() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { addItem, items: cartItems } = useCart();
  const { toggleFavorite, isFavorite } = useFavorites();
  const { user } = useAuth();
  const currentUserId = user?.id;

  // Реальная история заказов с бэкенда
  const { data: orders, isLoading, isError } = useQuery({
    queryKey: ["my-orders"],
    queryFn: getMyOrders,
  });

  const purchases = useMemo<MockPurchase[]>(() => {
    if (!orders) return [];
    const flat = flattenOrdersToPurchases(orders);
    // Приоритет сортировки (меньше = выше):
    //  0 — "Готов к выдаче" (status === 'ready_for_pickup')
    //  1 — активные в работе (new / processing / shipped)
    //  2 — доставленные (delivered)
    //  3 — отменённые (cancelled)
    //  Внутри каждой группы — по дате, самые свежие выше.
    const priority = (p: MockPurchase): number => {
      if (p.orderStatus === "cancelled") return 3;
      if (p.orderStatus === "delivered") return 2;
      if (p.orderStatus === "ready_for_pickup") return 0;
      return 1;
    };
    return flat.sort((a, b) => {
      const diff = priority(a) - priority(b);
      if (diff !== 0) return diff;
      return new Date(b.date).getTime() - new Date(a.date).getTime();
    });
  }, [orders]);

  // Уникальные productId для доставленных заказов — для подгрузки моих отзывов
  const deliveredProductIds = useMemo(
    () => Array.from(new Set(purchases.filter((p) => p.orderStatus === "delivered").map((p) => p.product.id))),
    [purchases],
  );

  const reviewQueries = useQueries({
    queries: deliveredProductIds.map((pid) => ({
      queryKey: ["product-reviews", pid],
      queryFn: () => getProductReviews(pid),
      staleTime: 60_000,
      enabled: Boolean(currentUserId),
    })),
  });

  // Карта: productId → мой отзыв (если оставлял)
  const myReviewByProduct = useMemo(() => {
    const map = new Map<number, ApiReview>();
    reviewQueries.forEach((q, idx) => {
      const pid = deliveredProductIds[idx];
      const mine = q.data?.reviews.find((r) => r.user.id === currentUserId);
      if (mine) map.set(pid, mine);
    });
    return map;
  }, [reviewQueries, deliveredProductIds, currentUserId]);

  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [selectedProductForReview, setSelectedProductForReview] = useState<{
    productId: number;
    name: string;
    rating: number;
    existingReview: ApiReview | null;
  } | null>(null);

  // Переход на страницу получения заказа с передачей pickupCode и orderId
  const goToPickup = (purchase: MockPurchase) => {
    if (!purchase.pickupCode) return;
    navigate("/order-pickup", {
      state: {
        pickupCode: purchase.pickupCode,
        orderId: purchase.orderId,
        productName: purchase.product.name,
      },
    });
  };

  // Открываем модалку мгновенно, опираясь на уже загруженный кэш myReviewByProduct.
  // useQueries на все delivered-товары обычно успевает раньше клика;
  // если нет — модалка откроется как «новый отзыв», а backend вернёт конфликт,
  // который покажется под формой.
  const openReviewModal = (purchase: MockPurchase, initialRating: number) => {
    const existing = myReviewByProduct.get(purchase.product.id) ?? null;
    setSelectedProductForReview({
      productId: purchase.product.id,
      name: purchase.product.name,
      rating: existing?.rating ?? initialRating,
      existingReview: existing,
    });
    setReviewModalOpen(true);
  };

  const closeReviewModal = () => {
    setReviewModalOpen(false);
    setSelectedProductForReview(null);
  };

  // По клику "В корзину" — добавляем повторно, если есть в наличии.
  // Если товар уже в корзине — переходим на страницу корзины.
  const handleReorder = (purchase: MockPurchase) => {
    const inCart = cartItems.some((i) => i.productId === purchase.product.id);
    if (inCart) {
      navigate("/cart");
      return;
    }
    if (purchase.product.stockQuantity > 0) {
      addItem(purchase.product);
    }
  };

  return (
    <Layout>
      <div className="max-w-[1280px] mx-auto px-4 md:px-10 lg:px-20 py-6 md:py-10">
        
        {/* Breadcrumbs */}
        <div className="flex items-center gap-4 mb-8 text-sm md:text-base text-[#ABABAB]">
          <Link to="/profile" className="hover:text-[#454545] transition-colors">{t("purchases.breadcrumbProfile")}</Link>
          <span>/</span>
          <span className="text-[#838383]">{t("purchases.breadcrumbPurchases")}</span>
        </div>

        {/* Title */}
        <div className="flex items-center gap-5 mb-8 border-b border-gray-200 dark:border-zinc-800 pb-4">
          <button onClick={() => navigate("/profile")} className="flex items-center hover:bg-gray-100 p-1 rounded-lg transition-colors">
            <ChevronLeft size={28} className="stroke-[#0C0C0C] dark:stroke-white stroke-2" />
          </button>
          <h1 className="text-2xl md:text-[32px] font-normal text-[#0C0C0C] dark:text-white">
            {t("purchases.title")}
          </h1>
        </div>

        {/* Purchases List */}
        <div className="flex flex-col gap-4">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-20 text-center bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800 rounded-2xl">
              <Loader2 size={32} className="animate-spin text-[#091D9E] mb-3" />
              <p className="text-sm text-gray-500 dark:text-gray-400">
                {t("purchases.loading", { defaultValue: "Загрузка покупок..." })}
              </p>
            </div>
          ) : isError ? (
            <div className="flex flex-col items-center justify-center py-20 text-center bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800 rounded-2xl">
              <p className="text-lg text-red-500 mb-2">
                {t("purchases.loadError", { defaultValue: "Не удалось загрузить покупки" })}
              </p>
            </div>
          ) : purchases.length > 0 ? (
            purchases.map((purchase) => (
              <div key={purchase.id} className="flex flex-col md:flex-row bg-white dark:bg-zinc-900 border border-t-0 md:border-t border-gray-200 dark:border-zinc-800 rounded-2xl md:rounded-xl p-4 md:p-6 gap-6 transition-colors shadow-sm md:shadow-none hover:shadow-md">
                
                {/* 1. Изображение */}
                <div className="flex-shrink-0 w-full md:w-[150px] flex flex-col items-center mb-6 md:mb-0">
                  <div className="w-[150px] h-[150px] bg-[#F6F6F6] dark:bg-zinc-800 rounded-xl p-4 flex items-center justify-center relative">
                    {/* Бейдж скидки — стиль 1—1 из ProductCard */}
                    {purchase.product.oldPrice && purchase.product.oldPrice > purchase.product.price && (
                      <div className="absolute top-4 right-4 z-10 px-3 py-1 rounded bg-yellow-500 text-black text-sm font-medium">
                        -{Math.round(((purchase.product.oldPrice - purchase.product.price) / purchase.product.oldPrice) * 100)}%
                      </div>
                    )}
                    <img 
                      src={purchase.product.imageUrl || "/placeholder.svg"} 
                      alt={purchase.product.name} 
                      className="w-full h-full object-contain mix-blend-multiply dark:mix-blend-normal"
                    />
                  </div>
                  {/* Современный бейдж статуса заказа под фото */}
                  <span
                    className={`mt-3 inline-flex items-center px-2 py-1 rounded-md text-xs font-medium ${BADGE_CLASSES[purchase.badgeColor]}`}
                  >
                    {t(`purchases.status.${purchase.statusKey}`, { defaultValue: purchase.statusKey })}
                  </span>
                </div>

                {/* 2. Информация */}
                <div className="flex-1 min-w-0 flex flex-col">
                  <h3 className="text-xl font-normal text-[#0C0C0C] dark:text-white mb-4 line-clamp-2 leading-snug">
                    <Link to={`/product/${purchase.product.id}`} className="hover:text-[#091D9E] transition-colors">
                      {purchase.product.name}
                    </Link>
                  </h3>

                  {/* Характеристики */}
                  <div className="flex flex-col gap-1.5 mb-6">
                    {purchase.specs.map((spec, i) => (
                      <div key={i} className="text-xs text-[#838383] dark:text-gray-400 flex items-center gap-1 max-w-[280px]">
                        <span>{t(`filterNames.${spec.label}`, { defaultValue: spec.label })}:</span>
                        <span>{spec.value}</span>
                      </div>
                    ))}
                  </div>

                  {/* Статус наличия снизу слева (В наличии / Нет в наличии) */}
                  <div className="mt-auto flex items-center gap-4">
                    <span className={`text-xs ${purchase.product.stockQuantity > 0 ? "text-green-500" : "text-gray-400"}`}>
                      {purchase.product.stockQuantity > 0 ? t("purchases.inStock") : t("purchases.outOfStock")}
                    </span>
                    
                    {/* Кнопка "В избранное" (Сердечко) */}
                    {(() => {
                      const isFav = isFavorite(purchase.product.id);
                      return (
                        <button
                          onClick={() =>
                            toggleFavorite({
                              id: purchase.product.id,
                              name: purchase.product.name,
                              price: purchase.product.price,
                              oldPrice: purchase.product.oldPrice ?? null,
                              imageUrl: purchase.product.imageUrl ?? null,
                              images: purchase.product.images,
                              stockQuantity: purchase.product.stockQuantity,
                            })
                          }
                          aria-label={t("catalog.addToFavorites")}
                          className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
                            isFav
                              ? "bg-[#750DC5]/10 text-[#750DC5] hover:bg-[#750DC5]/20"
                              : "bg-gray-50 hover:bg-gray-100 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-gray-500 dark:text-gray-400"
                          }`}
                        >
                          <Heart
                            className="w-4 h-4 transition-transform active:scale-75"
                            fill={isFav ? "currentColor" : "none"}
                          />
                        </button>
                      );
                    })()}
                  </div>
                </div>

                {/* 3. Цена, Статус, Звезды */}
                <div className="flex-shrink-0 w-full md:w-[220px] flex flex-col items-start md:items-end gap-3 text-left md:text-right mt-4 md:mt-0">
                  {/* Звезды рейтинга — только для полученных заказов */}
                  {purchase.orderStatus === "delivered" ? (
                    <div className="w-full flex justify-start md:justify-end mb-4 md:mb-6">
                      <InteractiveStars
                        rating={myReviewByProduct.get(purchase.product.id)?.rating ?? 0}
                        onRatingChange={(r) => openReviewModal(purchase, r)}
                      />
                    </div>
                  ) : (
                    <div className="w-full mb-4 md:mb-6" />
                  )}

                  <div className="w-full flex flex-col sm:flex-row md:flex-col items-start sm:items-center md:items-end justify-between md:justify-end gap-4 md:gap-2 mt-auto">
                    {/* Цена */}
                    <div className="flex flex-row md:flex-col items-center md:items-end gap-3 md:gap-0">
                      <span className="text-[22px] font-medium text-[#0C0C0C] dark:text-white leading-none">
                        {purchase.product.price.toLocaleString("ru-RU")} ₽
                      </span>
                      {purchase.product.oldPrice && (
                        <span className="text-sm text-[#ABABAB] line-through mt-1">
                          {purchase.product.oldPrice.toLocaleString("ru-RU")} ₽
                        </span>
                      )}
                    </div>

                    {/* Кнопка "Код получения" — показываем всегда, когда код выдан и заказ не отменён/не выдан,
                        чтобы покупатель мог показать его курьеру/в пункте выдачи заранее. */}
                    {purchase.pickupCode && purchase.orderStatus !== "cancelled" && purchase.orderStatus !== "delivered" ? (
                      <button
                        onClick={() => goToPickup(purchase)}
                        className="w-full sm:w-auto md:w-[200px] h-11 md:h-10 mt-2 md:mt-4 rounded-xl text-xs font-semibold uppercase tracking-wider transition-all inline-flex items-center justify-center gap-2 border-2 border-green-600 text-green-700 dark:text-green-400 hover:bg-green-50 dark:hover:bg-green-950/30"
                      >
                        <KeyRound size={14} />
                        {t("purchases.pickupCode", { defaultValue: "Код получения" })}
                      </button>
                    ) : (() => {
                      const isInCart = cartItems.some((i) => i.productId === purchase.product.id);
                      const outOfStock = purchase.product.stockQuantity === 0;
                      return (
                        <button
                          onClick={() => handleReorder(purchase)}
                          disabled={outOfStock && !isInCart}
                          className={`w-full sm:w-auto md:w-[200px] h-11 md:h-10 mt-2 md:mt-4 rounded-xl text-xs font-semibold uppercase tracking-wider transition-all disabled:opacity-50 disabled:cursor-not-allowed ${
                            isInCart
                              ? "bg-green-100 hover:bg-green-200 text-green-700 dark:bg-green-900/40 dark:text-green-400 border border-green-200 dark:border-green-800"
                              : outOfStock
                                ? "bg-[#E5E5E5] text-[#838383] dark:bg-zinc-800 dark:text-gray-400"
                                : "bg-[#091D9E] text-white hover:bg-[#0a1a8a]"
                          }`}
                        >
                          {isInCart
                            ? t("catalog.inCart")
                            : outOfStock
                              ? t("purchases.outOfStock")
                              : t("purchases.addToCart")}
                        </button>
                      );
                    })()}
                  </div>
                </div>

              </div>
            ))
          ) : (
            <div className="flex flex-col items-center justify-center py-20 text-center bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800 rounded-2xl">
              <p className="text-lg text-gray-500 dark:text-gray-400 mb-4">{t("purchases.empty")}</p>
              <Link to="/catalog" className="bg-[#091D9E] text-white px-6 py-3 rounded-xl hover:bg-[#0a1a8a] transition-colors font-medium">
                {t("purchases.goToCatalog")}
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Модалка отзывов */}
      <ReviewModal
        isOpen={reviewModalOpen}
        onClose={closeReviewModal}
        productId={selectedProductForReview?.productId ?? null}
        productName={selectedProductForReview?.name || ""}
        initialRating={selectedProductForReview?.rating || 0}
        existingReview={selectedProductForReview?.existingReview ?? null}
      />
    </Layout>
  );
}
