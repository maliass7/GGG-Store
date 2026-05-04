import { Link, useLocation } from "react-router-dom";
import Layout from "@/components/Layout";
import { useTranslation } from "react-i18next";

interface OrderConfirmationState {
  deliveryType?: "courier" | "pickup";
  deliveryDate?: string; // "YYYY-MM-DD"
  deliveryTime?: string; // "09:00 — 12:00"
  address?: string;
  pickupPointName?: string | null;
  pickupPointHours?: string | null;
  paymentMethod?: string;
  totalPrice?: number;
}

function formatDateRu(iso?: string): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  return `${dd}.${mm}`;
}

export default function OrderConfirmation() {
  const { t } = useTranslation();
  const location = useLocation();
  const state = (location.state ?? {}) as OrderConfirmationState;

  const isPickup = state.deliveryType === "pickup";
  const isCourier = state.deliveryType === "courier";
  const formattedDate = formatDateRu(state.deliveryDate);

  return (
    <Layout>
      <div className="max-w-[800px] mx-auto px-20 py-20 text-center">
        <h1 className="text-4xl font-medium mb-10">{t("orders.confirmed")}</h1>

        {/* Success icon */}
        <div className="flex justify-center mb-8">
          <div className="relative">
            {/* Green checkmark circle */}
            <div className="w-32 h-32 rounded-full bg-green-500 flex items-center justify-center mb-4">
              <svg
                width="60"
                height="60"
                viewBox="0 0 60 60"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  d="M10 30L25 45L50 15"
                  stroke="white"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            {/* Phone illustration */}
            <div className="flex justify-center">
              <svg
                width="120"
                height="180"
                viewBox="0 0 120 180"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <rect x="20" y="10" width="80" height="160" rx="12" fill="#E5E5E5" />
                <rect x="25" y="15" width="70" height="150" rx="8" fill="white" />
                <circle cx="60" cy="155" r="3" fill="#454545" />
                {/* Smiley face */}
                <circle cx="45" cy="70" r="3" fill="#454545" />
                <circle cx="75" cy="70" r="3" fill="#454545" />
                <path
                  d="M45 90C45 90 50 100 60 100C70 100 75 90 75 90"
                  stroke="#454545"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
            </div>
          </div>
        </div>

        {/* Delivery info — реальные данные из state */}
        {isCourier && (
          <>
            {formattedDate && (
              <div className="text-lg mb-2">
                {t("orders.deliveryExpected")}{" "}
                <span className="font-medium text-[#750DC5]">{formattedDate}</span>
              </div>
            )}
            {state.deliveryTime && (
              <div className="text-lg mb-2">
                {t("orders.deliveryTime")}{" "}
                <span className="font-medium text-[#750DC5]">{state.deliveryTime}</span>
              </div>
            )}
            {state.address && (
              <div className="text-base text-gray-500 mb-8">{state.address}</div>
            )}
            <p className="text-base text-gray-600 mb-10">
              Курьер позвонит вам за час до доставки
            </p>
          </>
        )}

        {isPickup && (
          <>
            {formattedDate && (
              <div className="text-lg mb-2">
                {t("orders.deliveryExpected")}{" "}
                <span className="font-medium text-[#750DC5]">{formattedDate}</span>
              </div>
            )}
            {state.pickupPointName && (
              <div className="text-lg mb-1 font-medium">{state.pickupPointName}</div>
            )}
            {state.address && (
              <div className="text-base text-gray-500 mb-2">{state.address}</div>
            )}
            {state.pickupPointHours && (
              <div className="text-sm text-gray-400 mb-8">⏰ {state.pickupPointHours}</div>
            )}
            <p className="text-base text-gray-600 mb-10">
              Заказ будет ожидать вас в пункте выдачи
            </p>
          </>
        )}

        {/* Фоллбэк: state пустой (например, после обновления страницы) */}
        {!isCourier && !isPickup && (
          <p className="text-base text-gray-600 mb-10">
            {t("orders.courierHint")}
          </p>
        )}

        <Link
          to="/catalog"
          className="inline-block bg-[#091D9E] text-white px-8 py-3 rounded-lg text-lg font-medium hover:bg-[#0a1a8a] transition-colors"
        >
          {t("orders.goToCatalog")}
        </Link>
      </div>
    </Layout>
  );
}
