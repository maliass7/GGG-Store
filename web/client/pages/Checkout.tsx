import { useState, useEffect, useMemo } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import Layout from "@/components/Layout";
import PickupMap from "@/components/PickupMap";
import { useAuth } from "@/hooks/useAuth";
import { useCart } from "@/hooks/useCart";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getProductById } from "@/shared/api/products.api";
import { usePickupPoints } from "@/shared/pickup-points/usePickupPoints";
import { checkoutOrder, buyNowOrder } from "@/shared/api/orders.api";
import { addCardApi } from "@/shared/api/users.api";
import { useToast } from "@/hooks/use-toast";
import axios from "axios";
import type { SavedCard } from "@/shared/types/auth.types";
import {
  ChevronLeft,
  Check,
  MapPin,
  CreditCard,
  QrCode,
  X,
  Wallet,
  Truck,
  ChevronDown,
  Plus,
  Loader2,
} from "lucide-react";
import { useTranslation } from "react-i18next";

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Build a list of N delivery date options starting from today+2 */
function buildDeliveryDates(count = 4): { value: string; label: string }[] {
  const DAYS = ["вс", "пн", "вт", "ср", "чт", "пт", "сб"];
  const MONTHS = [
    "янв", "фев", "мар", "апр", "май", "июн",
    "июл", "авг", "сен", "окт", "ноя", "дек",
  ];
  return Array.from({ length: count }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + 2 + i);
    const day = d.getDate();
    const month = MONTHS[d.getMonth()];
    const dow = DAYS[d.getDay()];
    const value = d.toISOString().slice(0, 10);
    return { value, label: `${day} ${month}, ${dow}` };
  });
}

const TIME_SLOTS = [
  "09:00 — 12:00",
  "12:00 — 15:00",
  "15:00 — 18:00",
  "18:00 — 21:00",
];

function parseAddressText(text: string) {
  let street = text;
  let building = "";
  let apartment = "";

  const houseMatch = text.match(/,\s*д\.\s*([^,]+)/);
  if (houseMatch) {
    building = houseMatch[1].trim();
  }

  const aptMatch = text.match(/,\s*кв\.\s*([^,]+)/);
  if (aptMatch) {
    apartment = aptMatch[1].trim();
  }

  if (houseMatch) {
    street = text.substring(0, houseMatch.index).trim();
  } else if (aptMatch) {
    street = text.substring(0, aptMatch.index).trim();
  }

  return { street, building, apartment };
}

// ─── Types ────────────────────────────────────────────────────────────────────

type PaymentMethod = "card_online" | "cash_on_delivery" | "saved_card";

interface CheckoutForm {
  name: string;
  phone: string;
  email: string;
  city: string;
  street: string;
  building: string;
  apartment: string;
  deliveryDate: string;
  deliveryTime: string;
  comment: string;
  paymentMethod: PaymentMethod;
  savedCardId?: number;
}

// ─── Payment Option ───────────────────────────────────────────────────────────

interface PaymentOptionProps {
  id: PaymentMethod;
  label: string;
  description?: string;
  icon: React.ReactNode;
  selected: boolean;
  onClick: () => void;
}

