import React, { useRef, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  Platform,
  Modal,
  TextInput,
  KeyboardAvoidingView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useTranslation } from 'react-i18next';

import CartTabItem from '@/components/CartTabItem';
import GGGLogo from '../components/GGGLogo';
import { usePalette } from '@/shared/store/theme.store';
import {
  createTicket,
  getMessages,
  getTicketHistory,
  sendMessage,
  type Message as ApiMessage,
  type Ticket as ApiTicket,
} from '@/shared/api/support.api';
import { useAuthStore } from '@/shared/store/auth.store';

const COLORS = {
  bgMain: '#f4f5f9',
  bgCard: '#ffffff',
  primary: '#0d1bc2',
  purple: '#7c3aed',
  purpleLight: '#ede9fe',
  purpleSend: '#9d5cf5',
  purpleLogo1: '#6b21a8',
  purpleLogo2: '#2f00d2',
  textMain: '#000000',
  textSub: '#6b7280',
  borderLight: '#e5e5e5',
  navInactive: '#a0a0a0',
  navActive: '#2f45c5',
  msgUserBg: '#0d1bc2',
  msgSupportBg: '#f0f0f0',
  dateChip: '#e5e7eb',
  badgeClosedBg: '#e5e7eb',
  badgeClosedText: '#6b7280',
};

// ——— Bottom Nav ———
const TabBarItem = ({ iconName, label, isActive, onPress }: any) => (
  <TouchableOpacity style={styles.navItem} onPress={onPress}>
    <Ionicons name={iconName} size={24} color={isActive ? COLORS.navActive : COLORS.navInactive} />
    <Text style={[styles.navLabel, isActive && styles.navLabelActive]}>{label}</Text>
  </TouchableOpacity>
);

// ——— FAQ data ———
const FAQ_ITEMS = [
  {
    q: 'Как узнать статус моего заказа?',
    a: 'Вы можете отслеживать статус заказа в личном кабинете в разделе «Покупки».',
  },
  {
    q: 'Могу ли я вернуть товар?',
    a: 'Нет, но мы работаем над этим).',
  },
  {
    q: 'Какая гарантия предоставляется на технику?',
    a: 'На всю новую технику GGG предоставляет официальную гарантию от производителя (обычно 1 год).',
  },
  {
    q: 'Какие способы оплаты вы принимаете?',
    a: 'Мы принимаем оплату банковскими картами онлайн на сайте, а также наличными или картой при получении курьеру.',
  },
  {
    q: 'Сколько времени занимает доставка?',
    a: 'Доставка курьером по городу обычно занимает 1-2 дня. В другие регионы — от 3 до 7 дней.',
  },
  {
    q: 'Оригинальная ли у вас продукция?',
    a: 'Да, мы продаем только 100% оригинальную, сертифицированную технику.',
  },
];

// ─── Форматтеры для отображения тикета в списке/модалке ─────────────────────
// Раньше здесь был локальный mock-тип Ticket и пустой массив TICKETS[] —
// заменили на реальный ApiTicket из support.api + React Query в главном
// компоненте. Серверные поля: `subject` (тема), `status` (open|closed|…),
// `createdAt` (ISO-строка).
function formatTicketDate(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    return `${dd}.${mm}.${yyyy}`;
  } catch {
    return '';
  }
}

