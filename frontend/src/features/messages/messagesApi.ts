import { api } from '@/lib/api-client'

export interface Contact {
  id: number
  name: string
  role: string | null
  unread: number
  last_message: { body: string; created_at: string; mine: boolean } | null
}

export interface Message {
  id: number
  sender_id: number
  recipient_id: number
  body: string
  created_at: string
  read_at: string | null
}

export function getContacts(): Promise<Contact[]> {
  return api.get<Contact[]>('/messages/contacts')
}

/** Sans `after` : les 100 derniers messages. Avec `after` : seulement les nouveaux. */
export function getConversation(userId: number, after?: number): Promise<Message[]> {
  return api.get<Message[]>(`/messages/with/${userId}`, { after })
}

export function sendMessage(userId: number, body: string): Promise<Message> {
  return api.post<Message>(`/messages/with/${userId}`, { body })
}