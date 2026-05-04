import { apiClient } from "./axios";

export interface Ticket {
  id: number;
  clientId: number;
  subject: string;
  status: string;
  assignedToId?: number;
  createdAt: string;
}

export interface Message {
  id: number;
  user: {
    id: number;
    publicName?: string;
  };
  text: string;
  createdAt: string;
}

export const getMyTicket = async (): Promise<Ticket | null> => {
  try {
    const res = await apiClient.get("/support/tickets/my");
    return res.data;
  } catch (err: any) {
    if (err.response?.status === 404) return null;
    throw err;
  }
};

export const createTicket = async (subject: string): Promise<Ticket> => {
  const res = await apiClient.post("/support/tickets", { subject });
  return res.data;
};

export const getMessages = async (ticketId: number): Promise<Message[]> => {
  const res = await apiClient.get(`/support/tickets/${ticketId}/messages`);
  return res.data;
};

export const getTicketHistory = async (): Promise<Ticket[]> => {
  const res = await apiClient.get("/support/tickets/history");
  return res.data;
};

export const sendMessage = async (params: {
  ticketId: number;
  text: string;
}): Promise<Message> => {
  const res = await apiClient.post(
    `/support/tickets/${params.ticketId}/messages`,
    { text: params.text },
  );
  return res.data;
};
