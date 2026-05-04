import { useState, useRef, useEffect } from "react";
import Layout from "@/components/Layout";
import { ChevronRight, MessageCircle, Phone, X, Send, Loader2, Clock } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getTicketHistory, createTicket, getMessages, sendMessage, Ticket } from "@/shared/api/support.api";
import { useAuth } from "@/hooks/useAuth";
import { useTranslation } from "react-i18next";

export default function Help() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { t } = useTranslation();

  const faqData = [
    { question: t("help.faqQ1"), answer: t("help.faqA1") },
    { question: t("help.faqQ2"), answer: t("help.faqA2") },
    { question: t("help.faqQ3"), answer: t("help.faqA3") },
    { question: t("help.faqQ4"), answer: t("help.faqA4") },
    { question: t("help.faqQ5"), answer: t("help.faqA5") },
    { question: t("help.faqQ6"), answer: t("help.faqA6") },
  ];

  // Модалка
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [viewTicketId, setViewTicketId] = useState<number | null>(null);
  
  // Формы
  const [subject, setSubject] = useState("");
  const [newMessage, setNewMessage] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Queries
  const { data: ticketHistory, isLoading: historyLoading } = useQuery({
    queryKey: ["ticketHistory"],
    queryFn: getTicketHistory,
    enabled: !!user,
  });

  const activeTicket = ticketHistory?.find((t) => t.status !== "closed");
  const closedTickets = ticketHistory?.filter((t) => t.status === "closed") || [];
  const currentTicket = ticketHistory?.find(t => t.id === viewTicketId) || activeTicket;

  const { data: messages, isLoading: messagesLoading } = useQuery({
    queryKey: ["ticketMessages", currentTicket?.id],
    queryFn: () => getMessages(currentTicket!.id),
    enabled: !!currentTicket && isChatOpen,
    refetchInterval: 5000, 
  });

  // Mutations
  const createTicketMutation = useMutation({
    mutationFn: createTicket,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ticketHistory"] });
    },
  });

  const sendMessageMutation = useMutation({
    mutationFn: sendMessage,
    onMutate: async ({ text }) => {
      await queryClient.cancelQueries({ queryKey: ["ticketMessages", currentTicket?.id] });
      const previousMessages = queryClient.getQueryData(["ticketMessages", currentTicket?.id]);
      
      const optimisticMsg = {
        id: Date.now(),
        user: { id: user?.id || 0 },
        text,
        createdAt: new Date().toISOString(),
      };
      
      queryClient.setQueryData(["ticketMessages", currentTicket?.id], (old: any) => [...(old || []), optimisticMsg]);
      return { previousMessages };
    },
    onError: (err, newMsg, context) => {
      queryClient.setQueryData(["ticketMessages", currentTicket?.id], context?.previousMessages);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["ticketMessages", currentTicket?.id] });
    },
  });

  // Scroll to bottom on new messages
  useEffect(() => {
    if (messagesEndRef.current && isChatOpen) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isChatOpen]);

  // Handlers
  const openChatForTicket = (ticketId?: number) => {
    if (!user) {
      navigate("/login");
      return;
    }
    if (ticketId) {
      setViewTicketId(ticketId);
    } else {
      setViewTicketId(activeTicket?.id || null);
    }
    setIsChatOpen(true);
  };

  const handleCreateTicket = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim()) return;
    createTicketMutation.mutate(subject.trim());
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || !currentTicket) return;
    sendMessageMutation.mutate({ ticketId: currentTicket.id, text: newMessage.trim() });
    setNewMessage("");
  };

  return (
    <Layout>
      <div className="max-w-[1440px] mx-auto px-4 md:px-20 py-6 md:py-10">
        <div className="max-w-2xl mx-auto space-y-8">
          <h1 className="text-2xl md:text-3xl font-medium text-ggg-gray-600 dark:text-white transition-colors">{t("help.title")}</h1>

          {/* Quick Contact */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <button 
              onClick={() => openChatForTicket()}
              className="text-left bg-white dark:bg-zinc-900 p-6 rounded-2xl border border-ggg-gray-100 dark:border-zinc-800 hover:border-ggg-purple dark:hover:border-ggg-purple transition-all group relative overflow-hidden"
            >
              <MessageCircle className="w-8 h-8 text-ggg-purple mb-4 group-hover:scale-110 transition-transform" />
              <h3 className="text-lg font-medium dark:text-white mb-2">{t("help.chat")}</h3>
              <p className="text-sm text-ggg-gray-400 dark:text-ggg-gray-300">{t("help.chatDesc")}</p>
              {activeTicket && (
                <div className="absolute top-4 right-4 bg-green-500 w-3 h-3 rounded-full animate-pulse" title="У вас есть активный тикет" />
              )}
            </button>
            <div className="bg-white dark:bg-zinc-900 p-6 rounded-2xl border border-ggg-gray-100 dark:border-zinc-800 transition-colors">
              <Phone className="w-8 h-8 text-ggg-blue mb-4" />
              <h3 className="text-lg font-medium dark:text-white mb-2">{t("help.hotline")}</h3>
              <p className="text-sm text-ggg-gray-400 dark:text-ggg-gray-300 mb-4">+7 (939) 318-95-21</p>
              <span className="text-xs text-ggg-gray-400">{t("help.hotlineHours")}</span>
            </div>
          </div>

          {/* FAQ Section */}
          <div className="space-y-4">
            <h2 className="text-xl font-medium text-ggg-gray-600 dark:text-white px-2">{t("help.faq")}</h2>
            <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-ggg-gray-100 dark:border-zinc-800 overflow-hidden transition-colors">
              {faqData.map((faq, index) => (
                <div key={index} className="border-b border-ggg-gray-100 dark:border-zinc-800 last:border-0">
                  <button className="w-full p-5 flex items-center justify-between text-left hover:bg-ggg-gray-50 dark:hover:bg-zinc-800 transition-colors group">
                    <div>
                      <h4 className="text-base font-medium text-ggg-gray-600 dark:text-white mb-1">{faq.question}</h4>
                      <p className="text-sm text-ggg-gray-400 dark:text-ggg-gray-300">{faq.answer}</p>
                    </div>
                    <ChevronRight className="w-5 h-5 text-ggg-gray-300 group-hover:text-ggg-purple transition-colors" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Ticket History */}
          {user && !historyLoading && closedTickets.length > 0 && (
            <div className="space-y-4 pt-4">
              <h2 className="text-xl font-medium text-ggg-gray-600 dark:text-white px-2">{t("help.history")}</h2>
              <div className="space-y-3">
                {closedTickets.map((tc) => (
                  <button 
                    key={tc.id}
                    onClick={() => openChatForTicket(tc.id)}
                    className="w-full text-left bg-white dark:bg-zinc-900 p-5 rounded-2xl border border-ggg-gray-100 dark:border-zinc-800 hover:border-ggg-gray-300 dark:hover:border-zinc-600 transition-colors flex items-center justify-between"
                  >
                    <div>
                      <h4 className="font-medium text-ggg-gray-600 dark:text-white line-clamp-1">{tc.subject}</h4>
                      <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-ggg-gray-400">
                        <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> {new Date(tc.createdAt).toLocaleDateString()}</span>
                        <span>•</span>
                        <span className="text-red-400">{t("help.ticketClosed")}</span>
                      </div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-ggg-gray-300" />
                  </button>
                ))}
              </div>
            </div>
          )}

        </div>
      </div>

      {/* Support Chat Modal */}
      {isChatOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-zinc-950 w-full max-w-md rounded-2xl shadow-xl border dark:border-zinc-800 overflow-hidden flex flex-col h-[600px] max-h-[90vh]">
            {/* Header */}
            <div className="flex items-center justify-between p-4 border-b dark:border-zinc-800 bg-ggg-gray-50 dark:bg-zinc-900 transition-colors">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-ggg-purple/20 flex items-center justify-center">
                  <MessageCircle className="w-5 h-5 text-ggg-purple" />
                </div>
                <div>
                  <h3 className="font-medium text-ggg-gray-600 dark:text-white">{t("help.chatSupport")}</h3>
                  <p className="text-xs text-ggg-gray-400 dark:text-gray-400">
                    {currentTicket
                      ? t("help.ticketStatus", {
                          id: currentTicket.id,
                          status: currentTicket.status === "closed" ? t("help.ticketStatusClosed") : t("help.ticketStatusOpen"),
                        })
                      : t("help.newTicket")}
                  </p>
                </div>
              </div>
              <button 
                onClick={() => { setIsChatOpen(false); setViewTicketId(null); }}
                className="p-2 text-ggg-gray-400 hover:text-ggg-gray-600 dark:hover:text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-4 bg-white dark:bg-zinc-950">
              {!currentTicket ? (
                <div className="h-full flex flex-col items-center justify-center pt-8">
                  <MessageCircle className="w-16 h-16 text-ggg-gray-200 dark:text-zinc-800 mb-6" />
                  <h4 className="text-lg font-medium text-ggg-gray-600 dark:text-white mb-2 text-center">{t("help.describeIssue")}</h4>
                  <p className="text-sm text-ggg-gray-400 dark:text-gray-400 text-center mb-8 max-w-xs">
                    {t("help.issueHint")}
                  </p>
                  
                  <form onSubmit={handleCreateTicket} className="w-full max-w-sm px-4">
                    <input
                      type="text"
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      placeholder={t("help.subjectPlaceholder")}
                      className="w-full px-4 py-3 bg-ggg-gray-50 dark:bg-zinc-900 border border-ggg-gray-200 dark:border-zinc-800 rounded-lg focus:outline-none focus:border-ggg-purple dark:focus:border-ggg-purple text-ggg-gray-600 dark:text-white transition-colors mb-4"
                      required
                    />
                    <button
                      type="submit"
                      disabled={createTicketMutation.isPending || !subject.trim()}
                      className="w-full bg-ggg-purple text-white py-3 rounded-lg font-medium hover:bg-ggg-purple-dark transition-colors disabled:opacity-50 flex items-center justify-center"
                    >
                      {createTicketMutation.isPending ? <Loader2 className="w-5 h-5 animate-spin" /> : t("help.send")}
                    </button>
                  </form>
                </div>
              ) : (
                <div className="flex flex-col gap-4">
                  <div className="text-center">
                    <span className="text-xs bg-ggg-gray-50 dark:bg-zinc-900 text-ggg-gray-400 dark:text-gray-500 px-3 py-1 rounded-full">
                      {t("help.ticketSubject", { subject: currentTicket.subject })}
                    </span>
                  </div>
                  
                  {messagesLoading ? (
                    <div className="flex items-center justify-center py-4">
                      <Loader2 className="w-6 h-6 animate-spin text-ggg-purple" />
                    </div>
                  ) : messages?.length === 0 ? (
                    <div className="text-center py-10 text-sm text-ggg-gray-400 dark:text-gray-500">
                      {t("help.agentConnecting")}
                    </div>
                  ) : (
                    messages?.map((msg, index) => {
                      const isMine = msg.user?.id === user?.id;
                      const msgDate = new Date(msg.createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'long' });
                      const prevMsgDate = index > 0 ? new Date(messages[index - 1].createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'long' }) : null;
                      const showDate = msgDate !== prevMsgDate;

                      return (
                        <div key={msg.id} className="flex flex-col gap-4">
                          {showDate && (
                            <div className="flex justify-center -mb-2 mt-2">
                              <span className="bg-ggg-gray-100 dark:bg-zinc-800 text-ggg-gray-500 dark:text-gray-400 text-[11px] font-medium px-3 py-1 rounded-full select-none">
                                {msgDate}
                              </span>
                            </div>
                          )}
                          <div className={`flex ${isMine ? "justify-end" : "justify-start"}`}>
                            <div
                              className={`max-w-[80%] rounded-2xl px-4 py-2 ${
                                isMine
                                  ? "bg-blue-600 text-white rounded-br-sm"
                                  : "bg-gray-100 dark:bg-zinc-800 text-ggg-gray-600 dark:text-gray-100 rounded-bl-sm"
                              }`}
                            >
                              <p className="text-sm whitespace-pre-wrap">{msg.text}</p>
                              <span className={`text-[10px] mt-1 block ${isMine ? "text-blue-200" : "text-ggg-gray-400 dark:text-gray-500"} ${isMine ? "text-right" : "text-left"}`}>
                                {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                  <div ref={messagesEndRef} />
                </div>
              )}
            </div>

            {/* Input Footer */}
            {currentTicket && currentTicket.status !== 'closed' && (
              <div className="p-4 bg-white dark:bg-zinc-950 border-t dark:border-zinc-800">
                <form onSubmit={handleSendMessage} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    placeholder={t("help.messagePlaceholder")}
                    className="flex-1 bg-ggg-gray-50 dark:bg-zinc-900 border border-ggg-gray-200 dark:border-zinc-800 rounded-full px-4 py-3 focus:outline-none focus:border-ggg-purple dark:text-white transition-colors text-sm"
                  />
                  <button
                    type="submit"
                    disabled={!newMessage.trim() || sendMessageMutation.isPending}
                    className="bg-ggg-purple text-white w-12 h-12 rounded-full flex items-center justify-center hover:bg-ggg-purple-dark transition-colors disabled:opacity-50 shrink-0"
                  >
                    <Send className="w-5 h-5 -ml-1" />
                  </button>
                </form>
              </div>
            )}
            
            {/* Closed ticket notice */}
            {currentTicket && currentTicket.status === 'closed' && (
              <div className="p-4 bg-ggg-gray-50 dark:bg-zinc-900 border-t dark:border-zinc-800 text-center">
                <p className="text-sm text-ggg-gray-500 dark:text-gray-400">{t("help.closedTicketNotice")}</p>
              </div>
            )}
          </div>
        </div>
      )}
    </Layout>
  );
}
