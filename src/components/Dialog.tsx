import { type ReactNode, useEffect, useRef } from "react";

type Props = { title: string; meta: string; body: string; actions?: ReactNode; onClose: () => void };

export function Dialog({ title, meta, body, actions, onClose }: Props) {
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    close.current?.focus();
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div
      className="dialog"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="card">
        <div className="head">
          <h2>{title}</h2>
          <button ref={close} className="text-button" aria-label="Close" onClick={onClose}>
            ✕
          </button>
        </div>
        <div className="small">{meta}</div>
        <p>{body}</p>
        {actions && <div className="actions">{actions}</div>}
      </div>
    </div>
  );
}
