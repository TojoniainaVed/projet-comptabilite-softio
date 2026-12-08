import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowLeft, MessageSquare, Send } from 'lucide-react'
import { useAuth } from '@/features/auth/AuthProvider'
import { IconButton, usePopover } from '@/components/TopBarUi'
import {
  getContacts,
  getConversation,
  sendMessage,
  type Contact,
  type Message,
} from './messagesApi'

const CONTACTS_REFRESH_MS = 15_000 // liste + badge, même panneau fermé
const CHAT_REFRESH_MS = 4_000 // conversation ouverte

const time = (iso: string) =>
  new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })

export function MessagesMenu() {
  const { user } = useAuth()
  const { open, setOpen, ref } = usePopover()
  const [contacts, setContacts] = useState<Contact[]>([])
  const [active, setActive] = useState<Contact | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const lastId = useRef(0)
  const listRef = useRef<HTMLDivElement>(null)

  const totalUnread = contacts.reduce((sum, c) => sum + c.unread, 0)

  const loadContacts = useCallback(async () => {
    try {
      setContacts(await getContacts())
    } catch {
      /* silencieux : le prochain rafraîchissement réessaiera */
    }
  }, [])

  // Liste des collègues + badge : rafraîchis régulièrement, même panneau fermé.
  useEffect(() => {
    void loadContacts()
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') void loadContacts()
    }, CONTACTS_REFRESH_MS)
    return () => clearInterval(timer)
  }, [loadContacts])

  // Conversation ouverte : charge tout, puis ne demande que les nouveaux messages.
  useEffect(() => {
    if (!open || !active) return
    let stopped = false
    lastId.current = 0
    setMessages([])
    setError(null)

    const tick = async () => {
      try {
        const fresh = await getConversation(active.id, lastId.current || undefined)
        if (stopped) return
        setError(null)
        if (fresh.length === 0) return
        lastId.current = fresh[fresh.length - 1].id
        setMessages((prev) => {
          const known = new Set(prev.map((m) => m.id))
          return [...prev, ...fresh.filter((m) => !known.has(m.id))]
        })
        void loadContacts() // met à jour le badge : les messages lus sont retirés du compteur
      } catch {
        if (!stopped) setError('Impossible de charger la conversation.')
      }
    }

    void tick()
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') void tick()
    }, CHAT_REFRESH_MS)
    return () => {
      stopped = true
      clearInterval(timer)
    }
  }, [open, active, loadContacts])

  // Fait défiler vers le dernier message.
  useEffect(() => {
    const el = listRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [messages.length, active])

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const body = draft.trim()
    if (!body || !active || sending) return
    setSending(true)
    try {
      const sent = await sendMessage(active.id, body)
      setDraft('')
      setError(null)
      // lastId n'est volontairement pas modifié : le prochain rafraîchissement
      // récupère aussi un éventuel message reçu entre-temps (doublons filtrés).
      setMessages((prev) => (prev.some((m) => m.id === sent.id) ? prev : [...prev, sent]))
    } catch {
      setError("Le message n'a pas pu être envoyé. Réessayez.")
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="tb-pop" ref={ref}>
      <IconButton
        label="Messages"
        badge={totalUnread}
        active={open}
        onClick={() => {
          setOpen(!open)
          if (!open) void loadContacts()
        }}
      >
        <MessageSquare size={18} />
      </IconButton>

      {open && (
        <div className="tb-panel" role="dialog" aria-label="Messages">
          {!active ? (
            <>
              <div className="tb-panel-head">
                <strong>Messages</strong>
              </div>
              <ul className="tb-list">
                {contacts.length === 0 && (
                  <li className="tb-empty">Aucun collègue dans votre entreprise pour le moment.</li>
                )}
                {contacts.map((c) => (
                  <li key={c.id}>
                    <button type="button" className="tb-contact" onClick={() => setActive(c)}>
                      <span className="tb-avatar sm">{c.name[0]?.toUpperCase()}</span>
                      <span className="grow">
                        <p>{c.name}</p>
                        <small>
                          {c.last_message
                            ? `${c.last_message.mine ? 'Vous : ' : ''}${c.last_message.body}`
                            : (c.role ?? 'Aucun message')}
                        </small>
                      </span>
                      {c.unread > 0 && <span className="tb-count">{c.unread}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <div className="tb-chat">
              <div className="tb-panel-head">
                <button
                  type="button"
                  className="tb-back"
                  aria-label="Retour à la liste"
                  onClick={() => {
                    setActive(null)
                    void loadContacts()
                  }}
                >
                  <ArrowLeft size={16} />
                </button>
                <span className="tb-chat-title">
                  <strong>{active.name}</strong>
                  {active.role && <small>{active.role}</small>}
                </span>
              </div>

              <div className="tb-messages" ref={listRef} aria-live="polite">
                {messages.length === 0 && !error && (
                  <p className="tb-empty">Aucun message. Écrivez le premier.</p>
                )}
                {messages.map((m) => (
                  <div key={m.id} className={`tb-bubble ${m.sender_id === user?.id ? 'mine' : ''}`}>
                    <p>{m.body}</p>
                    <small>{time(m.created_at)}</small>
                  </div>
                ))}
              </div>

              {error && (
                <p className="tb-error" role="alert">
                  {error}
                </p>
              )}

              <form className="tb-compose" onSubmit={onSubmit}>
                <input
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Écrire un message"
                  maxLength={2000}
                  aria-label={`Message pour ${active.name}`}
                />
                <button type="submit" disabled={sending || !draft.trim()} aria-label="Envoyer">
                  <Send size={16} />
                </button>
              </form>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