function formatMessageTime(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleTimeString(undefined, {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

function formatMessageDate(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleDateString(undefined, { day: 'numeric', month: 'long' });
  } catch {
    return '';
  }
}

// ——— Chat Modal ———
// Принимает реальные объекты ApiTicket и список ApiMessage[] + мутационные
// коллбеки. Логика закрытого / открытого тикета / empty state — 1:1 с web Help.tsx.
type ChatModalProps = {
  ticket: ApiTicket | null;
  messages: ApiMessage[];
  messagesLoading: boolean;
  currentUserId: number | null;
  onClose: () => void;
  onCreateTicket: (subject: string) => void;
  onSendMessage: (text: string) => void;
  isCreating: boolean;
  isSending: boolean;
};

const ChatModal = ({
  ticket,
  messages,
  messagesLoading,
  currentUserId,
  onClose,
  onCreateTicket,
  onSendMessage,
  isCreating,
  isSending,
}: ChatModalProps) => {
  const palette = usePalette();
  const { t } = useTranslation();
  const [topic, setTopic] = useState('');
  const [draft, setDraft] = useState('');
  const scrollRef = useRef<ScrollView>(null);

  // Автоскролл к последнему сообщению (как ref={messagesEndRef} на вебе)
  useEffect(() => {
    if (messages.length > 0) {
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
    }
  }, [messages]);

  const isClosed = ticket?.status === 'closed';
  const statusLabel = isClosed ? t('help.ticketStatusClosed') : t('help.ticketStatusOpen');

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.modalOverlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={[styles.chatCard, { backgroundColor: palette.bgCard }]}>
          {/* ── Header ── */}
          <View style={[styles.chatHeader, { borderBottomColor: palette.border }]}>
            <View style={styles.chatHeaderIcon}>
              <Ionicons name="chatbubble-ellipses" size={20} color={COLORS.purple} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.chatTitle, { color: palette.textMain }]}>{t('help.chatSupport')}</Text>
              <Text style={[styles.chatSubtitle, { color: palette.textSub }]}>
                {ticket
                  ? t('help.ticketStatus', { id: ticket.id, status: statusLabel })
                  : t('help.newTicket')}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Ionicons name="close" size={22} color={palette.textSub} />
            </TouchableOpacity>
          </View>

          {/* ── Body ── */}
          {!ticket ? (
            /* Новое обращение — POST /support/tickets */
            <View style={styles.newAppealBody}>
              <Ionicons name="chatbubble-outline" size={80} color={palette.textSubtle} />
              <Text style={[styles.newAppealTitle, { color: palette.textMain }]}>{t('help.describeIssue')}</Text>
              <Text style={[styles.newAppealSub, { color: palette.textSub }]}>
                {t('help.issueHint')}
              </Text>
              <TextInput
                style={[
                  styles.topicInput,
                  {
                    backgroundColor: palette.bgScreen,
                    borderColor: palette.border,
                    color: palette.textMain,
                  },
                ]}
                placeholder={t('help.subjectPlaceholder')}
                placeholderTextColor={palette.textSub}
                value={topic}
                onChangeText={setTopic}
                editable={!isCreating}
              />
              <TouchableOpacity
                style={[
                  styles.sendBtn,
                  (isCreating || !topic.trim()) && { opacity: 0.6 },
                ]}
                onPress={() => {
                  const s = topic.trim();
                  if (!s || isCreating) return;
                  onCreateTicket(s);
                  setTopic('');
                }}
                disabled={isCreating || !topic.trim()}
              >
                {isCreating ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.sendBtnText}>{t('help.send')}</Text>
                )}
              </TouchableOpacity>
            </View>
          ) : (
            /* Существующий тикет — GET /support/tickets/:id/messages */
            <View style={{ flex: 1 }}>
              {/* Тема */}
              <View style={styles.topicChipWrap}>
                <View style={[styles.topicChip, { backgroundColor: palette.bgScreen }]}>
                  <Text style={[styles.topicChipText, { color: palette.textSub }]}>
                    {t('help.ticketSubject', { subject: ticket.subject })}
                  </Text>
                </View>
              </View>

              {/* Сообщения */}
              <ScrollView
                ref={scrollRef}
                style={styles.messagesArea}
                contentContainerStyle={styles.messagesContent}
                showsVerticalScrollIndicator={false}
                onContentSizeChange={() =>
                  scrollRef.current?.scrollToEnd({ animated: false })
                }
              >
                {messagesLoading ? (
                  <View style={{ paddingVertical: 16, alignItems: 'center' }}>
                    <ActivityIndicator color={COLORS.purple} />
                  </View>
                ) : messages.length === 0 ? (
                  <View style={{ paddingVertical: 24, alignItems: 'center' }}>
                    <Text style={{ fontSize: 13, color: palette.textSub, textAlign: 'center' }}>
                      {t('help.agentConnecting')}
                    </Text>
                  </View>
                ) : (
                  messages.map((msg, idx) => {
                    const isMine = msg.user?.id === currentUserId;
                    const msgDate = formatMessageDate(msg.createdAt);
                    const prevDate =
                      idx > 0 ? formatMessageDate(messages[idx - 1].createdAt) : null;
                    const showDate = msgDate !== prevDate;
                    // Показываем имя агента над первым его сообщением в группе
                    const prevMsg = idx > 0 ? messages[idx - 1] : null;
                    const showSenderLabel =
                      !isMine &&
                      (idx === 0 || prevMsg?.user?.id !== msg.user?.id || showDate);
                    return (
                      <React.Fragment key={msg.id}>
                        {showDate && msgDate ? (
                          <View style={styles.dateSeparatorWrap}>
                            <View style={styles.dateSeparator}>
                              <Text style={styles.dateSeparatorText}>{msgDate}</Text>
                            </View>
                          </View>
                        ) : null}
                        <View
                          style={[
                            styles.msgRow,
                            isMine ? styles.msgRowUser : styles.msgRowSupport,
                          ]}
                        >
                          <View style={isMine ? styles.msgWrapUser : styles.msgWrapSupport}>
                            {/* Имя агента над пузырём (только для поддержки) */}
                            {showSenderLabel ? (
                              <Text style={styles.senderLabel}>
                                {msg.user?.publicName ?? 'Поддержка'}
                              </Text>
                            ) : null}
                            <View
                              style={[
                                styles.msgBubble,
                                isMine
                                  ? styles.msgBubbleUser
                                  : [styles.msgBubbleSupport, { backgroundColor: palette.bgScreen }],
                              ]}
                            >
                              <Text
                                style={
                                  isMine
                                    ? styles.msgTextUser
                                    : [styles.msgTextSupport, { color: palette.textMain }]
                                }
                              >
                                {msg.text}
                              </Text>
                              <Text
                                style={
                                  isMine
                                    ? styles.msgTimeUser
                                    : [styles.msgTimeSupport, { color: palette.textSub }]
                                }
                              >
                                {formatMessageTime(msg.createdAt)}
                              </Text>
                            </View>
                          </View>
                        </View>
                      </React.Fragment>
                    );
                  })
                )}
              </ScrollView>

              {/* Footer: либо поле ввода (open), либо notice (closed) */}
              {isClosed ? (
                <View style={[styles.closedNotice, { borderTopColor: palette.border }]}>
                  <Text style={[styles.closedNoticeText, { color: palette.textSub }]}>
                    {t('help.closedTicketNotice')}
                  </Text>
                </View>
              ) : (
                <View style={[styles.inputFooter, { borderTopColor: palette.border }]}>
                  <TextInput
                    style={[
                      styles.inputFooterField,
                      {
                        backgroundColor: palette.bgScreen,
                        borderColor: palette.border,
                        color: palette.textMain,
                      },
                    ]}
                    placeholder={t('help.messagePlaceholder')}
                    placeholderTextColor={palette.textSub}
                    value={draft}
                    onChangeText={setDraft}
                    editable={!isSending}
                  />
                  <TouchableOpacity
                    style={[
                      styles.inputFooterBtn,
                      (!draft.trim() || isSending) && { opacity: 0.6 },
                    ]}
                    disabled={!draft.trim() || isSending}
                    onPress={() => {
                      const s = draft.trim();
                      if (!s || isSending) return;
                      onSendMessage(s);
                      setDraft('');
                    }}
                  >
                    {isSending ? (
                      <ActivityIndicator color="#fff" />
                    ) : (
                      <Ionicons name="send" size={18} color="#fff" />
                    )}
                  </TouchableOpacity>
                </View>
              )}
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

// ——— FAQ Item (Web-like) ———
const FaqItem = ({ q, a }: { q: string; a: string }) => {
  return (
    <View style={styles.faqItem}>
      <View style={styles.faqRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.faqQ}>{q}</Text>
          <Text style={styles.faqA}>{a}</Text>
        </View>
        <Ionicons
          name="chevron-forward"
          size={20}
          color={COLORS.borderLight}
          style={{ marginLeft: 8 }}
        />
      </View>
    </View>
  );
};

// ——— Main Screen ———
export default function HelpScreen() {
  const router = useRouter();
  const palette = usePalette();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const accessToken = useAuthStore((s) => s.accessToken);
  const currentUser = useAuthStore((s) => s.user);
  const isAuthed = Boolean(accessToken);
  const [searchQuery, setSearchQuery] = useState('');

  // ── История тикетов ──────────────────────────────────────────────────────
  // GET /support/tickets/history — все тикеты пользователя. Показываем:
  //   • активный (status !== 'closed') — зелёный индикатор на кнопке чата
  //   • закрытые — в списке «История обращений»
  const ticketsQuery = useQuery({
    queryKey: ['support', 'tickets', 'history'],
    queryFn: getTicketHistory,
    enabled: isAuthed,
    staleTime: 30_000,
  });
  const allTickets: ApiTicket[] = ticketsQuery.data ?? [];
  const activeTicket = allTickets.find((t) => t.status !== 'closed') ?? null;
  const closedTickets = allTickets.filter((t) => t.status === 'closed');

  // ── Чат-модалка: какой тикет открыт ──────────────────────────────────────
  //   undefined → модалка закрыта
  //   null      → открыта на форме создания нового обращения
  //   number    → открыта на существующем тикете с этим id
  const [chatOpen, setChatOpen] = useState<ApiTicket | null | undefined>(
    undefined,
  );

  // Если в модалке открыт существующий тикет — подтягиваем его сообщения.
  const viewTicketId =
    chatOpen && typeof chatOpen !== 'undefined' ? chatOpen.id : null;
  const messagesQuery = useQuery({
    queryKey: ['support', 'ticket-messages', viewTicketId],
    queryFn: () => getMessages(viewTicketId as number),
    enabled: isAuthed && viewTicketId != null,
    refetchInterval: 5_000, // как на вебе — лёгкий polling пока окно открыто
  });
  const messages: ApiMessage[] = messagesQuery.data ?? [];

  // ── Мутации ───────────────────────────────────────────────────────────────
  const createMutation = useMutation({
    mutationFn: (subject: string) => createTicket(subject),
    onSuccess: (ticket) => {
      // Только что созданный тикет сразу открываем и инвалидируем список.
      void queryClient.invalidateQueries({
        queryKey: ['support', 'tickets', 'history'],
      });
      setChatOpen(ticket);
    },
    onError: (err) => {
      console.error('[SUPPORT create ticket]', err);
    },
  });

  const sendMutation = useMutation({
    mutationFn: (text: string) => {
      if (viewTicketId == null) {
        return Promise.reject(new Error('No open ticket'));
      }
      return sendMessage({ ticketId: viewTicketId, text });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['support', 'ticket-messages', viewTicketId],
      });
    },
    onError: (err) => {
      console.error('[SUPPORT send message]', err);
    },
  });

  // ── Handlers ──────────────────────────────────────────────────────────────
  // Клик по «Чат с поддержкой»: гость → логин; есть активный тикет → открыть
  // его; иначе → форма нового обращения.
  const openChatQuick = () => {
    if (!isAuthed) {
      router.push('/login');
      return;
    }
    setChatOpen(activeTicket ?? null);
  };
  const openTicket = (t: ApiTicket) => setChatOpen(t);
  const closeChat = () => setChatOpen(undefined);

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: palette.bgScreen }]}>
      {/* ── Top Header ── */}
      <View style={[styles.topHeader, { backgroundColor: palette.bgScreen }]}>
        <GGGLogo scale={1.5} />
        <View style={[styles.searchBar, { backgroundColor: palette.bgCard }]}>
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
          <Ionicons name="search" size={20} color={COLORS.textMain} />
        </View>
      </View>

      {/* ── Content ── */}
      <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
        <View style={styles.paddingH}>
          <Text style={styles.pageTitle}>Центр помощи</Text>

          {/* Quick Contact (Web-like) */}
          <View style={styles.actionCardContainer}>
            {/* Чат */}
            <TouchableOpacity
              style={styles.actionCard}
              onPress={openChatQuick}
              activeOpacity={0.85}
            >
              <View style={{ marginBottom: 16, flexDirection: 'row' }}>
                <Ionicons
                  name="chatbubble-ellipses-outline"
                  size={32}
                  color={COLORS.purple}
                />
                {/* Зелёный индикатор активного тикета — 1:1 с web (animate-pulse) */}
                {activeTicket ? <View style={styles.activeTicketDot} /> : null}
              </View>
              <Text style={styles.actionCardTitle}>Чат с поддержкой</Text>
              <Text style={styles.actionCardSub}>
                {activeTicket
                  ? 'Открыть активное обращение'
                  : 'Начать чат с нашими специалистами'}
              </Text>
            </TouchableOpacity>

            {/* Горячая линия */}
            <View style={styles.actionCard}>
              <Ionicons name="call-outline" size={32} color="#3b82f6" style={{ marginBottom: 16 }} />
              <Text style={styles.actionCardTitle}>Горячая линия</Text>
              <Text style={[styles.actionCardSub, { color: COLORS.textSub, fontSize: 13, marginBottom: 8 }]}>+7 (939) 318-95-21</Text>
              <Text style={{ color: COLORS.textSub, fontSize: 11 }}>Ежедневно с 9:00 до 21:00</Text>
            </View>
          </View>

          {/* Частые вопросы */}
          <Text style={styles.sectionTitle}>Частые вопросы</Text>
          <View style={styles.listCard}>
            {FAQ_ITEMS.map((item, idx) => (
              <React.Fragment key={idx}>
                <FaqItem q={item.q} a={item.a} />
                {idx < FAQ_ITEMS.length - 1 && <View style={styles.divider} />}
              </React.Fragment>
            ))}
          </View>

          {/* История обращений — реальный API. */}
          {isAuthed ? (
            <>
              <Text style={styles.sectionTitle}>История обращений</Text>
              {ticketsQuery.isLoading ? (
                <View style={[styles.listCard, { padding: 24, alignItems: 'center' }]}>
                  <ActivityIndicator color={COLORS.purple} />
                </View>
              ) : closedTickets.length === 0 ? (
                // Пустое состояние, если на сервере тикетов нет.
                // Структура/стиль как у «listCard» FAQ для парити с вебом —
                // белая карточка с иконкой и текстом по центру.
                <View style={[styles.listCard, styles.emptyTicketsCard]}>
                  <Ionicons
                    name="chatbubble-ellipses-outline"
                    size={48}
                    color={COLORS.borderLight}
                  />
                  <Text style={styles.emptyTicketsTitle}>
                    У вас пока нет обращений
                  </Text>
                  <Text style={styles.emptyTicketsSub}>
                    Напишите нам в чат — ответим как можно скорее.
                  </Text>
                </View>
              ) : (
                <View style={styles.listCard}>
                  {closedTickets.map((ticket, idx) => (
                    <React.Fragment key={ticket.id}>
                      <TouchableOpacity
                        style={styles.ticketRow}
                        onPress={() => openTicket(ticket)}
                        activeOpacity={0.75}
                      >
                        <View style={{ flex: 1 }}>
                          <Text style={styles.ticketTopic} numberOfLines={1}>
                            {ticket.subject}
                          </Text>
                          <View style={styles.ticketMeta}>
                            <Ionicons name="time-outline" size={13} color={COLORS.textSub} />
                            <Text style={styles.ticketDate}>
                              {formatTicketDate(ticket.createdAt)}
                            </Text>
                            <View style={styles.ticketBadge}>
                              <Text style={styles.ticketBadgeText}>Закрыт</Text>
                            </View>
                          </View>
                        </View>
                        <Ionicons name="chevron-forward" size={20} color={COLORS.borderLight} />
                      </TouchableOpacity>
                      {idx < closedTickets.length - 1 && <View style={styles.divider} />}
                    </React.Fragment>
                  ))}
                </View>
              )}
            </>
          ) : null}

          <View style={{ height: 24 }} />
        </View>
      </ScrollView>

      {/* ── Tab Bar ── */}
      <View style={[styles.tabBar, { backgroundColor: palette.tabBarBg, borderTopColor: palette.tabBarBorder }]}>
        <TabBarItem iconName="home-outline" label={t('header.home')} onPress={() => router.push('/home')} />
        <TabBarItem iconName="list-outline" label={t('header.catalog')} onPress={() => router.push('/catalog')} />
        <CartTabItem onPress={() => router.push('/cart')} />
        <TabBarItem iconName="heart-outline" label={t('header.favorites')} onPress={() => router.push('/favorites')} />
        <TabBarItem iconName="person" label={t('header.profile')} isActive={true} onPress={() => router.push('/profile')} />
      </View>

      {/* ── Chat Modal ── */}
      {chatOpen !== undefined && (
        <ChatModal
          ticket={chatOpen}
          messages={messages}
          messagesLoading={messagesQuery.isLoading}
          currentUserId={currentUser?.id ?? null}
          onClose={closeChat}
          onCreateTicket={(subject) => createMutation.mutate(subject)}
          onSendMessage={(text) => sendMutation.mutate(text)}
          isCreating={createMutation.isPending}
          isSending={sendMutation.isPending}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.bgMain },

  /* ── Header ── */
  topHeader: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    backgroundColor: COLORS.bgMain,
    alignItems: 'center',
  },

  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#e8e8e8',
    width: '100%',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 8,
    marginTop: 20,
  },
  searchInput: { flex: 1, fontSize: 16, color: COLORS.textMain, padding: 0 },
  searchText: { fontSize: 16, color: COLORS.textSub },

  /* ── Content ── */
  container: { flex: 1 },
  paddingH: { paddingHorizontal: 16 },
  pageTitle: { fontSize: 24, fontWeight: '500', color: COLORS.textMain, marginTop: 10, marginBottom: 16 },

  /* Action cards */
  actionCardContainer: {
    gap: 12,
    marginBottom: 16,
  },
  actionCard: {
    backgroundColor: COLORS.bgCard,
    borderRadius: 16,
    padding: 24,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  actionCardTitle: { fontSize: 18, fontWeight: '500', color: COLORS.textMain, marginBottom: 8 },
  actionCardSub: { fontSize: 14, color: COLORS.textSub, lineHeight: 20 },

  /* Section title */
  sectionTitle: {
    fontSize: 18,
    fontWeight: '500',
    color: COLORS.textMain,
    marginBottom: 12,
    marginTop: 16,
    paddingHorizontal: 4,
  },

  /* List card (FAQ + tickets) */
  listCard: {
    backgroundColor: COLORS.bgCard,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    overflow: 'hidden',
    marginBottom: 16,
  },
  divider: { height: 1, backgroundColor: COLORS.borderLight },

  /* FAQ */
  faqItem: { padding: 20 },
  faqRow: { flexDirection: 'row', alignItems: 'center' },
  faqQ: { fontSize: 16, fontWeight: '500', color: COLORS.textMain, lineHeight: 22 },
  faqA: { fontSize: 14, color: COLORS.textSub, lineHeight: 20, marginTop: 4 },

  /* Ticket row */
  ticketRow: { flexDirection: 'row', alignItems: 'center', padding: 20 },
  ticketTopic: { fontSize: 16, fontWeight: '500', color: COLORS.textMain, marginBottom: 6 },
  ticketMeta: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  ticketDate: { fontSize: 13, color: COLORS.textSub },
  ticketBadge: {
    backgroundColor: COLORS.badgeClosedBg,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    marginLeft: 4,
  },
  ticketBadgeText: { fontSize: 12, fontWeight: '500', color: COLORS.badgeClosedText },

  /* ── Tab Bar ── */
  tabBar: {
    flexDirection: 'row',
    height: 80,
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
    paddingBottom: Platform.OS === 'ios' ? 20 : 10,
    paddingHorizontal: 10,
    justifyContent: 'space-around',
    alignItems: 'center',
    backgroundColor: '#f8f8f8',
  },
  navItem: { alignItems: 'center', justifyContent: 'center', flex: 1 },
  navLabel: { fontSize: 10, color: COLORS.navInactive, marginTop: 4 },
  navLabelActive: { color: COLORS.navActive, fontWeight: '600' },

  /* ── Chat Modal ── */
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.40)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  chatCard: {
    backgroundColor: COLORS.bgCard,
    borderRadius: 20,
    width: '100%',
    maxHeight: '85%',
    overflow: 'hidden',
    flex: 1,
    flexDirection: 'column',
  },

  /* Modal header */
  chatHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
    gap: 10,
  },
  chatHeaderIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.purpleLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  chatTitle: { fontSize: 16, fontWeight: '600', color: COLORS.textMain },
  chatSubtitle: { fontSize: 12, color: COLORS.textSub, marginTop: 1 },

  /* New appeal */
  newAppealBody: {
    padding: 24,
    paddingTop: 32,
    alignItems: 'center',
  },
  newAppealTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: COLORS.textMain,
    marginTop: 16,
    marginBottom: 10,
  },
  newAppealSub: {
    fontSize: 14,
    color: COLORS.textSub,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 28,
  },
  topicInput: {
    width: '100%',
    backgroundColor: COLORS.bgMain,
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 15,
    color: COLORS.textMain,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  sendBtn: {
    width: '100%',
    backgroundColor: COLORS.purpleSend,
    borderRadius: 10,
    paddingVertical: 15,
    alignItems: 'center',
    marginBottom: 4,
  },
  sendBtnText: { color: '#fff', fontSize: 16, fontWeight: '600' },

  /* Ticket chat */
  topicChipWrap: { alignItems: 'center', paddingVertical: 10 },
  topicChip: {
    backgroundColor: COLORS.dateChip,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 12,
  },
  topicChipText: { fontSize: 13, color: COLORS.textSub },

  messagesArea: { flex: 1 },
  messagesContent: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 4,
  },

  dateSeparatorWrap: { alignItems: 'center', marginVertical: 8 },
  dateSeparator: {
    backgroundColor: COLORS.dateChip,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 10,
  },
  dateSeparatorText: { fontSize: 12, color: COLORS.textSub },

  // Строка сообщения: пользователь → вправо, поддержка → влево
  msgRow: {
    flexDirection: 'row',
    width: '100%',
    marginBottom: 2,
  },
  msgRowUser: { justifyContent: 'flex-end' },
  msgRowSupport: { justifyContent: 'flex-start' },

  // Обёртка пузыря с именем отправителя
  msgWrapUser: { alignItems: 'flex-end', maxWidth: '78%' },
  msgWrapSupport: { alignItems: 'flex-start', maxWidth: '78%' },

  // Имя агента над его пузырём
  senderLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.purple,
    marginBottom: 3,
    marginLeft: 4,
  },

  msgBubble: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 18,
  },
  msgBubbleUser: {
    backgroundColor: COLORS.msgUserBg,
    borderBottomRightRadius: 4,
  },
  msgBubbleSupport: {
    backgroundColor: COLORS.msgSupportBg,
    borderBottomLeftRadius: 4,
  },
  msgTextUser: { color: '#fff', fontSize: 14, lineHeight: 20 },
  msgTextSupport: { color: COLORS.textMain, fontSize: 14, lineHeight: 20 },
  msgTimeUser: { color: 'rgba(255,255,255,0.6)', fontSize: 11, marginTop: 3, textAlign: 'right' },
  msgTimeSupport: { color: COLORS.textSub, fontSize: 11, marginTop: 3 },

  closedNotice: {
    padding: 14,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
    alignItems: 'center',
  },
  closedNoticeText: { fontSize: 13, color: COLORS.textSub, textAlign: 'center' },

  // ── Индикатор активного тикета на кнопке «Чат с поддержкой» ───────────────
  // На вебе используется `animate-pulse` — в RN берём статичный круг с рамкой.
  activeTicketDot: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#22c55e', // green-500 — активный тикет
    borderWidth: 2,
    borderColor: COLORS.bgCard,
  },

  // ── Empty state «У вас пока нет обращений» ────────────────────────────────
  emptyTicketsCard: {
    paddingVertical: 32,
    paddingHorizontal: 24,
    alignItems: 'center',
  },
  emptyTicketsTitle: {
    fontSize: 16,
    fontWeight: '500',
    color: COLORS.textMain,
    marginTop: 12,
    textAlign: 'center',
  },
  emptyTicketsSub: {
    fontSize: 13,
    color: COLORS.textSub,
    marginTop: 6,
    textAlign: 'center',
    lineHeight: 18,
  },

  // ── Footer с полем ввода сообщения в открытом тикете ──────────────────────
  inputFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
  },
  inputFooterField: {
    flex: 1,
    backgroundColor: COLORS.bgMain,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: COLORS.textMain,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  inputFooterBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.purpleSend,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
