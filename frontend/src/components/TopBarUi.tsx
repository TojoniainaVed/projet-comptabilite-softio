import { useEffect, useRef, useState, type ReactNode } from "react";

/* Ouverture/fermeture d'un panneau flottant : clic extérieur et Échap le ferment. */
export function usePopover() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) =>
      ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  return { open, setOpen, ref };
}

/* Bouton rond de la barre, avec pastille rouge optionnelle. */
export function IconButton({ label, badge = 0, onClick, active = false, children }: {
  label: string; badge?: number; onClick?: () => void; active?: boolean; children: ReactNode;
}) {
  return (
    <button
      type="button"
      className={`tb-icon ${active ? "is-active" : ""}`}
      aria-label={label}
      title={label}
      aria-expanded={active}
      onClick={onClick}
    >
      {children}
      {badge > 0 && <span className="tb-badge">{badge > 9 ? "9+" : badge}</span>}
    </button>
  );
}
