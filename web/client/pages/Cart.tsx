import { Link, useNavigate } from "react-router-dom";
import Layout from "@/components/Layout";
import { Minus, Plus, X, ShoppingBasket, Loader2 } from "lucide-react";
import { useCart } from "../hooks/useCart";
import { useAuthStore } from "../shared/store/auth.store";
import { useTranslation } from "react-i18next";

export default function Cart() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { items, totalItems, totalPrice, isLoading, updateQty, deleteItem } = useCart();
  const accessToken = useAuthStore((s) => s.accessToken);
  const isAuthenticated = Boolean(accessToken);

  const totalOldPrice = items.reduce((total, item) => {
    const price = item.oldPrice ?? item.price;
    return total + price * item.quantity;
  }, 0);

  // Гостей отправляем на логин, а после входа возвращаем на /checkout —
  // за счёт слияния корзин в useAuth товары не потеряются.
  const handleCheckout = () => {
    if (!isAuthenticated) {
      navigate("/login", { state: { from: "/checkout" } });
      return;
    }
    navigate("/checkout");
  };

  // ── Загрузка (только для авторизованных) ─────────────────────────────────
  if (isLoading) {
    return (
      <Layout>
        <div className="max-w-[1280px] mx-auto px-20 py-10 flex items-center justify-center min-h-[400px]">
          <Loader2 size={48} className="animate-spin text-[#091D9E]" />
        </div>
      </Layout>
    );
  }

  // ── Пустая корзина ────────────────────────────────────────────────────────
  if (items.length === 0) {
    return (
      <Layout>
        <div className="max-w-[1280px] mx-auto px-4 md:px-10 lg:px-20 py-6 md:py-10">
          <div className="flex items-center gap-3 md:gap-4 mb-6 md:mb-8 text-sm md:text-base">
            <Link to="/" className="text-[#ABABAB] dark:text-gray-400 dark:hover:text-white transition-colors">
              {t("cart.breadcrumbHome")}
            </Link>
            <span className="text-[#ABABAB] dark:text-gray-500">/</span>
            <span className="text-[#838383] dark:text-gray-300">{t("cart.breadcrumbCart")}</span>
          </div>
          <h1 className="text-2xl md:text-[32px] font-normal text-[#0C0C0C] dark:text-white mb-6 md:mb-8 transition-colors">
            {t("cart.title")}
          </h1>

          <div className="min-h-[400px] md:min-h-[500px] flex items-center justify-center">
            <div className="text-center space-y-6">
              <div className="w-32 h-32 mx-auto mb-6 flex items-center justify-center text-[#750DC5]">
                <ShoppingBasket size={80} strokeWidth={1} />
              </div>
              <h2 className="text-2xl font-normal text-[#454545] dark:text-gray-200 transition-colors">
                {t("cart.empty")}
              </h2>
              <p className="text-lg text-[#454545] dark:text-gray-400 transition-colors">
                {t("cart.emptyHint")}
              </p>
              <Link
                to="/catalog"
                className="inline-block bg-[#091D9E] hover:bg-[#0a1a8a] text-white py-3 px-8 rounded-lg font-medium transition-colors"
              >
                {t("cart.goToCatalog")}
              </Link>
            </div>
          </div>
        </div>
      </Layout>
    );
  }

  // ── Корзина с товарами ────────────────────────────────────────────────────
  return (
    <Layout>
      <div className="max-w-[1280px] mx-auto px-4 md:px-10 lg:px-20 py-6 md:py-10">
        <div className="flex items-center gap-3 md:gap-4 mb-6 md:mb-8 text-sm md:text-base">
          <Link to="/" className="text-[#ABABAB] dark:text-gray-400 dark:hover:text-white transition-colors">
            {t("cart.breadcrumbHome")}
          </Link>
          <span className="text-[#ABABAB] dark:text-gray-500">/</span>
          <span className="text-[#838383] dark:text-gray-300">{t("cart.breadcrumbCart")}</span>
        </div>

        <h1 className="text-2xl md:text-[32px] font-normal text-[#0C0C0C] dark:text-white mb-6 md:mb-8 transition-colors">
          {t("cart.title")} ({totalItems})
        </h1>

        <div className="flex flex-col lg:flex-row gap-6 lg:gap-10">
          {/* Cart items */}
          <div className="flex-1 space-y-4 md:space-y-6">
            {items.map((item) => (
              <div
                key={item.productId}
                className="bg-white dark:bg-zinc-900 rounded-xl md:rounded-lg border dark:border-zinc-800 p-3 md:p-6 flex gap-3 md:gap-6 transition-colors"
              >
                <Link
                  to={`/product/${item.productId}`}
                  className="w-20 h-20 md:w-32 md:h-32 flex-shrink-0 cursor-pointer bg-[#F6F6F6] dark:bg-zinc-800 rounded-lg md:rounded-none p-1 md:p-0 flex items-center justify-center"
                >
                  <img
                    src={item.imageUrl ?? "/placeholder.svg"}
                    alt={item.name}
                    className="w-full h-full object-contain transition-transform hover:scale-105"
                  />
                </Link>

                <div className="flex-1 min-w-0 flex flex-col justify-between">
                  <div className="flex justify-between items-start gap-2 mb-3 md:mb-4">
                    <Link
                      to={`/product/${item.productId}`}
                      className="hover:text-[#091D9E] hover:underline transition-colors min-w-0"
                    >
                      <h3 className="text-sm md:text-lg font-medium dark:text-white transition-colors line-clamp-2 md:line-clamp-none leading-snug">
                        {item.name}
                      </h3>
                    </Link>
                    <button
                      onClick={() => deleteItem(item.productId)}
                      className="text-[#454545] dark:text-gray-400 hover:text-red-500 transition-colors flex-shrink-0 p-1 -m-1"
                      aria-label={t("cart.remove", { defaultValue: "Удалить" })}
                    >
                      <X size={18} className="md:w-5 md:h-5" />
                    </button>
                  </div>

                  <div className="flex justify-between items-center gap-2">
                    <div className="flex items-center gap-2 md:gap-3">
                      <button
                        onClick={() => updateQty(item.productId, item.quantity - 1)}
                        className="w-7 h-7 md:w-8 md:h-8 rounded border border-[#454545] dark:border-gray-500 dark:text-gray-300 flex items-center justify-center hover:bg-gray-100 dark:hover:bg-zinc-800 transition-colors flex-shrink-0"
                        aria-label="-"
                      >
                        <Minus size={14} className="md:w-4 md:h-4" />
                      </button>
                      <span className="text-base md:text-lg font-medium w-6 md:w-8 text-center dark:text-white transition-colors">
                        {item.quantity}
                      </span>
                      <button
                        onClick={() => updateQty(item.productId, item.quantity + 1)}
                        disabled={item.quantity >= item.stockQuantity}
                        className="w-7 h-7 md:w-8 md:h-8 rounded border border-[#454545] dark:border-gray-500 dark:text-gray-300 flex items-center justify-center hover:bg-gray-100 dark:hover:bg-zinc-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex-shrink-0"
                        aria-label="+"
                      >
                        <Plus size={14} className="md:w-4 md:h-4" />
                      </button>
                    </div>

                    <div className="text-right flex-shrink-0">
                      <div className="text-base md:text-xl font-bold dark:text-white transition-colors whitespace-nowrap">
                        {(item.price * item.quantity).toLocaleString("ru-RU")} ₽
                      </div>
                      {item.oldPrice && (
                        <div className="text-xs md:text-sm text-gray-400 line-through whitespace-nowrap">
                          {(item.oldPrice * item.quantity).toLocaleString("ru-RU")} ₽
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Order summary */}
          <div className="w-full lg:w-[350px] lg:flex-shrink-0">
            <div className="bg-white dark:bg-zinc-900 rounded-xl md:rounded-lg border dark:border-zinc-800 p-5 md:p-6 lg:sticky lg:top-4 transition-colors">
              <h2 className="text-lg md:text-xl font-medium mb-4 md:mb-6 dark:text-white transition-colors">
                {t("cart.summary")}
              </h2>

              <div className="space-y-3 md:space-y-4 mb-5 md:mb-6 text-sm md:text-base dark:text-gray-300 transition-colors">
                <div className="flex justify-between">
                  <span>{t("cart.items")} ({totalItems})</span>
                  <span className="whitespace-nowrap">{totalPrice.toLocaleString("ru-RU")} ₽</span>
                </div>
                <div className="flex justify-between">
                  <span>{t("cart.delivery")}</span>
                  <span className="text-green-600 dark:text-green-500 whitespace-nowrap">{t("cart.deliveryFree")}</span>
                </div>
                <hr className="dark:border-zinc-800" />
                <div className="flex justify-between text-base md:text-lg font-bold dark:text-white">
                  <span>{t("cart.total")}</span>
                  <span className="whitespace-nowrap">{totalPrice.toLocaleString("ru-RU")} ₽</span>
                </div>
                {totalOldPrice > totalPrice && (
                  <div className="text-xs md:text-sm text-green-600">
                    {t("cart.savings")}: {(totalOldPrice - totalPrice).toLocaleString("ru-RU")} ₽
                  </div>
                )}
              </div>

              <button
                onClick={handleCheckout}
                className="w-full bg-[#091D9E] text-white py-3 rounded-lg text-base md:text-lg font-medium hover:bg-[#0a1a8a] transition-colors"
              >
                {t("cart.checkout")}
              </button>

              <div className="mt-3 md:mt-4 text-xs md:text-sm text-[#454545] dark:text-gray-400 text-center transition-colors">
                {t("cart.or")}{" "}
                <Link to="/catalog" className="text-[#091D9E] underline">
                  {t("cart.continueShopping")}
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}
