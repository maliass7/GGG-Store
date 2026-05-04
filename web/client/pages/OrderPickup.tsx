import { Link, useLocation } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { CheckCircle2, MapPin, Calendar, Truck, Store, Clock } from "lucide-react";
import Layout from "@/components/Layout";
import { useTranslation } from "react-i18next";
import { getMyOrders, type Order } from "@/shared/api/orders.api";

interface OrderPickupState {
  pickupCode?: string;
  orderId?: number;
  productName?: string;
}

// ─── Хелперы форматирования ─────────────────────────────────────────────────

// Форматирует одну дату в виде «12 мая»
function formatShortDate(value?: string | null): string | null {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString("ru-RU", { day: "numeric", month: "long" });
}

// Возвращает строку с датой/диапазоном для отображения, либо null
function formatDateRange(from?: string | null, to?: string | null): string | null {
  const a = formatShortDate(from);
  const b = formatShortDate(to);
  if (a && b && a !== b) return `${a} – ${b}`;
  return a ?? b ?? null;
}

// ─── Блок с деталями доставки ───────────────────────────────────────────────

interface DeliveryInfoProps {
  order?: Order;
  isCourier: boolean;
}

function DeliveryInfo({ order, isCourier }: DeliveryInfoProps) {
  const dateRange = formatDateRange(order?.deliveryDateFrom, order?.deliveryDateTo);
  const timeSlot = order?.deliveryTimeSlot ?? null;
  const address = order?.deliveryAddress ?? null;

  // Если совсем нет данных — ничего не рендерим
  if (!dateRange && !timeSlot && !address && !order) return null;

  const methodIcon = isCourier ? (
    <Truck className="w-5 h-5 text-[#091D9E] shrink-0" />
  ) : (
    <Store className="w-5 h-5 text-[#091D9E] shrink-0" />
  );
  const methodLabel = isCourier ? "Доставка курьером" : "Пункт выдачи заказа";

  return (
    <div className="bg-white border border-[#E5E5E5] rounded-2xl p-5 sm:p-6 mb-6 w-full max-w-sm sm:max-w-md md:max-w-[600px] mx-auto text-left shadow-sm">
      <div className="grid grid-cols-1 gap-4 sm:gap-5">
        {/* Способ получения */}
        <div className="flex items-start gap-3">
          {methodIcon}
          <div className="min-w-0">
            <p className="text-xs uppercase tracking-wider text-[#9A9A9A] mb-0.5">
              Способ получения
            </p>
            <p className="text-sm sm:text-base font-medium text-[#0C0C0C] break-words">
              {methodLabel}
            </p>
            {address && (
              <p className="mt-1 text-sm text-[#454545] flex items-start gap-1.5 break-words">
                <MapPin className="w-4 h-4 mt-0.5 text-[#9A9A9A] shrink-0" />
                <span>{address}</span>
              </p>
            )}
          </div>
        </div>

        {/* Когда ожидать */}
        {(dateRange || timeSlot) && (
          <div className="flex items-start gap-3 pt-4 border-t border-[#F0F0F0]">
            <Calendar className="w-5 h-5 text-[#091D9E] shrink-0" />
            <div className="min-w-0">
              <p className="text-xs uppercase tracking-wider text-[#9A9A9A] mb-0.5">
                Когда ожидать
              </p>
              {dateRange && (
                <p className="text-sm sm:text-base font-medium text-[#0C0C0C]">
                  {dateRange}
                </p>
              )}
              {isCourier && timeSlot && (
                <p className="mt-1 text-sm text-[#454545] flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-[#9A9A9A]" />
                  <span>{timeSlot}</span>
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Основной компонент ─────────────────────────────────────────────────────

export default function OrderPickup() {
  const { t } = useTranslation();
  const location = useLocation();
  const state = (location.state ?? {}) as OrderPickupState;
  const pickupCode = state.pickupCode;
  const orderId = state.orderId;
  const queryClient = useQueryClient();

  // Опрашиваем бэкенд каждые 4 секунды, чтобы узнать, когда кассир выдал заказ.
  // Как только order.status === 'delivered', покажем пользователю зелёный бейдж «Заказ выдан».
  const { data: orders } = useQuery({
    queryKey: ["my-orders"],
    queryFn: getMyOrders,
    refetchInterval: 4000,
    refetchIntervalInBackground: false,
  });

  const currentOrder = orderId
    ? orders?.find((o) => o.id === orderId)
    : undefined;

  const isDelivered = currentOrder?.status === "delivered";
  const isCancelled = currentOrder?.status === "cancelled";
  const isCourier = currentOrder?.deliveryType === "courier";

  // Как только заказ стал выдан — останавливаем лишние запросы
  const wasDeliveredRef = useRef(false);
  useEffect(() => {
    if (isDelivered && !wasDeliveredRef.current) {
      wasDeliveredRef.current = true;
      queryClient.invalidateQueries({ queryKey: ["my-orders"] });
    }
  }, [isDelivered, queryClient]);

  return (
    <Layout>
      <div className="max-w-[800px] mx-auto px-4 sm:px-10 md:px-20 py-8 sm:py-14 md:py-20">
        {/* Breadcrumbs */}
        <div className="flex flex-wrap items-center gap-1 sm:gap-2 mb-8 text-xs sm:text-sm">
          <Link to="/profile" className="text-[#ABABAB] whitespace-nowrap">{t("orders.pickup.breadcrumbProfile")}</Link>
          <span className="text-[#ABABAB]">/</span>
          <Link to="/profile/purchases" className="text-[#ABABAB] whitespace-nowrap">{t("orders.pickup.breadcrumbPurchases")}</Link>
          <span className="text-[#ABABAB]">/</span>
          <span className="text-[#838383] whitespace-nowrap">{t("orders.pickup.breadcrumbReceive")}</span>
        </div>

        {/* Title with back button */}
        <div className="flex items-center gap-5 mb-10">
          <Link to="/profile/purchases" className="flex items-center">
            <svg
              width="13"
              height="26"
              viewBox="0 0 13 26"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M13 0L0.725907 11.6604C0.325147 12.0411 0.309295 12.6748 0.690518 13.075L13 26"
                stroke="#0C0C0C"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </Link>
          <h1 className="text-2xl sm:text-3xl md:text-4xl font-normal text-[#0C0C0C]">{t("orders.pickup.title")}</h1>
        </div>

        {/* Content */}
        <div className="text-center">
          {isDelivered ? (
            /* Успешная выдача — показываем зелёный бейдж вместо кода */
            <div
              className="bg-green-50 border-2 border-green-400 rounded-2xl py-10 px-6 sm:py-14 sm:px-10 mb-6 w-full max-w-sm sm:max-w-md md:max-w-[600px] mx-auto flex flex-col items-center gap-4 animate-in fade-in zoom-in-95 duration-300"
              role="status"
              aria-live="polite"
            >
              <CheckCircle2 className="w-16 h-16 sm:w-20 sm:h-20 text-green-600" strokeWidth={1.5} />
              <h2 className="text-2xl sm:text-3xl font-semibold text-green-700">
                Заказ выдан
              </h2>
              <p className="text-sm sm:text-base text-green-700/80">
                Спасибо за покупку! Код больше не нужен.
              </p>
              <Link
                to="/profile/purchases"
                className="mt-2 inline-flex items-center justify-center px-6 py-3 rounded-xl bg-green-600 text-white text-sm font-semibold hover:bg-green-700 transition-colors"
              >
                Вернуться к покупкам
              </Link>
            </div>
          ) : isCancelled ? (
            /* Заказ отменён */
            <div className="bg-red-50 border-2 border-red-300 rounded-2xl py-10 px-6 mb-6 w-full max-w-sm sm:max-w-md md:max-w-[600px] mx-auto">
              <h2 className="text-2xl font-semibold text-red-700 mb-2">Заказ отменён</h2>
              <p className="text-sm text-red-700/80">Код выдачи больше не действителен.</p>
            </div>
          ) : isCourier ? (
            /* КУРЬЕРСКАЯ ДОСТАВКА: акцент на дате/адресе, код — вспомогательный внизу */
            <>
              <p className="text-base sm:text-lg mb-6">
                Курьер скоро привезёт заказ по указанному адресу
              </p>

              <DeliveryInfo order={currentOrder} isCourier />

              {/* Код компактно, под информацией о доставке */}
              <div className="mt-4 mb-6 w-full max-w-sm sm:max-w-md md:max-w-[600px] mx-auto">
                <p className="text-xs uppercase tracking-wider text-[#9A9A9A] mb-2">
                  Код для курьера
                </p>
                <div className="bg-[#F5F5F5] rounded-xl py-4 px-4 select-all">
                  <div className="text-2xl sm:text-3xl font-bold tracking-widest text-[#0C0C0C] text-center whitespace-nowrap">
                    {pickupCode ?? "—"}
                  </div>
                </div>
                <p className="mt-2 text-xs text-[#9A9A9A]">
                  Назовите этот код курьеру при получении
                </p>
              </div>
            </>
          ) : (
            /* САМОВЫВОЗ: код — главный элемент, подпись зависит от статуса */
            <>
              <DeliveryInfo order={currentOrder} isCourier={false} />

              {(() => {
                // Адаптивная подпись статуса в зависимости от стадии заказа
                const status = currentOrder?.status;
                // 'ready_for_pickup' — заказ физически ждёт клиента в ПВЗ.
                // Только в этом статусе показываем активный код выдачи.
                const isReady = status === "ready_for_pickup";
                const topHeading = isReady
                  ? t("orders.pickup.showCode")
                  : status === "processing"
                    ? "Заказ собирается — код понадобится, когда товар будет готов к выдаче"
                    : status === "new"
                      ? "Заказ принят — код станет активным после подготовки товара"
                      : t("orders.pickup.showCode");

                const badgeText = isReady
                  ? "Готов к выдаче — покажите код на кассе"
                  : status === "processing"
                    ? "Товар собирается"
                    : status === "new"
                      ? "Заказ оформлен"
                      : "Заказ в работе";

                const badgeDotColor = isReady ? "bg-green-500" : "bg-amber-400";

                return (
                  <>
                    <p className="text-base sm:text-lg mb-6 sm:mb-8">{topHeading}</p>

                    {/* Code display */}
                    <div className={`rounded-2xl py-6 px-2 sm:py-10 sm:px-6 md:py-16 md:px-8 mb-6 w-full max-w-sm sm:max-w-md md:max-w-[600px] mx-auto transition-colors ${isReady ? "bg-[#E5E5E5]" : "bg-[#F1F1F1]"}`}>
                      <div className={`text-3xl sm:text-5xl md:text-6xl font-bold tracking-normal sm:tracking-widest select-all text-center whitespace-nowrap ${isReady ? "text-[#0C0C0C]" : "text-[#9A9A9A]"}`}>
                        {pickupCode ?? "—"}
                      </div>
                    </div>

                    <p className="text-xs text-gray-500 mb-8 flex items-center justify-center gap-2">
                      <span className={`inline-block w-2 h-2 rounded-full animate-pulse ${badgeDotColor}`} />
                      {badgeText}
                    </p>
                  </>
                );
              })()}
            </>
          )}

          {state.productName && !isDelivered && (
            <p className="text-base text-gray-500 mb-2">{state.productName}</p>
          )}
          {state.orderId && !isDelivered && (
            <p className="text-sm text-gray-400">Заказ №{state.orderId}</p>
          )}
        </div>
      </div>
    </Layout>
  );
}
