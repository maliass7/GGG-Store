import { useState, useRef, useEffect } from "react";
import Layout from "@/components/Layout";
import { ChevronRight, MapPin, CreditCard, Plus, Trash2, X, Check, Loader2, Map as MapIcon, PenLine } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useTheme } from "@/hooks/useTheme";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { 
  updateProfileApi, 
  addAddressApi, 
  deleteAddressApi, 
  addCardApi, 
  deleteCardApi,
  setDefaultAddressApi,
  setDefaultCardApi
} from "@/shared/api/users.api";
import { uploadFileApi } from "@/shared/api/files.api";
import { usePickupPoints } from "@/shared/pickup-points/usePickupPoints";
import { useAuthStore } from "@/shared/store/auth.store";
import PickupMap from "@/components/PickupMap";
import { useTranslation } from "react-i18next";

export default function Settings() {
  const { user } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { t } = useTranslation();

  const displayName = user?.publicName || [user?.firstName, user?.lastName].filter(Boolean).join(" ") || user?.name || t("profile.defaultUser");
  const [isEditingName, setIsEditingName] = useState(false);
  const [newName, setNewName] = useState(displayName);

  // Modal states
  const [activeModal, setActiveModal] = useState<"address" | "card" | null>(null);
  const [modalView, setModalView] = useState<"list" | "add">("list");

  // Form states - Address
  const [addressForm, setAddressForm] = useState({ city: "", street: "", house: "", appartment: "", addressText: "", isDefault: false });
  // Delivery type
  const [deliveryType, setDeliveryType] = useState<"courier" | "pvz">("courier");

  // Pickup points
  const { points, selectedPoint, selectPoint, clearSelection } = usePickupPoints();
  
  // Form states - Card
  const [cardForm, setCardForm] = useState({ cardNumber: "", cardHolder: "", expiry: "", cvc: "", isDefault: false });

  // Update local state when user data changes
  useEffect(() => {
    setNewName(displayName);
  }, [displayName]);

  // Reset forms when switching to 'add' view
  useEffect(() => {
    if (modalView === "add") {
      if (activeModal === "address") {
        setAddressForm({ city: "", street: "", house: "", appartment: "", addressText: "", isDefault: false });
        setDeliveryType("courier");
        clearSelection();
      } else {
        setCardForm({ cardNumber: "", cardHolder: "", expiry: "", cvc: "", isDefault: false });
      }
    }
  }, [modalView, activeModal]);

  const updateProfileMutation = useMutation({
    mutationFn: updateProfileApi,
    onSuccess: (updatedUser) => {
      useAuthStore.getState().setUser(updatedUser);
      queryClient.invalidateQueries({ queryKey: ["profile"] });
      setIsEditingName(false);
    },
  });

  const uploadFileMutation = useMutation({
    mutationFn: uploadFileApi,
    onSuccess: (data) => {
      updateProfileMutation.mutate({ avatarUrl: data.url });
    },
  });

  // Address Mutations
  const addAddressMutation = useMutation({
    mutationFn: addAddressApi,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["profile"] });
      setModalView("list");
    },
  });

  const deleteAddressMutation = useMutation({
    mutationFn: deleteAddressApi,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["profile"] });
    },
  });

  const setDefaultAddressMutation = useMutation({
    mutationFn: setDefaultAddressApi,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["profile"] });
    },
  });

  // Card Mutations
  const addCardMutation = useMutation({
    mutationFn: addCardApi,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["profile"] });
      setModalView("list");
    },
  });

  const deleteCardMutation = useMutation({
    mutationFn: deleteCardApi,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["profile"] });
    },
  });

  const setDefaultCardMutation = useMutation({
    mutationFn: setDefaultCardApi,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["profile"] });
    },
  });

  const firstLetter = displayName.charAt(0).toUpperCase();

  const handleSaveName = () => {
    if (newName.trim() !== displayName) {
      updateProfileMutation.mutate({ publicName: newName.trim() });
    } else {
      setIsEditingName(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      uploadFileMutation.mutate(file);
    }
  };

  const getCardBrand = (number: string) => {
    if (number.startsWith("4")) return "Visa";
    if (number.startsWith("5")) return "Mastercard";
    if (number.startsWith("2")) return "MIR";
    return "Unknown";
  };

  const handleCreateAddress = (e: React.FormEvent) => {
    e.preventDefault();
    if (deliveryType === "pvz" && selectedPoint) {
      addAddressMutation.mutate({
        city: selectedPoint.city,
        addressText: selectedPoint.addressText,
        isDefault: addressForm.isDefault,
      });
    } else {
      addAddressMutation.mutate({
        city: addressForm.city,
        addressText: `${addressForm.street}, д. ${addressForm.house}${addressForm.appartment ? `, кв. ${addressForm.appartment}` : ''}`,
        isDefault: addressForm.isDefault,
      });
    }
  };

  const [cardError, setCardError] = useState<string | null>(null);

  const handleCreateCard = (e: React.FormEvent) => {
    e.preventDefault();
    setCardError(null);

    if (!/^\d{2}\/\d{2}$/.test(cardForm.expiry)) {
      setCardError(t("settings.invalidExpiry"));
      return;
    }

    const [mm, yy] = cardForm.expiry.split("/").map(Number);
    if (mm < 1 || mm > 12) {
      setCardError(t("settings.invalidMonth"));
      return;
    }

    const now = new Date();
    const currentYear = now.getFullYear() % 100;
    const currentMonth = now.getMonth() + 1;

    if (yy < currentYear || (yy === currentYear && mm < currentMonth)) {
      setCardError(t("settings.cardExpired"));
      return;
    }

    const cleanNumber = cardForm.cardNumber.replace(/\s/g, "");
    if (cleanNumber.length < 16) {
      setCardError(t("settings.invalidCardNumber"));
      return;
    }

    if (!/^[A-Z\s]+$/.test(cardForm.cardHolder)) {
      setCardError(t("settings.invalidCardHolder"));
      return;
    }

    const last4 = cleanNumber.slice(-4);
    const brand = getCardBrand(cleanNumber);
    
    addCardMutation.mutate({
      brand,
      last4Digits: last4,
      cardHolder: cardForm.cardHolder,
      isDefault: cardForm.isDefault
    });
  };

  return (
    <Layout>
      <div className="max-w-2xl mx-auto px-4 md:px-10 lg:px-20 py-6 md:py-10">
        {/* Profile card */}
        <div className="border-2 border-ggg-gray-100 rounded-2xl md:rounded-3xl p-6 md:p-8 mb-6 md:mb-8 bg-ggg-gray-50 dark:bg-zinc-900 dark:border-zinc-800 transition-colors">
          {/* Avatar */}
          <div className="flex flex-col items-center mb-6">
            <div className="relative group cursor-pointer" onClick={() => fileInputRef.current?.click()}>
              {user?.avatarUrl ? (
                <img 
                  src={user.avatarUrl} 
                  alt={displayName} 
                  className={`w-24 h-24 rounded-2xl object-cover mb-3 ${uploadFileMutation.isPending || updateProfileMutation.isPending ? 'opacity-50' : 'opacity-100'}`} 
                />
              ) : (
                <div className={`w-24 h-24 rounded-2xl bg-gradient-to-br from-ggg-purple-light to-ggg-blue-light flex items-center justify-center text-white text-4xl font-medium mb-3 ${uploadFileMutation.isPending || updateProfileMutation.isPending ? 'opacity-50' : 'opacity-100'}`}>
                  {firstLetter}
                </div>
              )}
              <input 
                type="file" 
                ref={fileInputRef} 
                className="hidden" 
                accept="image/*"
                onChange={handleFileChange}
              />
            </div>
            <button 
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadFileMutation.isPending || updateProfileMutation.isPending}
              className="text-sm text-ggg-blue disabled:opacity-50 dark:text-ggg-blue-light transition-colors font-medium"
            >
              {uploadFileMutation.isPending ? t("settings.uploading") : t("settings.changePhoto")}
            </button>
          </div>

          {/* User info */}
          <div className="flex items-center justify-between bg-ggg-gray-50 dark:bg-zinc-900 px-4 py-3 rounded-2xl border border-ggg-gray-100 dark:border-zinc-800 transition-colors h-[74px]">
            <div className="flex-1">
              <div className="text-sm text-ggg-gray-400 dark:text-ggg-gray-200 mb-1 transition-colors">{t("settings.publicName")}</div>
              {isEditingName ? (
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  onBlur={handleSaveName}
                  onKeyDown={(e) => e.key === 'Enter' && handleSaveName()}
                  autoFocus
                  className="w-full text-lg font-medium text-ggg-gray-600 dark:text-white dark:bg-zinc-800 dark:placeholder-gray-400 bg-transparent outline-none border-b border-ggg-blue transition-colors focus:ring-0 p-2 rounded-md"
                />
              ) : (
                <div 
                  className="text-lg font-medium text-ggg-gray-600 dark:text-white cursor-pointer transition-colors"
                  onClick={() => setIsEditingName(true)}
                >
                  {displayName}
                  {updateProfileMutation.isPending && !uploadFileMutation.isPending && (
                    <span className="ml-2 text-sm text-ggg-gray-400 font-normal">{t("settings.saving")}</span>
                  )}
                </div>
              )}
            </div>
            <button onClick={() => {
              if (isEditingName) {
                handleSaveName();
              } else {
                setIsEditingName(true);
              }
            }}>
              <ChevronRight size={20} className="text-ggg-gray-400 dark:text-ggg-gray-200 transition-colors" />
            </button>
          </div>
        </div>

        {/* Settings options */}
        <div className="bg-ggg-gray-50 dark:bg-zinc-900 border-2 border-ggg-gray-100 dark:border-zinc-800 rounded-2xl md:rounded-3xl overflow-hidden transition-colors">
          <button
            onClick={() => { setActiveModal("card"); setModalView("list"); }}
            className="w-full px-5 md:px-6 py-4 md:py-5 flex items-center justify-between hover:bg-ggg-gray-100 dark:hover:bg-zinc-800 transition-colors border-b border-ggg-gray-100 dark:border-zinc-800"
          >
            <span className="text-base text-ggg-gray-600 dark:text-white transition-colors">{t("settings.paymentMethod")}</span>
            <ChevronRight size={24} className="text-ggg-gray-600 dark:text-white transition-colors" />
          </button>

          <button
            onClick={() => { setActiveModal("address"); setModalView("list"); }}
            className="w-full px-5 md:px-6 py-4 md:py-5 flex items-center justify-between hover:bg-ggg-gray-100 dark:hover:bg-zinc-800 transition-colors border-b border-ggg-gray-100 dark:border-zinc-800"
          >
            <span className="text-base text-ggg-gray-600 dark:text-white transition-colors">{t("settings.deliveryAddress")}</span>
            <ChevronRight size={24} className="text-ggg-gray-600 dark:text-white transition-colors" />
          </button>

          <button
            onClick={toggleTheme}
            className="w-full px-6 py-5 flex items-center justify-between hover:bg-ggg-gray-100 dark:hover:bg-zinc-800 transition-colors"
          >
            <span className="text-base text-ggg-gray-600 dark:text-white transition-colors">
              {t("settings.theme")}: {theme === 'light' ? t("settings.themeLight") : t("settings.themeDark")}
            </span>
            <ChevronRight size={24} className="text-ggg-gray-600 dark:text-white transition-colors" />
          </button>
        </div>
      </div>

      {/* Address & Card Modal */}
      {activeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" onClick={() => setActiveModal(null)}>
          <div className="bg-white dark:bg-zinc-950 w-full max-w-md rounded-2xl shadow-xl border dark:border-zinc-800 overflow-hidden flex flex-col h-[600px] max-h-[90vh]" onClick={(e) => e.stopPropagation()}>
            {/* Header */}
            <div className="flex items-center justify-between p-4 border-b dark:border-zinc-800 bg-ggg-gray-50 dark:bg-zinc-900 transition-colors">
              <h3 className="font-medium text-ggg-gray-600 dark:text-white">
                {activeModal === "address" ? t("settings.addressModal") : t("settings.paymentModal")}
              </h3>
              <button 
                onClick={() => setActiveModal(null)}
                className="p-2 text-ggg-gray-400 hover:text-ggg-gray-600 dark:hover:text-white transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto p-6">
              {modalView === "list" ? (
                <div className="space-y-4">
                  {/* Address List */}
                  {activeModal === "address" && (
                    <>
                      {user?.savedAddresses && user.savedAddresses.length > 0 ? (
                        user.savedAddresses.map((addr) => (
                          <div key={addr.id} className="flex items-center justify-between p-4 bg-ggg-gray-50 dark:bg-zinc-900 rounded-xl border border-ggg-gray-100 dark:border-zinc-800 transition-colors">
                            <div className="flex-1 flex items-start gap-3 min-w-0">
                              <MapPin size={20} className="text-ggg-purple mt-1 shrink-0" />
                              <div className="min-w-0">
                                <div className="text-sm font-medium text-ggg-gray-600 dark:text-white flex items-center gap-2">
                                  {addr.city}
                                  {addr.isDefault && (
                                    <span className="text-[10px] bg-green-500/10 text-green-500 px-2 py-0.5 rounded-full font-bold uppercase tracking-wider shrink-0">{t("settings.defaultAddressBadge")}</span>
                                  )}
                                </div>
                                <div className="text-xs text-ggg-gray-400 dark:text-gray-400 break-words">{addr.addressText}</div>
                              </div>
                            </div>
                            <div className="flex items-center gap-1 whitespace-nowrap shrink-0 ml-4">
                              {!addr.isDefault && (
                                <button 
                                  onClick={() => setDefaultAddressMutation.mutate(addr.id)}
                                  disabled={setDefaultAddressMutation.isPending}
                                  className="text-xs font-medium text-ggg-purple hover:underline px-2 py-1 transition-colors disabled:opacity-50"
                                >
                                  {t("settings.setDefaultAddress")}
                                </button>
                              )}
                              <button 
                                onClick={() => deleteAddressMutation.mutate(addr.id)}
                                disabled={deleteAddressMutation.isPending}
                                className="p-2 text-ggg-gray-300 hover:text-red-500 transition-colors disabled:opacity-50"
                              >
                                <Trash2 size={18} />
                              </button>
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="flex flex-col items-center justify-center py-12 text-center">
                          <div className="w-16 h-16 bg-ggg-gray-50 dark:bg-zinc-900 rounded-full flex items-center justify-center mb-4">
                            <MapPin size={32} className="text-ggg-gray-200 dark:text-zinc-800" />
                          </div>
                          <h4 className="text-lg font-medium text-ggg-gray-600 dark:text-white mb-1">{t("settings.noAddresses")}</h4>
                          <p className="text-sm text-ggg-gray-400 dark:text-gray-400 max-w-[200px]">{t("settings.noAddressesHint")}</p>
                        </div>
                      )}
                      <button 
                        onClick={() => setModalView("add")}
                        className="w-full mt-4 flex items-center justify-center gap-2 py-4 bg-ggg-purple/5 dark:bg-ggg-purple/10 text-ggg-purple rounded-xl border-2 border-dashed border-ggg-purple/20 hover:bg-ggg-purple/10 dark:hover:bg-ggg-purple/20 transition-all font-medium"
                      >
                        <Plus size={20} />
                        {t("settings.addAddress")}
                      </button>
                    </>
                  )}

                  {/* Card List */}
                  {activeModal === "card" && (
                    <>
                      {user?.savedCards && user.savedCards.length > 0 ? (
                        user.savedCards.map((card) => (
                          <div key={card.id} className="flex items-center justify-between p-4 bg-ggg-gray-50 dark:bg-zinc-900 rounded-xl border border-ggg-gray-100 dark:border-zinc-800 transition-colors group">
                            <div className="flex-1 flex items-center gap-3 min-w-0">
                              <div className="w-10 h-7 bg-white dark:bg-zinc-800 border dark:border-zinc-700 rounded flex items-center justify-center shrink-0">
                                <CreditCard size={18} className="text-ggg-gray-400" />
                              </div>
                              <div className="min-w-0">
                                <div className="text-sm font-medium text-ggg-gray-600 dark:text-white flex items-center gap-2">
                                  <span className="truncate">{card.brand} •••• {card.last4Digits}</span>
                                  {card.isDefault && (
                                    <span className="text-[10px] bg-green-500/10 text-green-500 px-2 py-0.5 rounded-full font-bold shrink-0">{t("settings.defaultCardBadge")}</span>
                                  )}
                                </div>
                                <div className="text-xs text-ggg-gray-400 dark:text-gray-400 truncate">{card.cardHolder || "No Name"}</div>
                              </div>
                            </div>
                            <div className="flex items-center gap-1 whitespace-nowrap shrink-0 ml-4">
                              {!card.isDefault && (
                                <button 
                                  onClick={() => setDefaultCardMutation.mutate(card.id)}
                                  disabled={setDefaultCardMutation.isPending}
                                  className="text-xs font-medium text-ggg-purple hover:underline px-2 py-1 opacity-0 group-hover:opacity-100 transition-all disabled:opacity-50"
                                >
                                  {t("settings.setDefaultCard")}
                                </button>
                              )}
                              <button 
                                onClick={() => deleteCardMutation.mutate(card.id)}
                                disabled={deleteCardMutation.isPending}
                                className="p-2 text-ggg-gray-300 hover:text-red-500 transition-colors disabled:opacity-50"
                              >
                                <Trash2 size={18} />
                              </button>
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="flex flex-col items-center justify-center py-12 text-center">
                          <div className="w-16 h-16 bg-ggg-gray-50 dark:bg-zinc-900 rounded-full flex items-center justify-center mb-4">
                            <CreditCard size={32} className="text-ggg-gray-200 dark:text-zinc-800" />
                          </div>
                          <h4 className="text-lg font-medium text-ggg-gray-600 dark:text-white mb-1">{t("settings.noCards")}</h4>
                          <p className="text-sm text-ggg-gray-400 dark:text-gray-400 max-w-[200px]">{t("settings.noCardsHint")}</p>
                        </div>
                      )}
                      <button 
                        onClick={() => setModalView("add")}
                        className="w-full mt-4 flex items-center justify-center gap-2 py-4 bg-ggg-purple/5 dark:bg-ggg-purple/10 text-ggg-purple rounded-xl border-2 border-dashed border-ggg-purple/20 hover:bg-ggg-purple/10 dark:hover:bg-ggg-purple/20 transition-all font-medium"
                      >
                        <Plus size={20} />
                        {t("settings.addCard")}
                      </button>
                    </>
                  )}
                </div>
              ) : (
                // Add Forms
                <div className="animate-in fade-in slide-in-from-right-4 duration-200">
                  <button 
                    onClick={() => setModalView("list")}
                    className="text-sm text-ggg-gray-400 hover:text-ggg-gray-600 dark:hover:white transition-colors mb-6 flex items-center gap-1"
                  >
                    {t("settings.backToList")}
                  </button>
                  
                  {activeModal === "address" ? (
                    <form onSubmit={handleCreateAddress} className="space-y-4">
                      {/* Mode toggle */}
                      <div className="flex bg-ggg-gray-100 dark:bg-zinc-800 rounded-xl p-1 gap-1">
                        <button
                          type="button"
                          onClick={() => { setDeliveryType("courier"); clearSelection(); }}
                          className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-medium transition-all ${
                            deliveryType === "courier"
                              ? "bg-white dark:bg-zinc-700 text-ggg-gray-600 dark:text-white shadow-sm"
                              : "text-ggg-gray-400 hover:text-ggg-gray-600 dark:hover:text-white"
                          }`}
                        >
                          <PenLine size={14} />
                          {t("settings.delivery_courier")}
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeliveryType("pvz")}
                          className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-medium transition-all ${
                            deliveryType === "pvz"
                              ? "bg-white dark:bg-zinc-700 text-ggg-purple shadow-sm"
                              : "text-ggg-gray-400 hover:text-ggg-gray-600 dark:hover:text-white"
                          }`}
                        >
                          <MapIcon size={14} />
                          {t("settings.delivery_pvz")}
                        </button>
                      </div>

                      <div className="space-y-3">
                        <PickupMap
                          points={points}
                          selectedPointId={selectedPoint?.id ?? null}
                          mode={deliveryType}
                          onCourierSelect={(data) => {
                            setAddressForm(prev => ({
                              ...prev,
                              city: data.city || prev.city,
                              street: data.street || prev.street,
                              house: data.house || prev.house,
                            }));
                          }}
                          onSelect={(point) => {
                            selectPoint(point.id);
                          }}
                          height="240px"
                        />

                        {deliveryType === "pvz" ? (
                          <>
                            {selectedPoint ? (
                              <div className="flex items-start gap-3 p-3 bg-ggg-purple/5 dark:bg-ggg-purple/10 rounded-xl border border-ggg-purple/20 animate-in fade-in zoom-in duration-200">
                                <MapPin size={18} className="text-ggg-purple mt-0.5 shrink-0" />
                                <div className="min-w-0">
                                  <div className="text-sm font-medium text-ggg-gray-600 dark:text-white">{selectedPoint.name}</div>
                                  <div className="text-xs text-ggg-gray-400 dark:text-gray-400 mt-0.5 truncate">{selectedPoint.addressText}</div>
                                  <div className="text-xs text-ggg-gray-300 dark:text-zinc-500 mt-0.5">⏰ {selectedPoint.hours}</div>
                                </div>
                              </div>
                            ) : (
                              <p className="text-xs text-center text-ggg-gray-400 dark:text-gray-500 py-2">
                                {t("settings.selectOnMap")}
                              </p>
                            )}
                          </>
                        ) : (
                          <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-300">
                            <div>
                              <label className="block text-sm font-medium text-ggg-gray-400 mb-2">{t("settings.city")}</label>
                              <input 
                                type="text"
                                required
                                autoComplete="off"
                                value={addressForm.city}
                                onChange={(e) => setAddressForm({...addressForm, city: e.target.value})}
                                className="w-full px-4 py-3 bg-ggg-gray-100 dark:bg-zinc-900 border-none rounded-xl focus:ring-2 focus:ring-ggg-purple text-ggg-gray-600 dark:text-white"
                                placeholder={t("settings.cityPlaceholder")}
                              />
                            </div>
                            <div>
                              <label className="block text-sm font-medium text-ggg-gray-400 mb-2">{t("settings.street")}</label>
                              <input 
                                type="text"
                                required
                                autoComplete="off"
                                value={addressForm.street}
                                onChange={(e) => setAddressForm({...addressForm, street: e.target.value})}
                                className="w-full px-4 py-3 bg-ggg-gray-100 dark:bg-zinc-900 border-none rounded-xl focus:ring-2 focus:ring-ggg-purple text-ggg-gray-600 dark:text-white"
                                placeholder={t("settings.streetPlaceholder")}
                              />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                              <div>
                                <label className="block text-sm font-medium text-ggg-gray-400 mb-2">{t("settings.building")}</label>
                                <input 
                                  type="text"
                                  required
                                  autoComplete="off"
                                  value={addressForm.house}
                                  onChange={(e) => setAddressForm({...addressForm, house: e.target.value})}
                                  className="w-full px-4 py-3 bg-ggg-gray-100 dark:bg-zinc-900 border-none rounded-xl focus:ring-2 focus:ring-ggg-purple text-ggg-gray-600 dark:text-white"
                                  placeholder={t("settings.buildingPlaceholder")}
                                />
                              </div>
                              <div>
                                <label className="block text-sm font-medium text-ggg-gray-400 mb-2">{t("settings.apartment")}</label>
                                <input 
                                  type="text"
                                  autoComplete="off"
                                  value={addressForm.appartment}
                                  onChange={(e) => setAddressForm({...addressForm, appartment: e.target.value})}
                                  className="w-full px-4 py-3 bg-ggg-gray-100 dark:bg-zinc-900 border-none rounded-xl focus:ring-2 focus:ring-ggg-purple text-ggg-gray-600 dark:text-white"
                                  placeholder={t("settings.apartmentPlaceholder")}
                                />
                              </div>
                            </div>
                          </div>
                        )}
                      </div>

                      <label className="flex items-center gap-3 cursor-pointer group mt-4">
                        <div className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-all ${addressForm.isDefault ? "bg-ggg-purple border-ggg-purple" : "border-ggg-gray-200 dark:border-zinc-800"}`}>
                          {addressForm.isDefault && <Check size={14} className="text-white" />}
                        </div>
                        <input 
                          type="checkbox"
                          className="hidden"
                          checked={addressForm.isDefault}
                          onChange={(e) => setAddressForm({...addressForm, isDefault: e.target.checked})}
                        />
                        <span className="text-sm text-ggg-gray-500 dark:text-gray-400 group-hover:text-ggg-gray-600 dark:group-hover:text-white transition-colors">{t("settings.setAsDefault")}</span>
                      </label>
                      <button 
                        type="submit"
                        disabled={addAddressMutation.isPending || (deliveryType === "pvz" && !selectedPoint)}
                        className="w-full bg-ggg-purple text-white py-4 rounded-xl font-medium hover:bg-ggg-purple-dark transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {addAddressMutation.isPending ? <Loader2 size={20} className="animate-spin" /> : t("settings.saveAddress")}
                      </button>
                    </form>
                  ) : (
                    <form onSubmit={handleCreateCard} className="space-y-4">
                      {cardError && (
                        <div className="p-3 text-xs bg-red-500/10 text-red-500 border border-red-500/20 rounded-xl animate-in fade-in duration-200">
                          {cardError}
                        </div>
                      )}
                      <div>
                        <label className="block text-sm font-medium text-ggg-gray-400 mb-2">{t("settings.cardNumber")}</label>
                        <input 
                          type="text"
                          maxLength={19}
                          required
                          autoComplete="off"
                          value={cardForm.cardNumber}
                          onChange={(e) => {
                            let val = e.target.value.replace(/\D/g, "");
                            const formatted = val.replace(/(\d{4})/g, "$1 ").trim();
                            setCardForm({...cardForm, cardNumber: formatted});
                          }}
                          className="w-full px-4 py-3 bg-ggg-gray-100 dark:bg-zinc-900 border-none rounded-xl focus:ring-2 focus:ring-ggg-purple text-ggg-gray-600 dark:text-white font-mono"
                          placeholder="0000 0000 0000 0000"
                        />
                        <div className="mt-1 text-xs text-ggg-gray-400">
                          {cardForm.cardNumber.length > 0 && `${t("settings.brandLabel")} ${getCardBrand(cardForm.cardNumber.replace(/\s/g, ""))}`}
                        </div>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-ggg-gray-400 mb-2">{t("settings.cardHolder")}</label>
                        <input 
                          type="text"
                          required
                          autoComplete="off"
                          value={cardForm.cardHolder}
                          onChange={(e) => {
                            const val = e.target.value.replace(/[^a-zA-Z\s]/g, "").toUpperCase();
                            setCardForm({...cardForm, cardHolder: val});
                          }}
                          className="w-full px-4 py-3 bg-ggg-gray-100 dark:bg-zinc-900 border-none rounded-xl focus:ring-2 focus:ring-ggg-purple text-ggg-gray-600 dark:text-white uppercase"
                          placeholder="IVAN IVANOV"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-ggg-gray-400 mb-2">{t("settings.expiry")}</label>
                          <input 
                            type="text"
                            maxLength={5}
                            autoComplete="new-password"
                            name="c-exp-fake-field"
                            placeholder="MM/YY"
                            value={cardForm.expiry}
                            onChange={(e) => {
                              let val = e.target.value.replace(/\D/g, "");
                              if (val.length > 2) val = val.slice(0, 2) + "/" + val.slice(2, 4);
                              setCardForm({ ...cardForm, expiry: val });
                            }}
                            className="w-full px-4 py-3 bg-ggg-gray-100 dark:bg-zinc-900 border-none rounded-xl focus:ring-2 focus:ring-ggg-purple text-ggg-gray-600 dark:text-white text-center"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-ggg-gray-400 mb-2">{t("settings.cvc")}</label>
                          <input 
                            type="password"
                            maxLength={3}
                            autoComplete="new-password"
                            name="c-cvc-fake-field"
                            placeholder="000"
                            value={cardForm.cvc}
                            onChange={(e) => setCardForm({...cardForm, cvc: e.target.value.replace(/\D/g, "")})}
                            className="w-full px-4 py-3 bg-ggg-gray-100 dark:bg-zinc-900 border-none rounded-xl focus:ring-2 focus:ring-ggg-purple text-ggg-gray-600 dark:text-white text-center font-mono"
                          />
                        </div>
                      </div>
                      <label className="flex items-center gap-3 cursor-pointer group">
                        <div className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-all ${cardForm.isDefault ? "bg-ggg-purple border-ggg-purple" : "border-ggg-gray-200 dark:border-zinc-800"}`}>
                          {cardForm.isDefault && <Check size={14} className="text-white" />}
                        </div>
                        <input 
                          type="checkbox"
                          className="hidden"
                          checked={cardForm.isDefault}
                          onChange={(e) => setCardForm({...cardForm, isDefault: e.target.checked})}
                        />
                        <span className="text-sm text-ggg-gray-500 dark:text-gray-400 group-hover:text-ggg-gray-600 dark:group-hover:text-white transition-colors">{t("settings.setAsDefaultCard")}</span>
                      </label>
                      <button 
                        type="submit"
                        disabled={addCardMutation.isPending}
                        className="w-full bg-ggg-purple text-white py-4 rounded-xl font-medium hover:bg-ggg-purple-dark transition-all flex items-center justify-center gap-2"
                      >
                        {addCardMutation.isPending ? <Loader2 size={20} className="animate-spin" /> : t("settings.addCard")}
                      </button>
                    </form>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}
