import { useState } from 'react'
import {
  Bell,
  HelpCircle,
  Palette,
  User,
  Settings,
  LogOut,
  AlertTriangle,
  CheckCheck,
} from 'lucide-react'
import { IconButton, usePopover } from './TopBarUi'
import { MessagesMenu } from '@/features/messages/MessagesMenu'
import './TopBar.css'
import { useNavigate } from 'react-router-dom'

type Notif = { id: number; type: 'alerte' | 'info'; text: string; time: string; read: boolean }

/* ---------- Données de démonstration (à remplacer par votre API) ---------- */
const DEMO_NOTIFS: Notif[] = [
  {
    id: 1,
    type: 'alerte',
    text: 'Facture INV/2026/00001 : échéance dépassée',
    time: 'il y a 5 min',
    read: false,
  },
  {
    id: 2,
    type: 'info',
    text: 'Nouvelle facture fournisseur à valider',
    time: 'il y a 1 h',
    read: false,
  },
  { id: 3, type: 'info', text: 'Clôture mensuelle : novembre terminé', time: 'hier', read: true },
]

/* ---------- Notifications & alertes ---------- */
function Notifications({ items, onReadAll }: { items: Notif[]; onReadAll: () => void }) {
  const { open, setOpen, ref } = usePopover()
  const [tab, setTab] = useState<'toutes' | 'alertes'>('toutes')
  const unread = items.filter((n) => !n.read).length
  const shown = tab === 'alertes' ? items.filter((n) => n.type === 'alerte') : items

  return (
    <div className="tb-pop" ref={ref}>
      <IconButton
        label="Notifications et alertes"
        badge={unread}
        active={open}
        onClick={() => setOpen(!open)}
      >
        <Bell size={18} />
      </IconButton>
      {open && (
        <div className="tb-panel" role="dialog" aria-label="Notifications">
          <div className="tb-panel-head">
            <strong>Notifications</strong>
            <button className="tb-link" onClick={onReadAll}>
              <CheckCheck size={14} /> Tout marquer comme lu
            </button>
          </div>
          <div className="tb-tabs">
            {(['toutes', 'alertes'] as const).map((t) => (
              <button key={t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>
                {t === 'toutes' ? 'Toutes' : 'Alertes'}
              </button>
            ))}
          </div>
          <ul className="tb-list">
            {shown.length === 0 && (
              <li className="tb-empty">Aucune notification pour le moment.</li>
            )}
            {shown.map((n) => (
              <li key={n.id} className={n.read ? '' : 'unread'}>
                <span className={`tb-dot ${n.type}`}>
                  {n.type === 'alerte' ? <AlertTriangle size={14} /> : <Bell size={14} />}
                </span>
                <div>
                  <p>{n.text}</p>
                  <small>{n.time}</small>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

/* ---------- Profil ---------- */
function Profile({
  user,
  onNavigate,
  onLogout,
}: {
  user: { name: string; role: string }
  onNavigate: (p: string) => void
  onLogout: () => void
}) {
  const { open, setOpen, ref } = usePopover()
  return (
    <div className="tb-pop" ref={ref}>
      <button
        type="button"
        className="tb-avatar"
        aria-label="Mon profil"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {user.name[0].toUpperCase()}
      </button>
      {open && (
        <div className="tb-panel narrow" role="menu">
          <div className="tb-panel-head col">
            <strong>{user.name}</strong>
            <small>{user.role}</small>
          </div>
          <button role="menuitem" className="tb-item" onClick={() => onNavigate('/admin')}>
            <User size={15} /> Mon profil
          </button>
          <button role="menuitem" className="tb-item" onClick={() => onNavigate('/settings')}>
            <Settings size={15} /> Paramètres
          </button>
          <button role="menuitem" className="tb-item danger" onClick={onLogout}>
            <LogOut size={15} /> Se déconnecter
          </button>
        </div>
      )}
    </div>
  )
}

/* ---------- Barre complète ---------- */
type TopBarProps = {
  user?: { name: string; role: string }
  notifications?: Notif[]
  onCustomize?: () => void
  onHelp?: () => void
  onNavigate?: (path: string) => void
  onLogout?: () => void
}

export function TopBar({
  user = { name: 'Utilisateur', role: '' },
  notifications = DEMO_NOTIFS,
  onCustomize = () => {},
  onHelp,
  onNavigate,
  onLogout = () => {},
}: TopBarProps) {
  const navigate = useNavigate()
  const go = onNavigate ?? ((path: string) => navigate(path))
  const [notifs, setNotifs] = useState(notifications)
  return (
    <header className="tb">
      <button type="button" className="tb-customize" onClick={onCustomize}>
        <Palette size={15} /> Personnaliser
      </button>
      <span className="tb-sep" />
      <MessagesMenu />
      <Notifications
        items={notifs}
        onReadAll={() => setNotifs(notifs.map((n) => ({ ...n, read: true })))}
      />
      <IconButton label="Aide" onClick={onHelp ?? (() => navigate('/help'))}>
        <HelpCircle size={18} />
      </IconButton>
      <Profile user={user} onNavigate={go} onLogout={onLogout} />
    </header>
  )
}

export default TopBar