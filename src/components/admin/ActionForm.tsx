"use client";

import { createContext, useActionState, useContext, useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import type { ActionState } from "@/app/admin/actions/types";
import { IcCheck, IcX } from "./icons";

// ------------------------------------------------------------------ Toasts
type Toast = { id: number; kind: "ok" | "error"; text: string };

export function toast(kind: Toast["kind"], text: string) {
  window.dispatchEvent(new CustomEvent("admin-toast", { detail: { kind, text } }));
}

/** Zone d'affichage des notifications de succès / d'erreur (montée une fois dans le layout). */
export function Toaster() {
  const [list, setList] = useState<Toast[]>([]);
  useEffect(() => {
    let n = 0;
    const on = (e: Event) => {
      const { kind, text } = (e as CustomEvent<Omit<Toast, "id">>).detail;
      const id = ++n;
      setList((l) => [...l.slice(-3), { id, kind, text }]);
      setTimeout(() => setList((l) => l.filter((t) => t.id !== id)), kind === "error" ? 7000 : 4000);
    };
    window.addEventListener("admin-toast", on);
    return () => window.removeEventListener("admin-toast", on);
  }, []);
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-4 z-[100] flex flex-col items-center gap-2 px-4 sm:items-end sm:pr-6">
      {list.map((t) => (
        <div
          key={t.id}
          role={t.kind === "error" ? "alert" : "status"}
          className={`toast-in pointer-events-auto flex max-w-md items-start gap-2.5 rounded-xl border px-4 py-3 text-sm shadow-lg ${
            t.kind === "ok" ? "border-mint-200 bg-white text-mint-700" : "border-red-200 bg-white text-red-800"
          }`}
        >
          <span className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full ${t.kind === "ok" ? "bg-mint-100" : "bg-red-100"}`}>
            {t.kind === "ok" ? <IcCheck size={13} /> : <IcX size={13} />}
          </span>
          <span className="text-ink">{t.text}</span>
        </div>
      ))}
    </div>
  );
}

// ------------------------------------------------------------------ Modale
const ModalCtx = createContext<{ close: () => void } | null>(null);
export const useModal = () => useContext(ModalCtx);

/**
 * Fenêtre modale (dialog natif : focus piégé, Échap, fond inerte).
 * Le formulaire ActionForm qu'elle contient la ferme automatiquement en cas de succès.
 */
export function Modal({
  trigger,
  triggerClassName = "btn-primary btn-sm",
  triggerLabel,
  title,
  description,
  size = "md",
  children,
  defaultOpen,
  open: controlled,
  onClose,
}: {
  /** null = modale pilotée par open/onClose (ouverte depuis un menu). */
  trigger: React.ReactNode;
  triggerClassName?: string;
  triggerLabel?: string;
  title: string;
  description?: string;
  size?: "sm" | "md" | "lg" | "xl";
  children: React.ReactNode;
  defaultOpen?: boolean;
  open?: boolean;
  onClose?: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [inner, setInner] = useState(!!defaultOpen);
  const open = controlled ?? inner;
  const setOpen = (v: boolean) => {
    if (controlled === undefined) setInner(v);
    if (!v) onClose?.();
  };
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  const w = { sm: "sm:w-[min(28rem,calc(100vw-2rem))]", md: "sm:w-[min(36rem,calc(100vw-2rem))]", lg: "sm:w-[min(48rem,calc(100vw-2rem))]", xl: "sm:w-[min(64rem,calc(100vw-2rem))]" }[size];
  return (
    <>
      {trigger !== null && (
        <button type="button" className={triggerClassName} onClick={() => setOpen(true)} aria-label={triggerLabel}>
          {trigger}
        </button>
      )}
      <dialog
        ref={ref}
        onClose={() => open && setOpen(false)}
        onClick={(e) => e.target === e.currentTarget && setOpen(false)}
        aria-label={title}
        className={`admin-modal m-0 h-dvh max-h-none w-full max-w-none bg-transparent p-0 sm:m-auto sm:h-fit sm:max-h-[calc(100dvh-2rem)] ${w}`}
      >
        {open && (
          <ModalCtx.Provider value={{ close: () => setOpen(false) }}>
            <div className="admin-ui flex h-full max-h-[inherit] flex-col overflow-hidden bg-white text-left whitespace-normal shadow-2xl sm:rounded-2xl">
              <header className="flex shrink-0 items-start justify-between gap-4 border-b border-line px-5 py-4">
                <div className="min-w-0">
                  <h2 className="text-lg font-bold text-ink">{title}</h2>
                  {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
                </div>
                <button type="button" onClick={() => setOpen(false)} aria-label="Fermer" className="flex size-9 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-med-50 hover:text-ink">
                  <IcX />
                </button>
              </header>
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5">{children}</div>
            </div>
          </ModalCtx.Provider>
        )}
      </dialog>
    </>
  );
}

// ------------------------------------------------------------------ Confirmation
function ConfirmDialog({ text, danger, onCancel, onConfirm }: { text: string; danger?: boolean; onCancel: () => void; onConfirm: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
      className="admin-modal m-auto w-[min(26rem,calc(100vw-2rem))] rounded-2xl bg-white p-0 shadow-2xl"
    >
      <div className="admin-ui p-6">
        <h2 className="text-lg font-bold text-ink">Confirmer l&apos;action</h2>
        <p className="mt-2 text-sm text-muted">{text}</p>
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" className="btn-outline btn-sm" onClick={onCancel} autoFocus>
            Annuler
          </button>
          <button type="button" className={`btn btn-sm ${danger ? "bg-red-600 text-white hover:bg-red-700" : "bg-med-600 text-white hover:bg-med-700"}`} onClick={onConfirm}>
            Confirmer
          </button>
        </div>
      </div>
    </dialog>
  );
}

// ------------------------------------------------------------------ Formulaire relié à une Server Action
/** Formulaire relié à une Server Action renvoyant { ok?, error? } : toast, confirmation optionnelle, fermeture de la modale. */
export function ActionForm({
  action,
  children,
  className,
  resetOnSuccess,
  confirm,
  danger,
  inline,
  onSuccess,
}: {
  action: (prev: ActionState, form: FormData) => Promise<ActionState>;
  children: React.ReactNode;
  className?: string;
  resetOnSuccess?: boolean;
  /** Texte de confirmation : une fenêtre de confirmation s'ouvre avant l'envoi. */
  confirm?: string;
  danger?: boolean;
  /** Affiche aussi l'erreur dans le formulaire (en plus du toast). */
  inline?: boolean;
  onSuccess?: () => void;
}) {
  const [state, formAction] = useActionState(action, {});
  const ref = useRef<HTMLFormElement>(null);
  const modal = useModal();
  const [asking, setAsking] = useState<HTMLElement | null | false>(false);
  const confirmed = useRef(false);
  const last = useRef<ActionState>({});

  useEffect(() => {
    if (state === last.current) return;
    last.current = state;
    if (state.ok) {
      toast("ok", state.ok);
      if (resetOnSuccess) ref.current?.reset();
      onSuccess?.();
      modal?.close();
    } else if (state.error) {
      toast("error", state.error);
    }
  }, [state, resetOnSuccess, modal, onSuccess]);

  return (
    <form
      ref={ref}
      action={formAction}
      className={className}
      onSubmit={(e) => {
        if (confirm && !confirmed.current) {
          e.preventDefault();
          setAsking(((e.nativeEvent as SubmitEvent).submitter as HTMLElement) ?? null);
          return;
        }
        confirmed.current = false;
      }}
    >
      {(inline ?? true) && state.error && (
        <p role="alert" className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">
          {state.error}
        </p>
      )}
      {children}
      {asking !== false && confirm && (
        <ConfirmDialog
          text={confirm}
          danger={danger}
          onCancel={() => setAsking(false)}
          onConfirm={() => {
            const submitter = asking;
            setAsking(false);
            confirmed.current = true;
            ref.current?.requestSubmit(submitter instanceof HTMLButtonElement ? submitter : undefined);
          }}
        />
      )}
    </form>
  );
}

export function SubmitButton({ children, className = "btn-primary", pendingText = "Enregistrement…", name, value }: { children: React.ReactNode; className?: string; pendingText?: string; name?: string; value?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending} name={name} value={value}>
      {pending ? pendingText : children}
    </button>
  );
}

// ------------------------------------------------------------------ Menu d'actions (⋯)
/** Menu déroulant positionné en « fixed » pour ne pas être coupé par le défilement horizontal des tableaux. */
export function RowMenu({ label = "Actions", children, icon }: { label?: string; children: React.ReactNode; icon: React.ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);
  const [pos, setPos] = useState<{ top: number; right: number } | null>(null);
  useEffect(() => {
    const close = (e: Event) => {
      if (!ref.current?.open) return;
      if (e.type === "click" && ref.current.contains(e.target as Node)) return;
      ref.current.open = false;
    };
    document.addEventListener("click", close);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("click", close);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, []);
  return (
    <details
      ref={ref}
      className="relative inline-block text-left"
      onToggle={(e) => {
        const d = e.currentTarget;
        if (!d.open) return;
        const r = d.querySelector("summary")!.getBoundingClientRect();
        const below = window.innerHeight - r.bottom > 280;
        setPos({ top: below ? r.bottom + 4 : Math.max(8, r.top - 284), right: Math.max(8, window.innerWidth - r.right) });
      }}
    >
      <summary aria-label={label} className="flex size-9 cursor-pointer list-none items-center justify-center rounded-lg text-muted hover:bg-med-50 hover:text-ink [&::-webkit-details-marker]:hidden">
        {icon}
      </summary>
      <div style={pos ? { position: "fixed", top: pos.top, right: pos.right } : undefined} className="z-50 w-56 rounded-xl border border-line bg-white p-1.5 text-sm shadow-lg">
        {children}
      </div>
    </details>
  );
}
