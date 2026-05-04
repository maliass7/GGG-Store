// ─── Каталог товаров ──────────────────────────────────────────────────────────
import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";

import CartTabItem from "@/components/CartTabItem";
import GGGLogo from "@/components/GGGLogo";
import { usePalette } from "@/shared/store/theme.store";
import ProductCard from "@/components/ProductCard";
import { useSwipeNavigation } from "@/hooks/useSwipeNavigation";
import { getCategories } from "@/shared/api/categories.api";
import { getProducts } from "@/shared/api/products.api";
import type { Product } from "@/shared/types/product.types";

// Атрибуты, которые не показываем в фильтрах (как на вебе)
const IGNORED_FILTERS = [
  "Вес", "Батарея", "Время работы", "Камера", "Датчики",
  "Материал", "Питание", "Управление",
];

type SortOption = "popularity" | "price_asc" | "price_desc";

// ── Tab Bar ─────────────────────────────────────────────────────────────────
const TabBarItem = ({
  iconName, label, isActive, onPress,
}: {
  iconName: React.ComponentProps<typeof Ionicons>["name"];
  label: string; isActive?: boolean; onPress?: () => void;
}) => {
  const palette = usePalette();
  return (
    <TouchableOpacity style={s.navItem} onPress={onPress}>
      <Ionicons name={iconName} size={24} color={isActive ? "#2f45c5" : palette.textSubtle} />
      <Text style={[s.navLabel, { color: isActive ? "#2f45c5" : palette.textSubtle }, isActive && s.navLabelActive]}>
        {label}
      </Text>
    </TouchableOpacity>
  );
};

// ── Category Chip ────────────────────────────────────────────────────────────
function CategoryChip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  const palette = usePalette();
  return (
    <TouchableOpacity
      style={[s.catChip, { backgroundColor: palette.bgCard, borderColor: palette.border },
      active && { backgroundColor: "#7c3aed", borderColor: "#7c3aed" }]}
      onPress={onPress}
    >
      <Text style={[s.catChipText, { color: palette.textMain }, active && { color: "#fff", fontWeight: "600" }]} numberOfLines={1}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

// ── Sort Sheet ───────────────────────────────────────────────────────────────
function SortSheet({
  visible, current, onSelect, onClose,
}: { visible: boolean; current: SortOption; onSelect: (s: SortOption) => void; onClose: () => void }) {
  const palette = usePalette();
  const options: { key: SortOption; label: string }[] = [
    { key: "popularity", label: "Сначала популярные" },
    { key: "price_asc", label: "Сначала дешёвые" },
    { key: "price_desc", label: "Сначала дорогие" },
  ];
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <TouchableOpacity style={s.sheetOverlay} activeOpacity={1} onPress={onClose} />
      <View style={[s.sheetPanel, { backgroundColor: palette.bgCard }]}>
        <Text style={[s.sheetTitle, { color: palette.textMain }]}>Сортировка</Text>
        {options.map(o => (
          <TouchableOpacity key={o.key} style={s.sheetRow} onPress={() => { onSelect(o.key); onClose(); }}>
            <Text style={[s.sheetRowText, { color: palette.textMain }, current === o.key && { color: "#7c3aed", fontWeight: "700" }]}>
              {o.label}
            </Text>
            {current === o.key && <Ionicons name="checkmark" size={18} color="#7c3aed" />}
          </TouchableOpacity>
        ))}
      </View>
    </Modal>
  );
}

