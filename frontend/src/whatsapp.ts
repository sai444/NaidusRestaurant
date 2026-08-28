export function whatsappHref(raw: string, text = "") {
  const digits = (raw || "").replace(/\D/g, "");
  if (digits.length < 10) return "";
  const num = digits.length === 10 ? `91${digits}` : digits.replace(/^0+/, "");
  const query = text ? `?text=${encodeURIComponent(text)}` : "";
  return `https://wa.me/${num}${query}`;
}

export function rememberOrder(id: number) {
  const key = "naidus-track";
  try {
    const ids: number[] = JSON.parse(localStorage.getItem(key) || "[]");
    localStorage.setItem(key, JSON.stringify([id, ...ids.filter((x) => x !== id)].slice(0, 20)));
  } catch {
    localStorage.setItem(key, JSON.stringify([id]));
  }
}
