"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { MenuIcon, PhoneIcon, XIcon } from "@/components/icons";
import { t } from "@/i18n";

export function MobileMenu({ items, phone }: { items: { href: string; label: string }[]; phone: string }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const btn = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        btn.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <div className="lg:hidden">
      <button
        ref={btn}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls="mobile-nav"
        className="flex size-11 items-center justify-center rounded-full text-royal-700 hover:bg-royal-50"
      >
        {open ? <XIcon size={24} /> : <MenuIcon size={24} />}
        <span className="sr-only">{open ? t.common.close : t.common.menu}</span>
      </button>
      {/* Rendu dans <body> : l'en-tête a un backdrop-filter, qui ferait de lui le repère
          des éléments « fixed » (panneau de hauteur nulle sur iPhone / Safari). */}
      {open && createPortal(
        <div id="mobile-nav" className="fixed inset-x-0 top-20 bottom-0 z-[60] overflow-y-auto overscroll-contain bg-white shadow-[0_-1px_0_var(--color-line)] sm:top-[7.25rem] lg:hidden">
          <nav aria-label="Navigation mobile" className="container-page py-4">
            <ul className="divide-y divide-line">
              {items.map((it) => {
                const active = it.href === "/" ? path === "/" : path.startsWith(it.href);
                return (
                  <li key={it.href}>
                    <Link
                      href={it.href}
                      aria-current={active ? "page" : undefined}
                      onClick={() => setOpen(false)}
                      className={`flex min-h-14 items-center text-lg font-semibold ${active ? "text-brand-700" : "text-royal-900"}`}
                    >
                      {it.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
            <div className="mt-6 grid gap-3">
              <Link href="/rendez-vous" onClick={() => setOpen(false)} className="btn-primary w-full">
                {t.cta.book}
              </Link>
              <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} className="btn-outline w-full">
                <PhoneIcon size={18} /> {phone}
              </a>
            </div>
          </nav>
        </div>,
        document.body
      )}
    </div>
  );
}