// ── Filters Modal ────────────────────────────────────────────────────────────
function FiltersModal({
  visible, onClose,
  priceFrom, setPriceFrom, priceTo, setPriceTo,
  availableAttrs, selectedAttrs, toggleAttr,
  onApply, onReset, activeCount,
}: {
  visible: boolean; onClose: () => void;
  priceFrom: string; setPriceFrom: (v: string) => void;
  priceTo: string; setPriceTo: (v: string) => void;
  availableAttrs: Record<string, string[]>;
  selectedAttrs: Record<string, string[]>;
  toggleAttr: (attr: string, val: string) => void;
  onApply: () => void; onReset: () => void;
  activeCount: number;
}) {
  const palette = usePalette();
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const toggle = (k: string) => setExpanded(p => ({ ...p, [k]: !p[k] }));

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <View style={[fs.overlay]}>
        <View style={[fs.panel, { backgroundColor: palette.bgCard }]}>
          {/* Header */}
          <View style={[fs.header, { borderBottomColor: palette.border }]}>
            <Text style={[fs.headerTitle, { color: palette.textMain }]}>Фильтры</Text>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={24} color={palette.textMain} />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1 }}>
            {/* Price */}
            <Text style={[fs.sectionTitle, { color: palette.textMain }]}>Цена, ₽</Text>
            <View style={fs.priceRow}>
              <TextInput
                style={[fs.priceInput, { borderColor: palette.border, backgroundColor: palette.bgScreen, color: palette.textMain }]}
                placeholder="от" placeholderTextColor={palette.textSubtle}
                keyboardType="number-pad" value={priceFrom} onChangeText={setPriceFrom}
              />
              <Text style={[fs.priceDash, { color: palette.textSubtle }]}>—</Text>
              <TextInput
                style={[fs.priceInput, { borderColor: palette.border, backgroundColor: palette.bgScreen, color: palette.textMain }]}
                placeholder="до" placeholderTextColor={palette.textSubtle}
                keyboardType="number-pad" value={priceTo} onChangeText={setPriceTo}
              />
            </View>

            {/* Dynamic attribute sections */}
            {Object.entries(availableAttrs).map(([attr, vals]) => {
              const isExp = expanded[attr];
              const shown = isExp ? vals : vals.slice(0, 5);
              const hasMore = vals.length > 5;
              const sel = selectedAttrs[attr] ?? [];
              return (
                <View key={attr}>
                  <Text style={[fs.sectionTitle, { color: palette.textMain }]}>{attr}</Text>
                  {shown.map(val => {
                    const checked = sel.includes(val);
                    return (
                      <TouchableOpacity
                        key={val} style={fs.checkRow}
                        onPress={() => toggleAttr(attr, val)}
                        activeOpacity={0.7}
                      >
                        <View style={[fs.checkbox, { borderColor: checked ? "#7c3aed" : palette.border, backgroundColor: checked ? "#7c3aed" : palette.bgCard }]}>
                          {checked && <Ionicons name="checkmark" size={12} color="#fff" />}
                        </View>
                        <Text style={[fs.checkLabel, { color: palette.textMain }]}>{val}</Text>
                      </TouchableOpacity>
                    );
                  })}
                  {hasMore && (
                    <TouchableOpacity onPress={() => toggle(attr)}>
                      <Text style={fs.showMore}>{isExp ? "Скрыть" : `Ещё ${vals.length - 5}`}</Text>
                    </TouchableOpacity>
                  )}
                </View>
              );
            })}
            <View style={{ height: 20 }} />
          </ScrollView>

          {/* Buttons */}
          <View style={{ flexDirection: "row", gap: 12 }}>
            <TouchableOpacity style={[fs.btn, { flex: 1, backgroundColor: palette.bgScreen, borderWidth: 1, borderColor: palette.border }]} onPress={onReset}>
              <Text style={[fs.btnText, { color: palette.textMain }]}>Сбросить</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[fs.btn, { flex: 2, backgroundColor: "#0d1bc2" }]} onPress={onApply}>
              <Text style={[fs.btnText, { color: "#fff" }]}>
                Применить{activeCount > 0 ? ` (${activeCount})` : ""}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