function PaymentOption({ id, label, description, icon, selected, onClick }: PaymentOptionProps) {
  return (
    <button
      type="button"
      id={`payment-${id}`}
      onClick={onClick}
      className={`w-full flex items-center gap-4 px-4 py-4 rounded-xl border-2 transition-all text-left ${
        selected
          ? "border-[#750DC5] bg-[#750DC5]/5 dark:bg-[#750DC5]/10"
          : "border-gray-200 dark:border-zinc-700 hover:border-gray-300 dark:hover:border-zinc-600"
      }`}
    >
      {/* Radio circle */}
      <div
        className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-all ${
          selected ? "border-[#750DC5]" : "border-gray-300 dark:border-zinc-600"
        }`}
      >
        {selected && <div className="w-2.5 h-2.5 rounded-full bg-[#750DC5]" />}
      </div>

      {/* Icon */}
      <div
        className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
          selected
            ? "bg-[#750DC5]/10 text-[#750DC5]"
            : "bg-gray-100 dark:bg-zinc-800 text-gray-500 dark:text-gray-400"
        }`}
      >
        {icon}
      </div>

      {/* Text */}
      <div className="min-w-0">
        <div
          className={`text-sm font-medium transition-colors ${
            selected ? "text-[#750DC5]" : "text-[#0C0C0C] dark:text-white"
          }`}
        >
          {label}
        </div>
        {description && (
          <div className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">{description}</div>
        )}
      </div>
    </button>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function Checkout() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const type = searchParams.get("type");
  const urlProductId = searchParams.get("productId") ? Number(searchParams.get("productId")) : null;
  const isOneClick = type === "one-click" && !!urlProductId;

  const { data: oneClickProduct } = useQuery({
    queryKey: ["product", urlProductId],
    queryFn: () => getProductById(urlProductId!),
    enabled: isOneClick,
  });

  const { user, isAuthenticated } = useAuth();
  const { items: cartItems, totalPrice: cartTotalPrice, clearCart } = useCart();
  const { points, selectedPoint, selectPoint } = usePickupPoints();
  const { t } = useTranslation();
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [deliveryMethod, setDeliveryMethod] = useState<"courier" | "pickup">("courier");
  const [showDeliveryModal, setShowDeliveryModal] = useState(false);
  const [showAddressModal, setShowAddressModal] = useState(false);
  const [showCardModal, setShowCardModal] = useState(false);
  const [selectedCard, setSelectedCard] = useState<SavedCard | null>(null);
  const [showAddCardForm, setShowAddCardForm] = useState(false);

  // ── Локальная форма добавления карты в чекауте ─────────────────────────────
  // Дублирует мини-логику из Settings.tsx, чтобы пользователю не приходилось
  // уходить со страницы оформления заказа.
  const queryClient = useQueryClient();
  const [cardForm, setCardForm] = useState({
    cardNumber: "",
    cardHolder: "",
    expiry: "",
    cvc: "",
    isDefault: true,
  });
  const [cardError, setCardError] = useState<string | null>(null);

  const detectCardBrand = (digits: string): string => {
    if (digits.startsWith("4")) return "Visa";
    if (digits.startsWith("5")) return "Mastercard";
    if (digits.startsWith("2")) return "MIR";
    return "Card";
  };

  const addCardMutation = useMutation({
    mutationFn: addCardApi,
    onSuccess: async (newCard: any) => {
      await queryClient.invalidateQueries({ queryKey: ["profile"] });
      // Сразу выбираем добавленную карту как способ оплаты
      if (newCard?.id) {
        setSelectedCard({
          id: newCard.id,
          brand: newCard.brand,
          last4Digits: newCard.last4Digits,
          cardHolder: newCard.cardHolder,
          isDefault: !!newCard.isDefault,
        });
        setFormData((prev) => ({ ...prev, savedCardId: newCard.id }));
      }
      setShowAddCardForm(false);
      setCardForm({ cardNumber: "", cardHolder: "", expiry: "", cvc: "", isDefault: true });
      setCardError(null);
    },
    onError: () => {
      setCardError(t("checkout.addCardError", { defaultValue: "Не удалось добавить карту" }));
    },
  });

  const handleAddCardSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setCardError(null);
    const cleanNumber = cardForm.cardNumber.replace(/\s/g, "");
    if (cleanNumber.length < 16) {
      setCardError(t("checkout.invalidCardNumber", { defaultValue: "Введите 16 цифр номера карты" }));
      return;
    }
    // Имя владельца: только латиница + минимум два слова (имя + фамилия), каждое от 2 букв
    const holder = cardForm.cardHolder.trim().replace(/\s+/g, " ");
    const holderParts = holder.split(" ");
    if (
      !/^[A-Za-z\s]+$/.test(holder) ||
      holderParts.length < 2 ||
      holderParts.some((p) => p.length < 2)
    ) {
      setCardError(
        t("checkout.invalidCardHolder", {
          defaultValue: "Введите имя и фамилию латиницей (например: IVAN IVANOV)",
        }),
      );
      return;
    }
    if (!/^\d{2}\/\d{2}$/.test(cardForm.expiry)) {
      setCardError(t("checkout.invalidExpiry", { defaultValue: "Срок в формате MM/YY" }));
      return;
    }
    const [mm, yy] = cardForm.expiry.split("/").map(Number);
    if (mm < 1 || mm > 12) {
      setCardError(t("checkout.invalidMonth", { defaultValue: "Некорректный месяц" }));
      return;
    }
    // Проверка, что карта не просрочена. yy в формате YY → 2000+yy.
    const now = new Date();
    const currentYear = now.getFullYear() % 100; // последние 2 цифры
    const currentMonth = now.getMonth() + 1;
    if (yy < currentYear || (yy === currentYear && mm < currentMonth)) {
      setCardError(
        t("checkout.cardExpired", { defaultValue: "Срок действия карты истёк" }),
      );
      return;
    }
    if (!/^\d{3}$/.test(cardForm.cvc)) {
      setCardError(t("checkout.invalidCvc", { defaultValue: "CVC — 3 цифры" }));
      return;
    }

    addCardMutation.mutate({
      brand: detectCardBrand(cleanNumber),
      last4Digits: cleanNumber.slice(-4),
      cardHolder: cardForm.cardHolder.toUpperCase(),
      isDefault: cardForm.isDefault,
    });
  };

  const deliveryDates = useMemo(() => buildDeliveryDates(4), []);

  const displayName =
    user?.publicName ||
    [user?.firstName, user?.lastName].filter(Boolean).join(" ") ||
    user?.name ||
    "";

  const [formData, setFormData] = useState<CheckoutForm>(() => ({
    name: "",
    phone: "",
    email: "",
    city: "",
    street: "",
    building: "",
    apartment: "",
    deliveryDate: buildDeliveryDates(1)[0].value,
    deliveryTime: TIME_SLOTS[0],
    comment: "",
    paymentMethod: "card_online",
  }));

  useEffect(() => {
    if (user) {
      setFormData((prev) => ({
        ...prev,
        name: displayName || prev.name,
        phone: user.phone || prev.phone,
        email: user.email || prev.email,
      }));

      const defaultAddr = user.savedAddresses?.find((a) => a.isDefault);
      if (defaultAddr) {
        const parsed = parseAddressText(defaultAddr.addressText || "");
        setFormData((prev) => ({
          ...prev,
          city: prev.city || defaultAddr.city,
          street: prev.street || parsed.street,
          building: prev.building || parsed.building,
          apartment: prev.apartment || parsed.apartment,
        }));
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const handleInputChange = (field: keyof CheckoutForm, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleCourierMapSelect = (address: { city: string; street: string; house: string }) => {
    setFormData((prev) => ({
      ...prev,
      city: address.city || prev.city,
      street: address.street || prev.street,
      building: address.house || prev.building,
    }));
  };

  const handleSelectSavedAddress = (addr: { city: string; addressText: string }) => {
    if (deliveryMethod === "pickup") {
      const matchedPoint = points.find(p => p.addressText === addr.addressText);
      if (matchedPoint) {
        selectPoint(matchedPoint.id);
      }
    } else {
      const parsed = parseAddressText(addr.addressText || "");
      setFormData((prev) => ({
        ...prev,
        city: addr.city,
        street: parsed.street,
        building: parsed.building,
        apartment: parsed.apartment,
      }));
    }
    setShowAddressModal(false);
  };

  useEffect(() => {
    if (user?.savedCards && user.savedCards.length > 0 && !selectedCard) {
      const def = user.savedCards.find((c) => c.isDefault) ?? user.savedCards[0];
      setSelectedCard(def);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.savedCards?.length]);

  const allCards: SavedCard[] = user?.savedCards ?? [];

  const checkoutItems = useMemo(() => {
    if (isOneClick && oneClickProduct) {
      return [{
        productId: oneClickProduct.id,
        name: oneClickProduct.name,
        price: oneClickProduct.price,
        oldPrice: oneClickProduct.oldPrice,
        imageUrl: oneClickProduct.imageUrl,
        quantity: 1,
        stockQuantity: oneClickProduct.stockQuantity
      }];
    }
    return cartItems;
  }, [isOneClick, oneClickProduct, cartItems]);

  const checkoutTotalPrice = useMemo(() => {
    return checkoutItems.reduce((acc, item) => acc + item.price * item.quantity, 0);
  }, [checkoutItems]);

  // Маппинг UI-значений способа оплаты в значения бэкенда
  const mapPaymentMethod = (m: PaymentMethod): string => {
    switch (m) {
      case "card_online":
        return "card";
      case "saved_card":
        return "card";
      case "cash_on_delivery":
        return "cash";
      default:
        return "card";
    }
  };

  const buildDeliveryAddress = (): string => {
    if (deliveryMethod === "pickup") {
      return selectedPoint?.addressText ?? "";
    }
    const parts = [
      formData.city,
      formData.street,
      formData.building ? `д. ${formData.building}` : "",
      formData.apartment ? `кв. ${formData.apartment}` : "",
    ].filter(Boolean);
    return parts.join(", ");
  };

  const handleSubmit = async () => {
    if (isSubmitting) return;

    const deliveryAddress = buildDeliveryAddress();
    if (!deliveryAddress) {
      toast({
        title: t("checkout.fillRequired"),
        variant: "destructive",
      });
      return;
    }

    const deliveryDateIso = formData.deliveryDate
      ? new Date(formData.deliveryDate).toISOString()
      : undefined;

    const paymentMethod = mapPaymentMethod(formData.paymentMethod);

    setIsSubmitting(true);
    try {
      if (isOneClick) {
        // Покупка в один клик — в обход корзины через POST /orders/buy-now
        if (!urlProductId) {
          throw new Error("Не указан товар для покупки в один клик");
        }
        await buyNowOrder({
          productId: urlProductId,
          quantity: 1,
          deliveryType: deliveryMethod as "courier" | "pickup",
          deliveryAddress,
          paymentMethod,
          deliveryDateFrom: deliveryDateIso,
          deliveryDateTo: deliveryDateIso,
          deliveryTimeSlot: formData.deliveryTime || undefined,
        });
      } else {
        // Обычное оформление из корзины через POST /orders/checkout
        await checkoutOrder({
          deliveryAddress,
          deliveryType: deliveryMethod as "courier" | "pickup",
          paymentMethod,
          comment: formData.comment || undefined,
          deliveryDateFrom: deliveryDateIso,
          deliveryDateTo: deliveryDateIso,
          deliveryTimeSlot: formData.deliveryTime || undefined,
        });
        clearCart();
      }
      navigate("/order-confirmation", {
        state: {
          deliveryType: deliveryMethod, // "courier" | "pickup"
          deliveryDate: formData.deliveryDate,
          deliveryTime: formData.deliveryTime,
          address: deliveryAddress,
          pickupPointName:
            deliveryMethod === "pickup" ? selectedPoint?.name ?? null : null,
          pickupPointHours:
            deliveryMethod === "pickup" ? selectedPoint?.hours ?? null : null,
          paymentMethod: formData.paymentMethod,
          totalPrice: checkoutTotalPrice,
          items: checkoutItems,
        },
      });
    } catch (err) {
      let message = "Не удалось оформить заказ";
      if (axios.isAxiosError(err)) {
        const data = err.response?.data as { message?: string | string[] } | undefined;
        if (Array.isArray(data?.message)) message = data!.message.join(", ");
        else if (typeof data?.message === "string") message = data.message;
        else if (err.message) message = err.message;
      }
      toast({
        title: "Ошибка оформления",
        description: message,
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const oldPrice = checkoutItems.reduce(
    (acc, item) => acc + (item.oldPrice ?? item.price) * item.quantity,
    0
  );
  const discount = oldPrice - checkoutTotalPrice;

  const formatPrice = (n: number) =>
    n.toLocaleString("ru-RU", { style: "currency", currency: "RUB", maximumFractionDigits: 0 });

  // ─── Render ─────────────────────────────────────────────────────────────────
  return (
    <Layout>
      <div className="max-w-[1280px] mx-auto px-4 md:px-10 lg:px-20 py-6 md:py-10">
        {/* Breadcrumbs */}
        <div className="flex flex-wrap items-center gap-2 md:gap-4 mb-6 md:mb-8 text-sm md:text-base">
          <Link to="/" className="text-[#ABABAB] dark:hover:text-white transition-colors">
            {t("checkout.breadcrumbHome")}
          </Link>
          <span className="text-[#ABABAB] dark:text-gray-500">/</span>
          <Link
            to="/cart"
            className="text-[#ABABAB] dark:hover:text-white transition-colors"
          >
            {t("checkout.breadcrumbCart")}
          </Link>
          <span className="text-[#ABABAB] dark:text-gray-500">/</span>
          <span className="text-[#838383] dark:text-gray-300">{t("checkout.breadcrumbCheckout")}</span>
        </div>

        {/* Title */}
        <div className="flex items-center gap-3 md:gap-5 mb-8 md:mb-10">
          <button onClick={() => navigate(-1)} className="flex items-center">
            <ChevronLeft
              size={24}
              className="stroke-[#0C0C0C] dark:stroke-white stroke-2 transition-colors"
            />
          </button>
          <h1 className="text-2xl md:text-[32px] font-normal text-[#0C0C0C] dark:text-white transition-colors">
            {t("checkout.title")}
          </h1>
        </div>

        <div className="flex flex-col lg:flex-row gap-8 lg:gap-10">
          {/* ── Left column ─────────────────────────────────────────────────── */}
          <div className="flex-1 min-w-0">
            {/* Delivery method selector */}
            <div className="mb-8">
              <button
                id="delivery-method-btn"
                onClick={() => setShowDeliveryModal(true)}
                className="w-full p-4 border border-[#454545] dark:border-zinc-600 rounded-xl flex items-center justify-between hover:bg-gray-50 dark:hover:bg-zinc-800 transition-colors"
              >
                <span className="text-lg text-[#454545] dark:text-white flex items-center gap-2">
                  <Truck size={20} />
                  {deliveryMethod === "courier" ? t("checkout.courier") : t("checkout.pickup")}
                </span>
                <ChevronDown size={20} className="text-gray-400" />
              </button>
            </div>

            {/* Contact details */}
            <div className="mb-8">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-medium text-[#0C0C0C] dark:text-white">
                  {t("checkout.contactDetails")}
                </h2>
                {!isAuthenticated && (
                  <Link
                    to="/login"
                    className="text-sm text-[#750DC5] hover:underline"
                  >
                    {t("checkout.loginForAutofill")}
                  </Link>
                )}
              </div>
              <div className="space-y-4">
                {/* Name */}
                <div className="relative">
                  <label className="block text-sm text-[#454545] dark:text-gray-400 mb-2">
                    {t("checkout.name")}
                  </label>
                  <input
                    id="checkout-name"
                    type="text"
                    value={formData.name}
                    onChange={(e) => handleInputChange("name", e.target.value)}
                    placeholder={t("checkout.namePlaceholder")}
                    className="w-full p-3 border border-[#454545] dark:border-zinc-600 dark:bg-zinc-800 dark:text-white rounded-xl pr-10 focus:outline-none focus:ring-2 focus:ring-[#750DC5]/50 transition-all"
                  />
                  {formData.name && (
                    <Check
                      className="absolute right-3 top-[42px] text-green-500"
                      size={18}
                    />
                  )}
                </div>

                {/* Phone */}
                <div className="relative">
                  <label className="block text-sm text-[#454545] dark:text-gray-400 mb-2">
                    {t("checkout.phone")}
                  </label>
                  <input
                    id="checkout-phone"
                    type="tel"
                    value={formData.phone}
                    onChange={(e) => handleInputChange("phone", e.target.value)}
                    placeholder="+7 (___) ___-__-__"
                    className="w-full p-3 border border-[#454545] dark:border-zinc-600 dark:bg-zinc-800 dark:text-white rounded-xl pr-10 focus:outline-none focus:ring-2 focus:ring-[#750DC5]/50 transition-all"
                  />
                  {formData.phone && (
                    <Check
                      className="absolute right-3 top-[42px] text-green-500"
                      size={18}
                    />
                  )}
                </div>

                {/* Email */}
                <div className="relative">
                  <label className="block text-sm text-[#454545] dark:text-gray-400 mb-2">
                    {t("checkout.email")}
                  </label>
                  <input
                    id="checkout-email"
                    type="email"
                    value={formData.email}
                    onChange={(e) => handleInputChange("email", e.target.value)}
                    placeholder="example@mail.ru"
                    className="w-full p-3 border border-[#454545] dark:border-zinc-600 dark:bg-zinc-800 dark:text-white rounded-xl pr-10 focus:outline-none focus:ring-2 focus:ring-[#750DC5]/50 transition-all"
                  />
                  {formData.email && (
                    <Check
                      className="absolute right-3 top-[42px] text-green-500"
                      size={18}
                    />
                  )}
                </div>
              </div>
            </div>

            {/* Delivery address */}
            {deliveryMethod === "courier" && (
              <div className="mb-8">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-lg font-medium text-[#0C0C0C] dark:text-white">
                    {t("checkout.deliveryAddress")}
                  </h2>
                  {isAuthenticated && (user?.savedAddresses?.length ?? 0) > 0 && (
                    <button
                      id="select-saved-address-btn"
                      type="button"
                      onClick={() => setShowAddressModal(true)}
                      className="text-sm text-[#750DC5] hover:underline flex items-center gap-1"
                    >
                      <MapPin size={14} />
                      {t("checkout.fromSaved")}
                    </button>
                  )}
                </div>
                <div className="space-y-4">
                  {/* City */}
                  <div className="relative">
                    <label className="block text-sm text-[#454545] dark:text-gray-400 mb-2">
                      {t("checkout.city")}
                    </label>
                    <input
                      id="checkout-city"
                      type="text"
                      value={formData.city}
                      onChange={(e) => handleInputChange("city", e.target.value)}
                      placeholder={t("checkout.city")}
                      className="w-full p-3 border border-[#454545] dark:border-zinc-600 dark:bg-zinc-800 dark:text-white rounded-xl pr-10 focus:outline-none focus:ring-2 focus:ring-[#750DC5]/50 transition-all"
                    />
                    {formData.city && (
                      <Check
                        className="absolute right-3 top-[42px] text-green-500"
                        size={18}
                      />
                    )}
                  </div>

                  {/* Street */}
                  <div className="relative">
                    <label className="block text-sm text-[#454545] dark:text-gray-400 mb-2">
                      {t("checkout.street")}
                    </label>
                    <input
                      id="checkout-street"
                      type="text"
                      value={formData.street}
                      onChange={(e) => handleInputChange("street", e.target.value)}
                      placeholder={t("checkout.street")}
                      className="w-full p-3 border border-[#454545] dark:border-zinc-600 dark:bg-zinc-800 dark:text-white rounded-xl pr-10 focus:outline-none focus:ring-2 focus:ring-[#750DC5]/50 transition-all"
                    />
                    {formData.street && (
                      <Check
                        className="absolute right-3 top-[42px] text-green-500"
                        size={18}
                      />
                    )}
                  </div>

                  {/* Building + Apartment */}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="relative">
                      <label className="block text-sm text-[#454545] dark:text-gray-400 mb-2">
                        {t("checkout.building")}
                      </label>
                      <input
                        id="checkout-building"
                        type="text"
                        value={formData.building}
                        onChange={(e) => handleInputChange("building", e.target.value)}
                        placeholder="1"
                        className="w-full p-3 border border-[#454545] dark:border-zinc-600 dark:bg-zinc-800 dark:text-white rounded-xl pr-10 focus:outline-none focus:ring-2 focus:ring-[#750DC5]/50 transition-all"
                      />
                      {formData.building && (
                        <Check
                          className="absolute right-3 top-[42px] text-green-500"
                          size={18}
                        />
                      )}
                    </div>
                    <div className="relative">
                      <label className="block text-sm text-[#454545] dark:text-gray-400 mb-2">
                        {t("checkout.apartment")}
                      </label>
                      <input
                        id="checkout-apartment"
                        type="text"
                        value={formData.apartment}
                        onChange={(e) => handleInputChange("apartment", e.target.value)}
                        placeholder="42"
                        className="w-full p-3 border border-[#454545] dark:border-zinc-600 dark:bg-zinc-800 dark:text-white rounded-xl pr-10 focus:outline-none focus:ring-2 focus:ring-[#750DC5]/50 transition-all"
                      />
                      {formData.apartment && (
                        <Check
                          className="absolute right-3 top-[42px] text-green-500"
                          size={18}
                        />
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Pickup point info */}
            {deliveryMethod === "pickup" && (
              <div className="mb-8">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-lg font-medium text-[#0C0C0C] dark:text-white">
                    {t("checkout.pickupPoint")}
                  </h2>
                  {isAuthenticated && (user?.savedAddresses?.length ?? 0) > 0 && (
                    <button
                      id="select-saved-pickup-btn"
                      type="button"
                      onClick={() => setShowAddressModal(true)}
                      className="text-sm text-[#750DC5] hover:underline flex items-center gap-1"
                    >
                      <MapPin size={14} />
                      {t("checkout.fromSaved")}
                    </button>
                  )}
                </div>
                {selectedPoint ? (
                  <div className="flex items-start gap-3 p-4 bg-[#750DC5]/5 dark:bg-[#750DC5]/10 rounded-xl border border-[#750DC5]/20">
                    <MapPin size={18} className="text-[#750DC5] mt-0.5 shrink-0" />
                    <div>
                      <div className="text-sm font-medium dark:text-white">{selectedPoint.name}</div>
                      <div className="text-xs text-gray-500 mt-0.5">{selectedPoint.addressText}</div>
                      <div className="text-xs text-gray-400 mt-0.5">⏰ {selectedPoint.hours}</div>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-gray-400 dark:text-gray-500 py-2">
                    {t("checkout.selectPickup")}
                  </p>
                )}
              </div>
            )}

            {/* Delivery details — courier only */}
            {deliveryMethod === "courier" && (
              <div className="mb-8">
                <h2 className="text-lg font-medium mb-4 text-[#0C0C0C] dark:text-white">
                  {t("checkout.deliveryDetails")}
                </h2>
                <div className="space-y-5">
                  {/* Date picker */}
                  <div>
                    <label className="block text-sm text-[#454545] dark:text-gray-400 mb-3">
                      {t("checkout.deliveryDate")}
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {deliveryDates.map((d) => (
                        <button
                          key={d.value}
                          type="button"
                          onClick={() => handleInputChange("deliveryDate", d.value)}
                          className={`px-3 py-2.5 border rounded-xl transition-all text-sm font-medium ${
                            formData.deliveryDate === d.value
                              ? "border-[#750DC5] bg-[#750DC5]/5 text-[#750DC5] dark:bg-[#750DC5]/10"
                              : "border-gray-200 dark:border-zinc-700 text-[#454545] dark:text-white hover:border-[#750DC5]/50"
                          }`}
                        >
                          {d.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Time slot picker */}
                  <div>
                    <label className="block text-sm text-[#454545] dark:text-gray-400 mb-3">
                      {t("checkout.deliveryTime")}
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {TIME_SLOTS.map((slot) => (
                        <button
                          key={slot}
                          type="button"
                          onClick={() => handleInputChange("deliveryTime", slot)}
                          className={`px-3 py-2.5 border rounded-xl transition-all text-sm font-medium ${
                            formData.deliveryTime === slot
                              ? "border-[#750DC5] bg-[#750DC5]/5 text-[#750DC5] dark:bg-[#750DC5]/10"
                              : "border-gray-200 dark:border-zinc-700 text-[#454545] dark:text-white hover:border-[#750DC5]/50"
                          }`}
                        >
                          {slot}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Comment */}
                  <div>
                    <label className="block text-sm text-[#454545] dark:text-gray-400 mb-2">
                      {t("checkout.comment")}
                    </label>
                    <textarea
                      id="checkout-comment"
                      value={formData.comment}
                      onChange={(e) => handleInputChange("comment", e.target.value)}
                      placeholder={t("checkout.commentPlaceholder")}
                      rows={3}
                      className="w-full p-3 border border-[#454545] dark:border-zinc-600 dark:bg-zinc-800 dark:text-white rounded-xl resize-none focus:outline-none focus:ring-2 focus:ring-[#750DC5]/50 transition-all"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Payment */}
            <div className="mb-8">
              <h2 className="text-lg font-medium mb-4 text-[#0C0C0C] dark:text-white">{t("checkout.payment")}</h2>
              <div className="space-y-3">
                {/* SBP */}
                <PaymentOption
                  id="card_online"
                  label={t("checkout.payOnline")}
                  description={t("checkout.payOnlineDesc")}
                  icon={<QrCode size={18} />}
                  selected={formData.paymentMethod === "card_online"}
                  onClick={() => handleInputChange("paymentMethod", "card_online")}
                />

                {/* Saved card — показываем ВСЕГДА, чтобы юзер видел что оплата картой
                    в принципе возможна. Если у него пока нет карт, в раскрытом виде
                    предложим её добавить (см. ниже). */}
                {isAuthenticated && (
                  <div>
                    <PaymentOption
                      id="saved_card"
                      label={
                        selectedCard
                          ? `${selectedCard.brand} •••• ${selectedCard.last4Digits}`
                          : t("checkout.savedCard")
                      }
                      description={
                        selectedCard
                          ? selectedCard.cardHolder || t("checkout.savedCard")
                          : allCards.length > 0
                            ? t("checkout.selectSavedCard")
                            : t("checkout.noSavedCardsHint", {
                                defaultValue: "У вас пока нет привязанных карт",
                              })
                      }
                      icon={<CreditCard size={18} />}
                      selected={formData.paymentMethod === "saved_card"}
                      onClick={() => {
                        handleInputChange("paymentMethod", "saved_card");
                        if (selectedCard) {
                          setFormData((prev) => ({ ...prev, savedCardId: selectedCard.id }));
                        }
                      }}
                    />
                    {formData.paymentMethod === "saved_card" && (
                      allCards.length > 0 ? (
                        <button
                          id="select-card-btn"
                          type="button"
                          onClick={() => setShowCardModal(true)}
                          className="mt-2 ml-1 flex items-center gap-1.5 text-sm text-[#750DC5] hover:underline"
                        >
                          <CreditCard size={14} />
                          {selectedCard ? t("checkout.changeCard") : t("checkout.chooseCard")}
                          <ChevronDown size={14} />
                        </button>
                      ) : (
                        // Карт нет — кнопка открывает модалку добавления карты
                        // прямо здесь, без перехода в /settings.
                        <button
                          type="button"
                          id="add-card-btn"
                          onClick={() => setShowAddCardForm(true)}
                          className="mt-2 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#750DC5] text-white text-sm font-medium hover:bg-[#5e0aa0] transition-colors"
                        >
                          <Plus size={16} />
                          {t("checkout.addCard", { defaultValue: "Добавить карту" })}
                        </button>
                      )
                    )}
                  </div>
                )}

                {/* Cash on delivery */}
                <PaymentOption
                  id="cash_on_delivery"
                  label={t("checkout.payOnDelivery")}
                  description={t("checkout.payOnDeliveryDesc")}
                  icon={<Wallet size={18} />}
                  selected={formData.paymentMethod === "cash_on_delivery"}
                  onClick={() => handleInputChange("paymentMethod", "cash_on_delivery")}
                />
              </div>
            </div>
          </div>

          {/* ── Right column ─────────────────────────────────────────────────── */}
          <div className="w-full lg:w-[420px] flex-shrink-0">
            {/* Map */}
            <div className="mb-6">
              <h3 className="text-sm text-[#454545] dark:text-gray-400 mb-2 transition-colors">
                {deliveryMethod === "courier"
                  ? t("checkout.mapHintCourier")
                  : t("checkout.mapHintPickup")}
              </h3>
              <PickupMap
                points={points}
                selectedPointId={selectedPoint?.id ?? null}
                mode={deliveryMethod === "courier" ? "courier" : "pvz"}
                onCourierSelect={handleCourierMapSelect}
                onSelect={(point) => selectPoint(point.id)}
                height="340px"
              />
              {deliveryMethod === "courier" && (
                <p className="text-xs text-gray-400 dark:text-gray-500 mt-2 text-center">
                  {t("checkout.mapClickHint")}
                </p>
              )}
            </div>

            {/* Order summary */}
            <div className="bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-700 rounded-2xl p-6 transition-colors">
              <h3 className="text-base font-medium text-[#0C0C0C] dark:text-white mb-4">
                {t("checkout.yourOrder")}
              </h3>

              {/* Items preview */}
              {checkoutItems.length > 0 && (
                <div className="space-y-2 mb-4 max-h-40 overflow-y-auto">
                  {checkoutItems.map((item) => (
                    <div
                      key={item.productId}
                      className="flex items-center gap-3 text-sm"
                    >
                      {item.imageUrl && (
                        <img
                          src={item.imageUrl}
                          alt={item.name}
                          className="w-10 h-10 object-contain rounded-lg bg-gray-50 dark:bg-zinc-800 shrink-0"
                        />
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="truncate text-[#0C0C0C] dark:text-white">{item.name}</div>
                        <div className="text-gray-400 text-xs">× {item.quantity}</div>
                      </div>
                      <div className="text-[#0C0C0C] dark:text-white font-medium shrink-0">
                        {formatPrice(item.price * item.quantity)}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="border-t border-gray-100 dark:border-zinc-800 pt-4 space-y-2">
                {discount > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-400 dark:text-gray-500">{t("checkout.discount")}</span>
                    <span className="text-green-500 font-medium">-{formatPrice(discount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm">
                  <span className="text-gray-400 dark:text-gray-500">{t("checkout.delivery")}</span>
                  <span className="text-green-500 font-medium">{t("checkout.deliveryFree")}</span>
                </div>
                <div className="flex justify-between text-lg font-bold mt-2 pt-2 border-t border-gray-100 dark:border-zinc-800">
                  <span className="text-[#0C0C0C] dark:text-white">{t("checkout.total")}</span>
                  <span className="text-[#0C0C0C] dark:text-white">
                    {checkoutItems.length > 0 ? formatPrice(checkoutTotalPrice) : "—"}
                  </span>
                </div>
              </div>

              <button
                id="checkout-submit-btn"
                onClick={handleSubmit}
                disabled={
                  isSubmitting ||
                  !formData.name ||
                  !formData.phone ||
                  (deliveryMethod === "courier" && (!formData.city || !formData.street)) ||
                  (deliveryMethod === "pickup" && !selectedPoint) ||
                  // Блокируем ТОЛЬКО когда выбрана оплата сохранённой картой и у юзера
                  // вообще нет карт. Для СБП и оплаты при получении — кнопка активна.
                  (formData.paymentMethod === "saved_card" && allCards.length === 0)
                }
                className="w-full mt-6 bg-[#091D9E] text-white py-4 rounded-xl text-lg font-medium hover:bg-[#0a1a8a] active:scale-[0.98] transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSubmitting ? (
                  <span className="inline-flex items-center gap-2">
                    <Loader2 size={18} className="animate-spin" />
                    {t("checkout.placeOrder")}
                  </span>
                ) : formData.paymentMethod === "cash_on_delivery" ? (
                  t("checkout.placeOrder")
                ) : (
                  t("checkout.goToPayment")
                )}
              </button>

              {(!formData.name || !formData.phone) && (
                <p className="text-xs text-red-400 text-center mt-2">
                  {t("checkout.fillRequired")}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ── Delivery Method Modal ─────────────────────────────────────────────── */}
      {showDeliveryModal && (
        <div
          className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4"
          onClick={() => setShowDeliveryModal(false)}
        >
          <div
            className="bg-white dark:bg-zinc-900 rounded-2xl p-6 md:p-8 max-w-lg w-full shadow-xl transition-colors"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-medium dark:text-white">{t("checkout.deliveryMethod")}</h3>
              <button
                onClick={() => setShowDeliveryModal(false)}
                className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-white transition-colors"
              >
                <X size={20} />
              </button>
            </div>
            <div className="space-y-3">
              {(["courier", "pickup"] as const).map((method) => (
                <button
                  key={method}
                  id={`delivery-method-${method}`}
                  onClick={() => {
                    setDeliveryMethod(method);
                    setShowDeliveryModal(false);
                  }}
                  className={`w-full flex items-center gap-4 p-4 border-2 rounded-xl hover:border-[#750DC5] transition-all ${
                    deliveryMethod === method
                      ? "border-[#750DC5] bg-[#750DC5]/5 dark:bg-[#750DC5]/10"
                      : "border-gray-200 dark:border-zinc-700"
                  }`}
                >
                  <div
                    className={`w-6 h-6 rounded-full border-2 flex items-center justify-center ${
                      deliveryMethod === method
                        ? "border-[#750DC5]"
                        : "border-gray-300 dark:border-zinc-600"
                    }`}
                  >
                    {deliveryMethod === method && (
                      <div className="w-3 h-3 rounded-full bg-[#750DC5]" />
                    )}
                  </div>
                  <span
                    className={`text-lg ${
                      deliveryMethod === method
                        ? "text-[#750DC5] font-medium"
                        : "dark:text-white"
                    }`}
                  >
                    {method === "courier" ? t("checkout.courier") : t("checkout.pickup")}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── Saved Addresses Modal ─────────────────────────────────────────────── */}
      {showAddressModal && (
        <div
          className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4"
          onClick={() => setShowAddressModal(false)}
        >
          <div
            className="bg-white dark:bg-zinc-900 rounded-2xl w-full max-w-md shadow-xl overflow-hidden transition-colors"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between p-5 border-b border-gray-100 dark:border-zinc-800">
              <h3 className="font-medium text-[#0C0C0C] dark:text-white">
                {t("checkout.savedAddresses")}
              </h3>
              <button
                onClick={() => setShowAddressModal(false)}
                className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-white transition-colors rounded-lg"
              >
                <X size={20} />
              </button>
            </div>

            {/* Address list */}
            <div className="p-5 space-y-3 max-h-[60vh] overflow-y-auto">
              {(() => {
                const filteredAddresses = user?.savedAddresses?.filter(addr => {
                  const isPickup = 'type' in addr 
                    ? (addr as any).type === 'PICKUP_POINT' || (addr as any).type === 'PVZ' 
                    : !addr.addressText.includes('кв.');
                  return deliveryMethod === 'courier' ? !isPickup : isPickup;
                }) || [];

                if (filteredAddresses.length > 0) {
                  return filteredAddresses.map((addr) => (
                    <button
                      key={addr.id}
                      id={`saved-addr-${addr.id}`}
                      type="button"
                      onClick={() =>
                        handleSelectSavedAddress({
                          city: addr.city,
                          addressText: addr.addressText,
                        })
                      }
                      className="w-full flex items-start gap-3 p-4 rounded-xl border border-gray-200 dark:border-zinc-700 hover:border-[#750DC5] hover:bg-[#750DC5]/5 dark:hover:bg-[#750DC5]/10 transition-all text-left group"
                    >
                      <MapPin
                        size={18}
                        className="text-[#750DC5] mt-0.5 shrink-0 group-hover:scale-110 transition-transform"
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[#0C0C0C] dark:text-white flex items-center gap-2">
                          {addr.city}
                          {addr.isDefault && (
                            <span className="text-[10px] bg-green-500/10 text-green-500 px-2 py-0.5 rounded-full font-bold uppercase tracking-wider shrink-0">
                              {t("checkout.defaultBadge")}
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-gray-400 dark:text-gray-500 break-words mt-0.5">
                          {addr.addressText}
                        </div>
                      </div>
                    </button>
                  ));
                }

                return (
                  <div className="flex flex-col items-center justify-center py-12 text-center">
                    <MapPin size={32} className="text-gray-200 dark:text-zinc-700 mb-3" />
                    <p className="text-sm text-gray-400 dark:text-gray-500 max-w-[280px] mx-auto">
                      {deliveryMethod === "courier"
                        ? "У вас пока нет сохраненных адресов для доставки курьером."
                        : "У вас пока нет сохраненных адресов ПВЗ."}
                    </p>
                    {deliveryMethod === "courier" && (
                      <Link
                        to="/settings"
                        className="mt-3 text-sm text-[#750DC5] hover:underline"
                        onClick={() => setShowAddressModal(false)}
                      >
                        {t("checkout.addInSettings")}
                      </Link>
                    )}
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* ── Card Selection Modal ──────────────────────────────────────────────── */}
      {showCardModal && (
        <div
          className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4"
          onClick={() => setShowCardModal(false)}
        >
          <div
            className="bg-white dark:bg-zinc-900 rounded-2xl w-full max-w-md shadow-xl overflow-hidden transition-colors"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between p-5 border-b border-gray-100 dark:border-zinc-800">
              <h3 className="font-medium text-[#0C0C0C] dark:text-white">{t("checkout.selectCard")}</h3>
              <div className="flex items-center gap-2">
                {/* Кнопка добавить новую карту прямо из окна выбора */}
                <button
                  type="button"
                  onClick={() => {
                    setShowCardModal(false);
                    setShowAddCardForm(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium text-[#750DC5] hover:bg-[#750DC5]/10 transition-colors"
                >
                  <Plus size={16} />
                  {t("checkout.addCard", { defaultValue: "Добавить карту" })}
                </button>
                <button
                  onClick={() => setShowCardModal(false)}
                  className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-white transition-colors rounded-lg"
                >
                  <X size={20} />
                </button>
              </div>
            </div>

            {/* Card list */}
            <div className="p-5 space-y-3 max-h-[60vh] overflow-y-auto">
              {allCards.length > 0 ? (
                allCards.map((card) => {
                  const isChosen = selectedCard?.id === card.id;
                  return (
                    <button
                      key={card.id}
                      id={`card-option-${card.id}`}
                      type="button"
                      onClick={() => {
                        setSelectedCard(card);
                        setFormData((prev) => ({ ...prev, savedCardId: card.id }));
                        setShowCardModal(false);
                      }}
                      className={`w-full flex items-center gap-4 p-4 rounded-xl border-2 transition-all text-left ${
                        isChosen
                          ? "border-[#750DC5] bg-[#750DC5]/5 dark:bg-[#750DC5]/10"
                          : "border-gray-200 dark:border-zinc-700 hover:border-[#750DC5]/50"
                      }`}
                    >
                      {/* Radio dot */}
                      <div
                        className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                          isChosen ? "border-[#750DC5]" : "border-gray-300 dark:border-zinc-600"
                        }`}
                      >
                        {isChosen && <div className="w-2.5 h-2.5 rounded-full bg-[#750DC5]" />}
                      </div>

                      {/* Card icon */}
                      <div
                        className={`w-10 h-7 rounded flex items-center justify-center shrink-0 border ${
                          isChosen
                            ? "bg-[#750DC5]/10 border-[#750DC5]/30 text-[#750DC5]"
                            : "bg-gray-50 dark:bg-zinc-800 border-gray-200 dark:border-zinc-700 text-gray-400"
                        }`}
                      >
                        <CreditCard size={16} />
                      </div>

                      {/* Card info */}
                      <div className="flex-1 min-w-0">
                        <div
                          className={`text-sm font-medium flex items-center gap-2 ${
                            isChosen ? "text-[#750DC5]" : "text-[#0C0C0C] dark:text-white"
                          }`}
                        >
                          <span>{card.brand} •••• {card.last4Digits}</span>
                          {card.isDefault && (
                            <span className="text-[10px] bg-green-500/10 text-green-500 px-2 py-0.5 rounded-full font-bold uppercase tracking-wider shrink-0">
                              {t("checkout.defaultCardBadge")}
                            </span>
                          )}
                        </div>
                        {card.cardHolder && (
                          <div className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">
                            {card.cardHolder}
                          </div>
                        )}
                      </div>

                      {isChosen && <Check size={18} className="text-[#750DC5] shrink-0" />}
                    </button>
                  );
                })
              ) : (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <CreditCard size={32} className="text-gray-200 dark:text-zinc-700 mb-3" />
                  <p className="text-sm text-gray-400 dark:text-gray-500">{t("checkout.noSavedCards")}</p>
                  <button
                    type="button"
                    className="mt-3 text-sm text-[#750DC5] hover:underline"
                    onClick={() => {
                      setShowCardModal(false);
                      setShowAddCardForm(true);
                    }}
                  >
                    {t("checkout.addCard", { defaultValue: "Добавить карту" })}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Add Card Modal (inline) ────────────────────────────────────────────
          Самостоятельная форма привязки карты прямо со страницы оформления —
          чтобы юзеру не нужно было уходить в /settings и терять корзину/адрес. */}
      {showAddCardForm && (
        <div
          className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4"
          onClick={() => !addCardMutation.isPending && setShowAddCardForm(false)}
        >
          <div
            className="bg-white dark:bg-zinc-900 rounded-2xl w-full max-w-md shadow-xl overflow-hidden transition-colors"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between p-5 border-b border-gray-100 dark:border-zinc-800">
              <h3 className="font-medium text-[#0C0C0C] dark:text-white">
                {t("checkout.addCard", { defaultValue: "Добавить карту" })}
              </h3>
              <button
                type="button"
                onClick={() => setShowAddCardForm(false)}
                disabled={addCardMutation.isPending}
                className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-white transition-colors rounded-lg disabled:opacity-50"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleAddCardSubmit} className="p-5 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-500 mb-2">
                  {t("settings.cardNumber", { defaultValue: "Номер карты" })}
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={19}
                  required
                  autoComplete="off"
                  value={cardForm.cardNumber}
                  onChange={(e) => {
                    const val = e.target.value.replace(/\D/g, "").slice(0, 16);
                    const formatted = val.replace(/(\d{4})/g, "$1 ").trim();
                    setCardForm({ ...cardForm, cardNumber: formatted });
                  }}
                  placeholder="0000 0000 0000 0000"
                  className="w-full px-4 py-3 bg-gray-100 dark:bg-zinc-800 border-none rounded-xl focus:ring-2 focus:ring-[#750DC5] text-[#0C0C0C] dark:text-white font-mono"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-500 mb-2">
                  {t("settings.cardHolder", { defaultValue: "Владелец карты" })}
                </label>
                <input
                  type="text"
                  required
                  autoComplete="off"
                  value={cardForm.cardHolder}
                  onChange={(e) => {
                    const val = e.target.value.replace(/[^a-zA-Z\s]/g, "").toUpperCase();
                    setCardForm({ ...cardForm, cardHolder: val });
                  }}
                  placeholder="IVAN IVANOV"
                  className="w-full px-4 py-3 bg-gray-100 dark:bg-zinc-800 border-none rounded-xl focus:ring-2 focus:ring-[#750DC5] text-[#0C0C0C] dark:text-white uppercase"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-500 mb-2">
                    {t("settings.expiry", { defaultValue: "Срок" })}
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    autoComplete="off"
                    placeholder="MM/YY"
                    value={cardForm.expiry}
                    onChange={(e) => {
                      let val = e.target.value.replace(/\D/g, "");
                      if (val.length > 2) val = val.slice(0, 2) + "/" + val.slice(2, 4);
                      setCardForm({ ...cardForm, expiry: val });
                    }}
                    maxLength={5}
                    className="w-full px-4 py-3 bg-gray-100 dark:bg-zinc-800 border-none rounded-xl focus:ring-2 focus:ring-[#750DC5] text-[#0C0C0C] dark:text-white text-center"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-500 mb-2">CVC</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    autoComplete="off"
                    placeholder="000"
                    value={cardForm.cvc}
                    onChange={(e) =>
                      setCardForm({ ...cardForm, cvc: e.target.value.replace(/\D/g, "").slice(0, 3) })
                    }
                    maxLength={3}
                    className="w-full px-4 py-3 bg-gray-100 dark:bg-zinc-800 border-none rounded-xl focus:ring-2 focus:ring-[#750DC5] text-[#0C0C0C] dark:text-white text-center font-mono"
                  />
                </div>
              </div>

              <label className="flex items-center gap-3 cursor-pointer group">
                <div
                  className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-all ${
                    cardForm.isDefault
                      ? "bg-[#750DC5] border-[#750DC5]"
                      : "border-gray-300 dark:border-zinc-700"
                  }`}
                >
                  {cardForm.isDefault && <Check size={14} className="text-white" />}
                </div>
                <input
                  type="checkbox"
                  className="hidden"
                  checked={cardForm.isDefault}
                  onChange={(e) => setCardForm({ ...cardForm, isDefault: e.target.checked })}
                />
                <span className="text-sm text-gray-600 dark:text-gray-300">
                  {t("settings.setAsDefaultCard", { defaultValue: "Сделать основной" })}
                </span>
              </label>

              {cardError && (
                <p className="text-sm text-red-600" role="alert">
                  {cardError}
                </p>
              )}

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddCardForm(false)}
                  disabled={addCardMutation.isPending}
                  className="flex-1 py-3 rounded-xl border border-gray-200 dark:border-zinc-700 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-zinc-800 transition-colors disabled:opacity-50"
                >
                  {t("common.cancel", { defaultValue: "Отмена" })}
                </button>
                <button
                  type="submit"
                  disabled={addCardMutation.isPending}
                  className="flex-1 py-3 rounded-xl bg-[#750DC5] text-white font-medium hover:bg-[#5e0aa0] transition-colors disabled:opacity-50 inline-flex items-center justify-center gap-2"
                >
                  {addCardMutation.isPending && <Loader2 size={16} className="animate-spin" />}
                  {t("checkout.saveCard", { defaultValue: "Сохранить карту" })}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
}
