// ─── Профиль (mobile, parity с web Profile.tsx) ──────────────────────────────
//
// Структурно повторяет веб-страницу /profile:
//   1) Header-карточка: аватар (картинка/градиентный круг с буквой) + имя + email
//   2) Quick stats: две карточки — Избранное и История покупок
//   3) Меню: Настройки, Язык, Помощь, Выйти
//   4) Кнопка «Удалить аккаунт» (красный outline)
//
// Данные пользователя — из useAuth (Zustand auth.store + GET /auth/me).
// Logout очищает стор/кэш и редиректит на /login.

import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { isAxiosError } from "axios";

import { useTranslation } from "react-i18next";

import CartTabItem from "@/components/CartTabItem";
import { useAuth } from "@/hooks/useAuth";
import { usePalette } from "@/shared/store/theme.store";
import { deleteMyAccountApi } from "@/shared/api/users.api";
import {
  LANGUAGES,
  getLanguageOption,
  useLanguageStore,
  type LangCode,
} from "@/shared/store/language.store";
import { useSwipeNavigation } from "../hooks/useSwipeNavigation";

// Палитра — parity с веб-вариантом (Tailwind-токены ggg-purple/ggg-blue):
//   ggg-purple-light → #260DC1, ggg-purple-dark → #59006F,
//   ggg-purple ≈ #260DC1, ggg-blue ≈ #2F45C5.
const COLORS = {
  bgWhite: "#ffffff",
  bgScreen: "#F4F5F9",
  textMain: "#0C0C0C",
  textSub: "#6B6B6B",
  textMuted: "#ABABAB",
  divider: "#E8E8E8",

  // Аватар-градиент (упрощённо одним фоном — RN без linear-gradient из коробки)
  avatarBgStart: "#260DC1",
  avatarBgEnd: "#59006F",

  purple: "#260DC1",
  purpleSoft: "rgba(38, 13, 193, 0.10)",
  blue: "#2F45C5",
  blueSoft: "rgba(47, 69, 197, 0.10)",

  danger: "#DC2626",
  dangerSoft: "#FEE2E2",

  navInactive: "#A0A0A0",
  navActive: "#2F45C5",
};

// ── Quick-stat карточка (Избранное / Покупки) ────────────────────────────────
type QuickStatProps = {
  iconName: React.ComponentProps<typeof Ionicons>["name"];
  label: string;
  value: string;
  iconColor: string;
  bgColor: string;
  onPress?: () => void;
};

const QuickStat = ({
  iconName,
  label,
  value,
  iconColor,
  bgColor,
  onPress,
}: QuickStatProps) => (
  <TouchableOpacity
    style={[styles.quickStat, { backgroundColor: bgColor }]}
    onPress={onPress}
    activeOpacity={0.85}
  >
    <Ionicons
      name={iconName}
      size={28}
      color={iconColor}
      style={{ marginBottom: 10 }}
    />
    <Text style={styles.quickStatLabel}>{label}</Text>
    <Text style={styles.quickStatValue}>{value}</Text>
  </TouchableOpacity>
);

// ── Пункт меню (Настройки / Язык / Помощь / Выйти) ──────────────────────────
type MenuRowProps = {
  iconName: React.ComponentProps<typeof Ionicons>["name"];
  title: string;
  rightText?: string;
  isLast?: boolean;
  onPress?: () => void;
};

