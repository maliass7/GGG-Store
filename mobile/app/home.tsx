// ─── Главный экран ────────────────────────────────────────────────────────────
//
// Источники данных (всё реальный API через React Query):
//  - категории       → GET /categories
//  - акции           → GET /products/promotions
//  - последние товары → GET /products?limit=10&sortBy=new&sortOrder=desc
//    (бэкенд принимает sortBy ∈ {price, new, popular}, см. GetProductsQueryDto)
//
// Карточки товаров используют новый общий компонент ProductCard, который
// привязан к shared/store/{cart,favorites}.store.

import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import React from "react";
import {
  ActivityIndicator,
  Image,
  ImageBackground,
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

import GGGLogo from "@/components/GGGLogo";
import CartTabItem from "@/components/CartTabItem";
import ProductCard from "@/components/ProductCard";
import { useSwipeNavigation } from "@/hooks/useSwipeNavigation";
import { usePalette } from "@/shared/store/theme.store";
import { getActiveBanners } from "@/shared/api/banners.api";
import { getCategories } from "@/shared/api/categories.api";
import { getProducts, getPromotions } from "@/shared/api/products.api";
import type { Category } from "@/shared/types/product.types";

const COLORS = {
  bgMain: "#f8f8fa",
  bgCard: "#ffffff",
  primary: "#111b9e",
  searchBg: "#e5e5e5",
  textMain: "#000000",
  textSub: "#888888",
  categoryBg: "#d0d8ff",
  navInactive: "#a0a0a0",
  navActive: "#2f45c5",
  errorRed: "#d62e2e",
};

// Иконка-заглушка для категории, если бэкенд не отдал свой imageUrl
const CATEGORY_ICON_BY_SLUG: Record<
  string,
  React.ComponentProps<typeof Ionicons>["name"]
> = {
  smartphones: "phone-portrait-outline",
  phones: "phone-portrait-outline",
  speakers: "radio-outline",
  audio: "radio-outline",
  computers: "desktop-outline",
  laptops: "laptop-outline",
  watches: "watch-outline",
};

function pickCategoryIcon(
  c: Category,
): React.ComponentProps<typeof Ionicons>["name"] {
  return CATEGORY_ICON_BY_SLUG[c.slug?.toLowerCase()] ?? "pricetag-outline";
}

const TabBarItem = ({
  iconName,
  label,
  isActive,
  onPress,
}: {
  iconName: React.ComponentProps<typeof Ionicons>["name"];
  label: string;
  isActive?: boolean;
  onPress?: () => void;
}) => (
  <TouchableOpacity style={styles.navItem} onPress={onPress}>
    <Ionicons
      name={iconName}
      size={24}
      color={isActive ? COLORS.navActive : COLORS.navInactive}
    />
    <Text style={[styles.navLabel, isActive && styles.navLabelActive]}>
      {label}
    </Text>
  </TouchableOpacity>
);

export default function HomeScreen() {
  const router = useRouter();
  const palette = usePalette();
  const { t } = useTranslation();
  const [searchQuery, setSearchQuery] = React.useState("");
  const { width } = useWindowDimensions();
  const bannerWidth = width * 0.75;
  const productCardWidth = width * 0.42;
  const swipeHandlers = useSwipeNavigation("/home");

  const categoriesQuery = useQuery({
    queryKey: ["categories"],
    queryFn: getCategories,
    staleTime: 5 * 60 * 1000,
  });

  const promotionsQuery = useQuery({
    queryKey: ["promotions", 20],
    queryFn: () => getPromotions(20),
    staleTime: 60 * 1000,
  });

  const newestQuery = useQuery({
    queryKey: ["products", { limit: 10, sortBy: "new", sortOrder: "desc" }],
    queryFn: () =>
      getProducts({ limit: 10, sortBy: "new", sortOrder: "desc" }),
    staleTime: 60 * 1000,
  });

  const bannersQuery = useQuery({
    queryKey: ["banners"],
    queryFn: getActiveBanners,
    staleTime: 5 * 60 * 1000,
  });

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: palette.bgScreen }]}>
      <View style={{ flex: 1 }} {...swipeHandlers}>
        <ScrollView
          style={[styles.container, { backgroundColor: palette.bgScreen }]}
          showsVerticalScrollIndicator={false}
        >
          {/* Шапка */}
          <View style={[styles.header, { backgroundColor: palette.bgScreen }]}>
            <View style={styles.logoWrap}>
              <GGGLogo scale={1.5} />
            </View>
            <View style={[styles.searchContainer, { backgroundColor: palette.bgCard }]}>
              <Ionicons
                name="search"
                size={20}
                color={COLORS.textSub}
                style={styles.searchIcon}
              />
              <TextInput
                style={[styles.searchInput, { color: palette.textMain }]}
                placeholder={t('header.search')}
                placeholderTextColor={palette.textSub}
                value={searchQuery}
                onChangeText={setSearchQuery}
                onSubmitEditing={() => {
                  if (searchQuery.trim()) {
                    router.push({ pathname: '/catalog', params: { q: searchQuery.trim() } } as any);
                  }
                }}
                returnKeyType="search"
              />
            </View>
          </View>

          {/* Баннеры */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.scrollPadding}
          >
            {bannersQuery.isLoading ? (
              <View style={[styles.bannerCard, { width: bannerWidth }]}>
                <ActivityIndicator color="#fff" />
              </View>
            ) : bannersQuery.data && bannersQuery.data.length > 0 ? (
              bannersQuery.data.map((b) => (
                <BannerCard
                  key={b.id}
                  width={bannerWidth}
                  title={b.title}
                  subtitle={b.subtitle}
                  imageUrl={b.imageUrl}
                />
              ))
            ) : (
              <BannerCard
                width={bannerWidth}
                title="Суперцены"
                subtitle="на электронику"
              />
            )}
          </ScrollView>

          {/* Категории */}
          <View style={styles.sectionContainer}>
            <Text style={[styles.sectionTitle, { color: palette.textMain }]}>
              {t('home.catalog')}
            </Text>
            {categoriesQuery.isLoading ? (
              <ActivityIndicator
                color={COLORS.primary}
                style={{ paddingHorizontal: 16 }}
              />
            ) : categoriesQuery.isError ? (
              <Text style={styles.errorText}>
                Не удалось загрузить категории
              </Text>
            ) : (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.scrollPadding}
              >
                {categoriesQuery.data?.map((cat) => (
                  <TouchableOpacity
                    key={cat.id}
                    style={styles.categoryItem}
                    onPress={() =>
                      router.push({
                        pathname: "/catalog",
                        params: { categoryId: String(cat.id) },
                      } as any)
                    }
                  >
                    <View style={styles.categoryIconBg}>
                      {cat.imageUrl ? (
                        <Image
                          source={{ uri: cat.imageUrl }}
                          style={{ width: 50, height: 50 }}
                          resizeMode="contain"
                        />
                      ) : (
                        <Ionicons
                          name={pickCategoryIcon(cat)}
                          size={40}
                          color={COLORS.textMain}
                        />
                      )}
                    </View>
                    <Text style={styles.categoryName} numberOfLines={2}>
                      {cat.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}
          </View>

          <View style={styles.divider} />

          {/* Новинки. hideNewBadge=true — внутри секции, которая и так
              называется "Новинки", дублировать бейдж на каждой карточке
              избыточно (1:1 с поведением веб-главной). */}
          <Section
            title={t('home.newProducts')}
            isLoading={newestQuery.isLoading}
            isError={newestQuery.isError}
            isEmpty={!newestQuery.data?.data?.length}
            cardWidth={productCardWidth}
          >
            {newestQuery.data?.data?.map((p) => (
              <ProductCard
                key={p.id}
                product={p}
                cardWidth={productCardWidth}
                hideNewBadge
              />
            ))}
          </Section>

          <View style={styles.divider} />

          {/* Акции */}
          <Section
            title={t('home.promotions')}
            isLoading={promotionsQuery.isLoading}
            isError={promotionsQuery.isError}
            isEmpty={!promotionsQuery.data?.length}
            cardWidth={productCardWidth}
          >
            {promotionsQuery.data?.map((p) => (
              <ProductCard
                key={p.id}
                product={p}
                cardWidth={productCardWidth}
              />
            ))}
          </Section>

          <View style={{ height: 30 }} />
        </ScrollView>
      </View>

      {/* Нижняя навигация */}
      <View style={[styles.tabBar, { backgroundColor: palette.tabBarBg, borderTopColor: palette.tabBarBorder }]}>
        <TabBarItem iconName="home" label={t("header.home")} isActive />
        <TabBarItem
          iconName="list-outline"
          label={t("header.catalog")}
          onPress={() => router.push("/catalog")}
        />
        <CartTabItem onPress={() => router.push("/cart")} />
        <TabBarItem
          iconName="heart-outline"
          label={t("header.favorites")}
          onPress={() => router.push("/favorites")}
        />
        <TabBarItem
          iconName="person-outline"
          label={t("header.profile")}
          onPress={() => router.push("/profile")}
        />
      </View>
    </SafeAreaView>
  );
}

// ── Карточка баннера с фоновым изображением и читаемым текстом ───────────────────────
function BannerCard({
  width,
  title,
  subtitle,
  imageUrl,
}: {
  width: number;
  title: string;
  subtitle?: string | null;
  imageUrl?: string | null;
}) {
  // Если фоновое изображение есть — оборачиваем в ImageBackground с полупрозрачным
  // тёмным overlay, чтобы белый текст был читаем на любой картинке.
  const inner = (
    <View style={styles.bannerInner}>
      <Text style={styles.bannerTitle} numberOfLines={2}>
        {title}
      </Text>
      {subtitle ? (
        <Text style={styles.bannerSubtitle} numberOfLines={2}>
          {subtitle}
        </Text>
      ) : null}
    </View>
  );

  if (imageUrl) {
    return (
      <ImageBackground
        source={{ uri: imageUrl }}
        style={[styles.bannerCard, { width }]}
        imageStyle={styles.bannerBgImage}
        resizeMode="cover"
      >
        <View style={styles.bannerOverlay} />
        {inner}
      </ImageBackground>
    );
  }

  return (
    <View style={[styles.bannerCard, styles.bannerCardSolid, { width }]}>
      {inner}
    </View>
  );
}

// ── Универсальная секция со скроллом + состояниями загрузки/ошибки/пусто ────
function Section({
  title,
  isLoading,
  isError,
  isEmpty,
  cardWidth,
  children,
}: {
  title: string;
  isLoading: boolean;
  isError: boolean;
  isEmpty: boolean;
  cardWidth: number;
  children: React.ReactNode;
}) {
  const palette = usePalette();
  return (
    <View style={styles.sectionContainer}>
      <Text style={[styles.sectionTitle, { color: palette.textMain }]}>{title}</Text>
      {isLoading ? (
        <View style={[styles.sectionStateBox, { height: cardWidth * 1.4 }]}>
          <ActivityIndicator color={COLORS.primary} />
        </View>
      ) : isError ? (
        <View style={styles.sectionStateBox}>
          <Text style={styles.errorText}>Не удалось загрузить товары</Text>
        </View>
      ) : isEmpty ? (
        <View style={styles.sectionStateBox}>
          <Text style={styles.emptyText}>Пока ничего нет</Text>
        </View>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.scrollPadding}
        >
          {children}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.bgMain },
  container: { flex: 1, backgroundColor: COLORS.bgMain },
  header: {
    alignItems: "center",
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 20,
    backgroundColor: COLORS.bgMain,
  },
  logoWrap: {
    // Отступ между логотипом и поиском — чтобы интерфейс "дышал".
    marginBottom: 20,
  },
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.searchBg,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 48,
    width: "100%",
  },
  searchIcon: { marginRight: 8 },
  searchInput: { flex: 1, fontSize: 16, color: COLORS.textMain },
  scrollPadding: { paddingHorizontal: 16, paddingBottom: 10, gap: 12 },
  bannerCard: {
    height: 160,
    borderRadius: 16,
    overflow: "hidden",
    marginRight: 12,
    justifyContent: "flex-end",
  },
  bannerCardSolid: {
    backgroundColor: "#0a0a0a",
  },
  bannerBgImage: {
    borderRadius: 16,
  },
  // Полупрозрачный тёмный слой поверх картинки — выравнивает контраст для белого текста.
  bannerOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.35)",
  },
  bannerInner: {
    padding: 20,
    paddingBottom: 18,
  },
  bannerTitle: {
    color: "#ffffff",
    fontSize: 20,
    fontWeight: "700",
    lineHeight: 24,
    // Лёгкая тень — страховка от светлых фоновых участков.
    textShadowColor: "rgba(0,0,0,0.6)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  bannerSubtitle: {
    color: "#f0f0f0",
    fontSize: 14,
    fontWeight: "500",
    lineHeight: 20,
    marginTop: 4,
    textShadowColor: "rgba(0,0,0,0.6)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  sectionContainer: { marginTop: 24 },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "600",
    color: COLORS.textMain,
    marginBottom: 16,
    paddingHorizontal: 16,
  },
  sectionStateBox: {
    paddingVertical: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  categoryItem: {
    alignItems: "center",
    width: 80,
    marginRight: 12,
  },
  categoryIconBg: {
    width: 80,
    height: 90,
    backgroundColor: COLORS.categoryBg,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 8,
  },
  categoryName: { fontSize: 12, color: COLORS.textMain, textAlign: "center" },
  divider: { height: 1, backgroundColor: "#e5e5e5", marginTop: 24 },
  errorText: {
    color: COLORS.errorRed,
    paddingHorizontal: 16,
    fontSize: 14,
  },
  emptyText: { color: COLORS.textSub, fontSize: 14 },
  tabBar: {
    flexDirection: "row",
    height: 80,
    borderTopWidth: 1,
    borderTopColor: "#e0e0e0",
    paddingBottom: Platform.OS === "ios" ? 20 : 10,
    paddingHorizontal: 10,
    justifyContent: "space-around",
    alignItems: "center",
    backgroundColor: "#f8f8f8",
  },
  navItem: { alignItems: "center", justifyContent: "center", flex: 1 },
  navLabel: { fontSize: 10, color: COLORS.navInactive, marginTop: 4 },
  navLabelActive: { color: COLORS.navActive, fontWeight: "600" },
});