// ── Main Screen ──────────────────────────────────────────────────────────────
export default function CatalogScreen() {
  const router = useRouter();
  const palette = usePalette();
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const cardW = (width - 48) / 2;
  const swipeHandlers = useSwipeNavigation("/catalog");

  const params = useLocalSearchParams<{ categoryId?: string; q?: string }>();
  const initialCategoryId = params.categoryId ? Number(params.categoryId) : null;

  // ── State ────────────────────────────────────────────────────────────
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(initialCategoryId);
  const [filtersVisible, setFiltersVisible] = useState(false);
  const [sortVisible, setSortVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState((params.q as string) || "");
  const [sortBy, setSortBy] = useState<SortOption>("popularity");

  // Draft filter state (edited inside modal, not yet applied)
  const [draftPriceFrom, setDraftPriceFrom] = useState("");
  const [draftPriceTo, setDraftPriceTo] = useState("");
  const [draftAttrs, setDraftAttrs] = useState<Record<string, string[]>>({});

  // Applied state (drives the query / client filter)
  const [appliedMinPrice, setAppliedMinPrice] = useState<number | undefined>();
  const [appliedMaxPrice, setAppliedMaxPrice] = useState<number | undefined>();
  const [appliedAttrs, setAppliedAttrs] = useState<Record<string, string[]>>({});

  // ── Categories ───────────────────────────────────────────────────────
  const categoriesQuery = useQuery({
    queryKey: ["categories"],
    queryFn: getCategories,
    staleTime: 5 * 60 * 1000,
  });

  const selectedCategoryName = useMemo(() => {
    if (selectedCategoryId == null) return "Все";
    return categoriesQuery.data?.find(c => c.id === selectedCategoryId)?.name ?? "Категория";
  }, [categoriesQuery.data, selectedCategoryId]);

  // ── Products (load all for client-side filter, same as web) ──────────
  const apiSortBy = sortBy === "popularity" ? "popular" : "price";
  const apiSortOrder: "asc" | "desc" = sortBy === "price_asc" ? "asc" : "desc";

  const productsQuery = useQuery({
    queryKey: ["products", { categoryId: selectedCategoryId, search: params.q, sortBy: apiSortBy, sortOrder: apiSortOrder }],
    queryFn: () => getProducts({
      categoryId: selectedCategoryId ?? undefined,
      search: (params.q as string) || undefined,
      sortBy: apiSortBy,
      sortOrder: apiSortOrder,
      limit: 100,
    }),
    staleTime: 60 * 1000,
  });

  const baseProducts: Product[] = productsQuery.data?.data ?? [];

  // ── Derive available filter attributes from loaded products ───────────
  const availableAttrs = useMemo(() => {
    const map: Record<string, Set<string>> = { "Бренд": new Set() };
    baseProducts.forEach(p => {
      const brand = p.name?.split(" ")[0];
      if (brand) map["Бренд"].add(brand);
      if (selectedCategoryId != null) {
        p.attributeValues?.forEach(av => {
          const name = av.attribute?.name;
          if (!name || IGNORED_FILTERS.includes(name)) return;
          if (!map[name]) map[name] = new Set();
          if (av.value != null) map[name].add(String(av.value));
        });
      }
    });
    const result: Record<string, string[]> = {};
    const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
    if (map["Бренд"].size > 0) result["Бренд"] = Array.from(map["Бренд"]).sort(collator.compare);
    for (const k in map) {
      if (k !== "Бренд" && map[k].size > 0)
        result[k] = Array.from(map[k]).sort(collator.compare);
    }
    return result;
  }, [baseProducts, selectedCategoryId]);

  // ── Client-side filtering ─────────────────────────────────────────────
  const filteredProducts = useMemo(() => {
    return baseProducts.filter(p => {
      const price = Number(p.price);
      if (appliedMinPrice != null && price < appliedMinPrice) return false;
      if (appliedMaxPrice != null && price > appliedMaxPrice) return false;
      for (const [attr, vals] of Object.entries(appliedAttrs)) {
        if (!vals.length) continue;
        if (attr === "Бренд") {
          const brand = p.name?.split(" ")[0] ?? "";
          if (!vals.includes(brand)) return false;
        } else {
          const av = p.attributeValues?.find(a => a.attribute?.name === attr);
          if (!av || !vals.includes(String(av.value))) return false;
        }
      }
      return true;
    });
  }, [baseProducts, appliedMinPrice, appliedMaxPrice, appliedAttrs]);

  // ── Active filter count (for badge on button) ─────────────────────────
  const activeFilterCount = useMemo(() => {
    let n = 0;
    if (appliedMinPrice) n++;
    if (appliedMaxPrice) n++;
    for (const v of Object.values(appliedAttrs)) if (v.length) n++;
    return n;
  }, [appliedMinPrice, appliedMaxPrice, appliedAttrs]);

  const draftActiveCount = useMemo(() => {
    let n = 0;
    if (draftPriceFrom) n++;
    if (draftPriceTo) n++;
    for (const v of Object.values(draftAttrs)) if (v.length) n++;
    return n;
  }, [draftPriceFrom, draftPriceTo, draftAttrs]);

  // ── Handlers ─────────────────────────────────────────────────────────
  const toggleDraftAttr = (attr: string, val: string) => {
    setDraftAttrs(prev => {
      const cur = prev[attr] ?? [];
      return { ...prev, [attr]: cur.includes(val) ? cur.filter(v => v !== val) : [...cur, val] };
    });
  };

  const openFilters = () => {
    // Sync draft with applied
    setDraftPriceFrom(appliedMinPrice != null ? String(appliedMinPrice) : "");
    setDraftPriceTo(appliedMaxPrice != null ? String(appliedMaxPrice) : "");
    setDraftAttrs(JSON.parse(JSON.stringify(appliedAttrs)));
    setFiltersVisible(true);
  };

  const applyFilters = () => {
    setAppliedMinPrice(draftPriceFrom ? Number(draftPriceFrom) : undefined);
    setAppliedMaxPrice(draftPriceTo ? Number(draftPriceTo) : undefined);
    setAppliedAttrs(JSON.parse(JSON.stringify(draftAttrs)));
    setFiltersVisible(false);
  };

  const resetFilters = () => {
    setDraftPriceFrom(""); setDraftPriceTo(""); setDraftAttrs({});
    setAppliedMinPrice(undefined); setAppliedMaxPrice(undefined); setAppliedAttrs({});
  };

  const sortLabel: Record<SortOption, string> = {
    popularity: "Популярные",
    price_asc: "Дешевле",
    price_desc: "Дороже",
  };

  return (
    <SafeAreaView style={[s.safeArea, { backgroundColor: palette.bgScreen }]}>
      <View style={{ flex: 1 }} {...swipeHandlers}>
        {/* ── Header ── */}
        <View style={[s.topHeader, { backgroundColor: palette.bgScreen }]}>
          <GGGLogo scale={1.5} />
          <View style={[s.searchBar, { backgroundColor: palette.bgCard }]}>
            <TextInput
              style={[s.searchInput, { color: palette.textMain }]}
              placeholder={t("header.search")}
              placeholderTextColor={palette.textSubtle}
              value={searchQuery}
              onChangeText={setSearchQuery}
              onSubmitEditing={() => {
                if (searchQuery.trim()) {
                  router.push({ pathname: "/catalog", params: { ...params, q: searchQuery.trim() } } as any);
                } else {
                  const np = { ...params }; delete np.q;
                  router.push({ pathname: "/catalog", params: np } as any);
                }
              }}
              returnKeyType="search"
            />
            <Ionicons name="search" size={20} color={palette.textSubtle} />
          </View>
        </View>

        {/* ── Content ── */}
        <ScrollView style={s.container} showsVerticalScrollIndicator={false}>
          <View style={s.padH}>
            <Text style={[s.breadcrumbs, { color: palette.textSubtle }]}>
              Главная / {selectedCategoryName}
            </Text>

            <View style={s.titleRow}>
              <TouchableOpacity onPress={() => router.back()} style={{ marginRight: 8 }}>
                <Ionicons name="chevron-back" size={28} color={palette.textMain} />
              </TouchableOpacity>
              <Text style={[s.title, { color: palette.textMain }]}>{selectedCategoryName}</Text>
              <Text style={[s.titleCount, { color: palette.textSubtle }]}>
                {" "}({filteredProducts.length} товаров)
              </Text>
            </View>

            {/* Category chips */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.catScroll} contentContainerStyle={{ gap: 8 }}>
              <CategoryChip label="Все" active={selectedCategoryId === null} onPress={() => setSelectedCategoryId(null)} />
              {categoriesQuery.data?.map(cat => (
                <CategoryChip key={cat.id} label={cat.name} active={selectedCategoryId === cat.id}
                  onPress={() => { setSelectedCategoryId(cat.id); setAppliedAttrs({}); setDraftAttrs({}); }} />
              ))}
            </ScrollView>

            {/* Filter + Sort row */}
            <View style={s.controlRow}>
              <TouchableOpacity
                style={[s.controlBtn, { backgroundColor: palette.bgCard, borderColor: palette.border },
                activeFilterCount > 0 && { borderColor: "#7c3aed" }]}
                onPress={openFilters}
              >
                <Ionicons name="options-outline" size={16} color={activeFilterCount > 0 ? "#7c3aed" : palette.textMain} />
                <Text style={[s.controlBtnText, { color: activeFilterCount > 0 ? "#7c3aed" : palette.textMain }]}>
                  Фильтры{activeFilterCount > 0 ? ` · ${activeFilterCount}` : ""}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[s.controlBtn, { backgroundColor: palette.bgCard, borderColor: palette.border }]}
                onPress={() => setSortVisible(true)}
              >
                <Ionicons name="swap-vertical-outline" size={16} color={palette.textMain} />
                <Text style={[s.controlBtnText, { color: palette.textMain }]}>{sortLabel[sortBy]}</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Products grid */}
          {productsQuery.isLoading ? (
            <View style={s.stateBox}><ActivityIndicator color="#0d1bc2" /></View>
          ) : productsQuery.isError ? (
            <View style={s.stateBox}>
              <Text style={{ color: "#d62e2e", textAlign: "center", fontSize: 14 }}>
                Не удалось загрузить товары
              </Text>
            </View>
          ) : filteredProducts.length === 0 ? (
            <View style={s.stateBox}>
              <Text style={{ color: palette.textSubtle, textAlign: "center", fontSize: 14 }}>
                По выбранным фильтрам ничего не найдено
              </Text>
            </View>
          ) : (
            <View style={s.grid}>
              {filteredProducts.map(p => <ProductCard key={p.id} product={p} cardWidth={cardW} />)}
            </View>
          )}
          <View style={{ height: 24 }} />
        </ScrollView>
      </View>

      {/* ── Tab Bar ── */}
      <View style={[s.tabBar, { backgroundColor: palette.tabBarBg, borderTopColor: palette.tabBarBorder }]}>
        <TabBarItem iconName="home-outline" label={t("header.home")} onPress={() => router.push("/home")} />
        <TabBarItem iconName="grid" label={t("header.catalog")} isActive />
        <CartTabItem onPress={() => router.push("/cart")} />
        <TabBarItem iconName="heart-outline" label={t("header.favorites")} onPress={() => router.push("/favorites")} />
        <TabBarItem iconName="person-outline" label={t("header.profile")} onPress={() => router.push("/profile")} />
      </View>

      {/* ── Sort Sheet ── */}
      <SortSheet visible={sortVisible} current={sortBy} onSelect={setSortBy} onClose={() => setSortVisible(false)} />

      {/* ── Filters Modal ── */}
      <FiltersModal
        visible={filtersVisible} onClose={() => setFiltersVisible(false)}
        priceFrom={draftPriceFrom} setPriceFrom={setDraftPriceFrom}
        priceTo={draftPriceTo} setPriceTo={setDraftPriceTo}
        availableAttrs={availableAttrs}
        selectedAttrs={draftAttrs} toggleAttr={toggleDraftAttr}
        onApply={applyFilters} onReset={resetFilters}
        activeCount={draftActiveCount}
      />
    </SafeAreaView>
  );
}