const MenuRow = ({
  iconName,
  title,
  rightText,
  isLast,
  onPress,
}: MenuRowProps) => {
  const palette = usePalette();
  return (
    <TouchableOpacity
      style={[
        styles.menuRow,
        !isLast && [styles.menuRowDivider, { borderBottomColor: palette.border }],
      ]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <View style={styles.menuRowLeft}>
        <Ionicons name={iconName} size={20} color={palette.textSub} />
        <Text style={[styles.menuRowTitle, { color: palette.textMain }]}>{title}</Text>
      </View>
      <View style={styles.menuRowRight}>
        {rightText ? (
          <Text style={[styles.menuRowRightText, { color: palette.textSub }]}>{rightText}</Text>
        ) : null}
        <Ionicons name="chevron-forward" size={18} color={palette.textSub} />
      </View>
    </TouchableOpacity>
  );
};

// ── Нижняя навигация ────────────────────────────────────────────────────────
type TabBarItemProps = {
  iconName: React.ComponentProps<typeof Ionicons>["name"];
  label: string;
  isActive?: boolean;
  onPress?: () => void;
};

const TabBarItem = ({ iconName, label, isActive, onPress }: TabBarItemProps) => (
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

export default function ProfileScreen() {
  const router = useRouter();
  const palette = usePalette();
  const { t } = useTranslation();
  const swipeHandlers = useSwipeNavigation("/profile");
  const { user, isAuthenticated, logout } = useAuth();
  const [isDeleting, setIsDeleting] = useState(false);

  // ── Язык интерфейса (parity с web Profile.tsx) ─────────────────────────────
  const lang = useLanguageStore((s) => s.lang);
  const setLang = useLanguageStore((s) => s.setLang);
  const currentLang = getLanguageOption(lang);
  const [langModalOpen, setLangModalOpen] = useState(false);

  const handleSelectLanguage = (code: LangCode) => {
    setLang(code);
    setLangModalOpen(false);
  };

  // ── Аватар: онEror-флаг должен жить ВЫШЕ условного return, иначе хуки
  //    будут вызываться в разном порядке между рендерами (Rules of Hooks).
  const [avatarFailed, setAvatarFailed] = useState(false);

  // ── Если не авторизован — показываем CTA на вход (parity с веб-логикой) ──
  if (!isAuthenticated) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: palette.bgScreen }]} edges={["top"]}>
        <View style={styles.guestWrap}>
          <Ionicons name="person-circle-outline" size={96} color={COLORS.purple} />
          <Text style={[styles.guestTitle, { color: palette.textMain }]}>
            {t("auth.loginTitle")}
          </Text>
          <Text style={[styles.guestSubtitle, { color: palette.textSub }]}>
            {t("auth.forgotHint")}
          </Text>
          <TouchableOpacity
            style={styles.guestButton}
            onPress={() => router.push("/login")}
            activeOpacity={0.85}
          >
            <Text style={styles.guestButtonText}>{t("auth.signIn")}</Text>
          </TouchableOpacity>
        </View>

        <View style={[styles.tabBar, { backgroundColor: palette.tabBarBg, borderTopColor: palette.tabBarBorder }]}>
          <TabBarItem iconName="home-outline" label={t("header.home")} onPress={() => router.push("/")} />
          <TabBarItem iconName="list-outline" label={t("header.catalog")} onPress={() => router.push("/catalog")} />
          <CartTabItem onPress={() => router.push("/cart")} />
          <TabBarItem iconName="heart-outline" label={t("header.favorites")} onPress={() => router.push("/favorites")} />
          <TabBarItem iconName="person" label={t("header.profile")} isActive />
        </View>
      </SafeAreaView>
    );
  }

  // ── Имя для отображения (та же логика, что в web Profile.tsx) ──
  const displayName =
    user?.publicName ||
    [user?.firstName, user?.lastName].filter(Boolean).join(" ").trim() ||
    user?.name ||
    "Пользователь";
  const firstLetter = displayName.charAt(0).toUpperCase();

  // Аватар: есть фотка → рендерим <Image>; иначе — буквенный фолбэк.
  // Для битых URL (CDN лёг или эмулятор режет сеть) отслеживаем onError
  // и возвращаемся к букве.
  const avatarUrl = user?.avatarUrl?.trim();
  const hasLoadableAvatar =
    Boolean(avatarUrl) &&
    (avatarUrl!.startsWith("http://") ||
      avatarUrl!.startsWith("https://") ||
      avatarUrl!.startsWith("data:"));

  // ── Logout ──
  const handleLogout = () => {
    Alert.alert("Выход из аккаунта", "Вы уверены, что хотите выйти?", [
      { text: "Отмена", style: "cancel" },
      {
        text: "Выйти",
        style: "destructive",
        onPress: () => {
          logout();
          router.replace("/login");
        },
      },
    ]);
  };

  // ── Delete account (повторяет веб-флоу) ──
  const handleDeleteAccount = () => {
    Alert.alert(
      "Удалить аккаунт",
      "Вы уверены, что хотите навсегда удалить свой аккаунт? Это действие необратимо.",
      [
        { text: "Отмена", style: "cancel" },
        {
          text: "Удалить",
          style: "destructive",
          onPress: async () => {
            try {
              setIsDeleting(true);
              await deleteMyAccountApi();
              logout();
              router.replace("/login");
            } catch (err) {
              let message = "Не удалось удалить аккаунт. Попробуйте позже.";
              if (isAxiosError(err)) {
                const data = err.response?.data as
                  | { message?: string | string[] }
                  | undefined;
                if (Array.isArray(data?.message)) message = data.message.join("\n");
                else if (typeof data?.message === "string") message = data.message;
              }
              Alert.alert("Ошибка", message);
            } finally {
              setIsDeleting(false);
            }
          },
        },
      ],
    );
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: palette.bgScreen }]} edges={["top"]}>
      <View style={{ flex: 1 }} {...swipeHandlers}>
        <ScrollView
          style={[styles.container, { backgroundColor: palette.bgScreen }]}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* ── Header card: аватар + имя + email ── */}
          <View style={[styles.headerCard, { backgroundColor: palette.bgCard }]}>
            <View style={styles.headerRow}>
              {/* RN не умеет linear-gradient «из коробки» — берём средний оттенок
                  фиолетовой палитры. Достаточно близко к web ggg-purple-light → -dark. */}
              <View style={styles.avatar}>
                {hasLoadableAvatar && !avatarFailed ? (
                  <Image
                    source={{ uri: avatarUrl }}
                    style={styles.avatarImage}
                    onError={() => setAvatarFailed(true)}
                  />
                ) : (
                  <Text style={styles.avatarLetter}>{firstLetter}</Text>
                )}
              </View>
              <View style={styles.headerTextWrap}>
                <Text style={[styles.displayName, { color: palette.textMain }]} numberOfLines={1}>
                  {displayName}
                </Text>
                {user?.email ? (
                  <Text style={[styles.email, { color: palette.textSub }]} numberOfLines={1}>
                    {user.email}
                  </Text>
                ) : null}
              </View>
            </View>

            {/* Quick stats */}
            <View style={styles.quickStatsRow}>
              <QuickStat
                iconName="heart"
                label={t("header.favorites")}
                value={t("profile.goTo")}
                iconColor={COLORS.purple}
                bgColor={COLORS.purpleSoft}
                onPress={() => router.push("/favorites")}
              />
              <QuickStat
                iconName="bag-handle"
                label={t("profile.purchases")}
                value={t("profile.orderHistory")}
                iconColor={COLORS.blue}
                bgColor={COLORS.blueSoft}
                onPress={() => router.push("/order-history")}
              />
            </View>
          </View>

          {/* ── Menu list ── */}
          <View style={[styles.menuCard, { backgroundColor: palette.bgCard }]}>
            <MenuRow
              iconName="settings-outline"
              title={t("profile.settings")}
              onPress={() => router.push("/settings")}
            />
            <MenuRow
              iconName="globe-outline"
              title={t("profile.language")}
              rightText={currentLang.shortLabel}
              onPress={() => setLangModalOpen(true)}
            />
            <MenuRow
              iconName="help-circle-outline"
              title={t("profile.help")}
              onPress={() => router.push("/help")}
            />
            <MenuRow
              iconName="log-out-outline"
              title={t("profile.logout")}
              isLast
              onPress={handleLogout}
            />
          </View>

          {/* ── Delete account ── */}
          <TouchableOpacity
            style={styles.deleteBtn}
            onPress={handleDeleteAccount}
            disabled={isDeleting}
            activeOpacity={0.8}
          >
            {isDeleting ? (
              <ActivityIndicator color={COLORS.danger} />
            ) : (
              <>
                <Ionicons name="trash-outline" size={18} color={COLORS.danger} />
                <Text style={styles.deleteBtnText}>{t("profile.deleteAccount")}</Text>
              </>
            )}
          </TouchableOpacity>
        </ScrollView>
      </View>

      {/* Нижняя навигация */}
      <View style={[styles.tabBar, { backgroundColor: palette.tabBarBg, borderTopColor: palette.tabBarBorder }]}>
        <TabBarItem iconName="home-outline" label={t("header.home")} onPress={() => router.push("/")} />
        <TabBarItem iconName="list-outline" label={t("header.catalog")} onPress={() => router.push("/catalog")} />
        <CartTabItem onPress={() => router.push("/cart")} />
        <TabBarItem iconName="heart-outline" label={t("header.favorites")} onPress={() => router.push("/favorites")} />
        <TabBarItem iconName="person" label={t("header.profile")} isActive />
      </View>

      {/* Модалка выбора языка (bottom-sheet style) */}
      <Modal
        visible={langModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setLangModalOpen(false)}
      >
        <Pressable
          style={styles.langModalOverlay}
          onPress={() => setLangModalOpen(false)}
        >
          {/* stopPropagation через вложенный Pressable — клик по листу не закрывает модалку */}
          <Pressable style={styles.langSheet} onPress={() => {}}>
            <View style={styles.langSheetHandle} />
            <Text style={styles.langSheetTitle}>Язык / Language</Text>
            {LANGUAGES.map((option, idx) => {
              const isActive = option.code === lang;
              return (
                <TouchableOpacity
                  key={option.code}
                  style={[
                    styles.langOption,
                    idx < LANGUAGES.length - 1 && styles.langOptionDivider,
                  ]}
                  onPress={() => handleSelectLanguage(option.code)}
                  activeOpacity={0.7}
                >
                  <View style={styles.langOptionLeft}>
                    <Text style={styles.langOptionFlag}>{option.flag}</Text>
                    <Text
                      style={[
                        styles.langOptionLabel,
                        isActive && styles.langOptionLabelActive,
                      ]}
                    >
                      {option.label}
                    </Text>
                  </View>
                  {isActive ? (
                    <Ionicons
                      name="checkmark-circle"
                      size={22}
                      color={COLORS.purple}
                    />
                  ) : null}
                </TouchableOpacity>
              );
            })}
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.bgScreen,
  },
  container: {
    flex: 1,
    backgroundColor: COLORS.bgScreen,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 32,
  },

  // ── Гость (не авторизован) ────────────────────────────────────────────────
  guestWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
    gap: 12,
  },
  guestTitle: {
    fontSize: 20,
    fontWeight: "600",
    color: COLORS.textMain,
    marginTop: 12,
    textAlign: "center",
  },
  guestSubtitle: {
    fontSize: 14,
    color: COLORS.textSub,
    textAlign: "center",
    marginBottom: 12,
  },
  guestButton: {
    backgroundColor: COLORS.purple,
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: 12,
    minWidth: 180,
    alignItems: "center",
  },
  guestButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
  },

  // ── Header card (аватар + имя + email + quick stats) ──────────────────────
  headerCard: {
    backgroundColor: COLORS.bgWhite,
    borderRadius: 16,
    padding: 20,
    marginBottom: 12,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: COLORS.avatarBgStart,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden", // обрезает Image по радиусу
  },
  avatarImage: {
    width: "100%",
    height: "100%",
    resizeMode: "cover",
  },
  avatarLetter: {
    fontSize: 28,
    fontWeight: "500",
    color: "#fff",
  },
  headerTextWrap: {
    flex: 1,
    minWidth: 0,
  },
  displayName: {
    fontSize: 20,
    fontWeight: "500",
    color: COLORS.textMain,
  },
  email: {
    fontSize: 13,
    color: COLORS.textSub,
    marginTop: 2,
    fontStyle: "italic",
  },

  // ── Quick stats ───────────────────────────────────────────────────────────
  quickStatsRow: {
    flexDirection: "row",
    gap: 12,
    marginTop: 24,
  },
  quickStat: {
    flex: 1,
    borderRadius: 12,
    padding: 16,
  },
  quickStatLabel: {
    fontSize: 12,
    color: COLORS.textSub,
    fontWeight: "300",
    marginBottom: 2,
  },
  quickStatValue: {
    fontSize: 16,
    fontWeight: "500",
    color: COLORS.textMain,
  },

  // ── Menu list ─────────────────────────────────────────────────────────────
  menuCard: {
    backgroundColor: COLORS.bgWhite,
    borderRadius: 16,
    overflow: "hidden",
  },
  menuRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 16,
    paddingHorizontal: 18,
  },
  menuRowDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.divider,
  },
  menuRowLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  menuRowTitle: {
    fontSize: 15,
    color: COLORS.textMain,
  },
  menuRowRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  menuRowRightText: {
    fontSize: 13,
    color: COLORS.textMuted,
  },

  // ── Delete account ────────────────────────────────────────────────────────
  deleteBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 24,
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.danger,
    backgroundColor: COLORS.bgWhite,
  },
  deleteBtnText: {
    color: COLORS.danger,
    fontSize: 15,
    fontWeight: "600",
  },

  // ── Tab bar ───────────────────────────────────────────────────────────────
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
  navItem: {
    alignItems: "center",
    justifyContent: "center",
    flex: 1,
  },
  navLabel: {
    fontSize: 10,
    color: COLORS.navInactive,
    marginTop: 4,
  },
  navLabelActive: {
    color: COLORS.navActive,
    fontWeight: "600",
  },

  // ── Модалка выбора языка (bottom sheet) ─────────────────────────
  langModalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "flex-end",
  },
  langSheet: {
    backgroundColor: COLORS.bgWhite,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: Platform.OS === "ios" ? 36 : 24,
  },
  langSheetHandle: {
    alignSelf: "center",
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: COLORS.divider,
    marginBottom: 12,
  },
  langSheetTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: COLORS.textMain,
    marginBottom: 8,
    paddingHorizontal: 4,
  },
  langOption: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 14,
    paddingHorizontal: 4,
  },
  langOptionDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.divider,
  },
  langOptionLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  langOptionFlag: { fontSize: 22 },
  langOptionLabel: {
    fontSize: 16,
    color: COLORS.textMain,
  },
  langOptionLabelActive: {
    color: COLORS.purple,
    fontWeight: "600",
  },
});
