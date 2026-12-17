"use client";

import { useRef, useState } from "react";
import { SimpleMarkdown } from "@/components/site/ui";

type Tool = { label: string; title: string; run: (sel: string) => { text: string; block?: boolean } };

const TOOLS: Tool[] = [
  { label: "Intertitre", title: "Intertitre (##)", run: (s) => ({ text: `## ${s || "Intertitre"}`, block: true }) },
  { label: "G", title: "Gras", run: (s) => ({ text: `**${s || "texte en gras"}**` }) },
  { label: "I", title: "Italique", run: (s) => ({ text: `*${s || "texte en italique"}*` }) },
  { label: "• Liste", title: "Liste à puces", run: (s) => ({ text: (s || "Élément").split("\n").map((l) => `- ${l.replace(/^- /, "")}`).join("\n"), block: true }) },
];

/** Éditeur simple : barre d'outils (intertitre, gras, italique, liste) et aperçu fidèle au rendu du site. */
export function RichTextarea({ name, defaultValue = "", rows = 16, id }: { name: string; defaultValue?: string; rows?: number; id: string }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [value, setValue] = useState(defaultValue);
  const [preview, setPreview] = useState(false);

  function apply(t: Tool) {
    const el = ref.current;
    if (!el) return;
    const { selectionStart: a, selectionEnd: b } = el;
    const sel = value.slice(a, b);
    const r = t.run(sel);
    let before = value.slice(0, a);
    let after = value.slice(b);
    if (r.block) {
      if (before && !before.endsWith("\n\n")) before += before.endsWith("\n") ? "\n" : "\n\n";
      if (after && !after.startsWith("\n\n")) after = (after.startsWith("\n") ? "\n" : "\n\n") + after;
    }
    const next = before + r.text + after;
    setValue(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(before.length, before.length + r.text.length);
    });
  }

  const words = value.trim() ? value.trim().split(/\s+/).length : 0;
  return (
    <div className="overflow-hidden rounded-xl border border-line focus-within:border-med-400 focus-within:ring-2 focus-within:ring-med-100">
      <div className="flex flex-wrap items-center gap-1 border-b border-line bg-med-50/50 px-2 py-1.5">
        {TOOLS.map((t) => (
          <button key={t.title} type="button" title={t.title} aria-label={t.title} disabled={preview} onClick={() => apply(t)} className={`min-h-8 rounded-md px-2.5 text-sm hover:bg-white disabled:opacity-40 ${t.label === "G" ? "font-bold" : t.label === "I" ? "italic" : "font-semibold"}`}>
            {t.label}
          </button>
        ))}
        <span className="ml-auto flex items-center gap-1 text-sm">
          <span className="mr-2 text-xs text-muted">{words} mots</span>
          <button type="button" onClick={() => setPreview(false)} aria-pressed={!preview} className={`min-h-8 rounded-md px-2.5 font-semibold ${!preview ? "bg-white text-med-700 shadow-sm" : "text-muted"}`}>Écrire</button>
          <button type="button" onClick={() => setPreview(true)} aria-pressed={preview} className={`min-h-8 rounded-md px-2.5 font-semibold ${preview ? "bg-white text-med-700 shadow-sm" : "text-muted"}`}>Aperçu</button>
        </span>
      </div>
      <textarea
        ref={ref}
        id={id}
        name={name}
        rows={rows}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        className={`block w-full resize-y border-0 px-4 py-3 text-[15px] leading-relaxed outline-none ${preview ? "hidden" : ""}`}
      />
      {preview && (
        <div className="max-h-[32rem] min-h-[16rem] overflow-y-auto bg-white px-5 py-4">
          {value.trim() ? <SimpleMarkdown text={value} /> : <p className="text-muted">Rien à afficher.</p>}
        </div>
      )}
    </div>
  );
}