// ═══════════ STYLES ═══════════
const s = StyleSheet.create({
  safeArea: { flex: 1 },
  topHeader: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12, alignItems: "center" },
  searchBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", width: "100%", paddingHorizontal: 14, paddingVertical: 10, borderRadius: 8, marginTop: 12 },
  searchInput: { flex: 1, fontSize: 16, padding: 0 },
  container: { flex: 1 },
  padH: { paddingHorizontal: 16 },
  breadcrumbs: { fontSize: 12, marginTop: 12, marginBottom: 10 },
  titleRow: { flexDirection: "row", alignItems: "baseline", marginBottom: 16 },
  title: { fontSize: 22, fontWeight: "600" },
  titleCount: { fontSize: 14 },
  catScroll: { marginBottom: 12 },
  catChip: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, borderWidth: 1 },
  catChipText: { fontSize: 14 },
  controlRow: { flexDirection: "row", gap: 10, marginBottom: 16 },
  controlBtn: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 10, borderWidth: 1 },
  controlBtnText: { fontSize: 14 },
  grid: { flexDirection: "row", flexWrap: "wrap", paddingHorizontal: 16, gap: 16 },
  stateBox: { paddingVertical: 48, alignItems: "center", justifyContent: "center" },
  tabBar: { flexDirection: "row", height: 80, borderTopWidth: 1, paddingBottom: Platform.OS === "ios" ? 20 : 10, paddingHorizontal: 10, justifyContent: "space-around", alignItems: "center" },
  navItem: { alignItems: "center", justifyContent: "center", flex: 1 },
  navLabel: { fontSize: 10, marginTop: 4 },
  navLabelActive: { fontWeight: "600" },
  // Sort Sheet
  sheetOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)" },
  sheetPanel: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: Platform.OS === "ios" ? 40 : 20, borderTopLeftRadius: 20, borderTopRightRadius: 20 },
  sheetTitle: { fontSize: 18, fontWeight: "700", marginBottom: 16 },
  sheetRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: "#e5e5e5" },
  sheetRowText: { fontSize: 16 },
});

const fs = StyleSheet.create({
  overlay: { flex: 1, flexDirection: "row", backgroundColor: "rgba(0,0,0,0.35)" },
  panel: { width: "78%", paddingTop: Platform.OS === "ios" ? 56 : 16, paddingHorizontal: 16, paddingBottom: Platform.OS === "ios" ? 36 : 16 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 16, paddingBottom: 12, borderBottomWidth: 1 },
  headerTitle: { fontSize: 20, fontWeight: "700" },
  sectionTitle: { fontSize: 15, fontWeight: "600", marginTop: 20, marginBottom: 10 },
  priceRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  priceDash: { fontSize: 16 },
  priceInput: { flex: 1, borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 10, fontSize: 14 },
  checkRow: { flexDirection: "row", alignItems: "center", paddingVertical: 7, gap: 10 },
  checkbox: { width: 20, height: 20, borderRadius: 4, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  checkLabel: { fontSize: 14, flex: 1 },
  showMore: { fontSize: 13, color: "#7c3aed", marginTop: 4, marginBottom: 8 },
  btn: { borderRadius: 12, paddingVertical: 16, alignItems: "center", marginTop: 8 },
  btnText: { fontSize: 15, fontWeight: "600" },
});
