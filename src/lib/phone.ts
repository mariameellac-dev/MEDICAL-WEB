/**
 * Numéros ivoiriens : +225 suivi de 10 chiffres (ex. +225 07 58 30 87 81).
 * Accepte « 0758308781 », « 07 58 30 87 81 », « +2250758308781 », « 002250758308781 ».
 */
export function normalizeCiPhone(input: string): string | null {
  let d = input.replace(/[^\d+]/g, "");
  if (d.startsWith("00")) d = "+" + d.slice(2);
  if (d.startsWith("+225")) d = d.slice(4);
  else if (d.startsWith("225") && d.length === 13) d = d.slice(3);
  if (!/^\d{10}$/.test(d)) return null;
  if (!/^(01|05|07|21|25|27)/.test(d)) return null;
  return `+225${d}`;
}

export function formatCiPhone(e164: string) {
  const d = e164.replace(/^\+225/, "");
  if (d.length !== 10) return e164;
  return `+225 ${d.replace(/(\d{2})(?=\d)/g, "$1 ").trim()}`;
}
