/**
 * Formatowanie i normalizacja składników (polska odmiana jednostek, ułamki, skalowanie porcji).
 */
const UNIT_FORMS = {
  'g': ['g', 'g', 'g'],
  'kg': ['kg', 'kg', 'kg'],
  'ml': ['ml', 'ml', 'ml'],
  'l': ['l', 'l', 'l'],
  'szt.': ['szt.', 'szt.', 'szt.'],
  'ząbek': ['ząbek', 'ząbki', 'ząbków'],
  'łyżka': ['łyżka', 'łyżki', 'łyżek'],
  'łyżeczka': ['łyżeczka', 'łyżeczki', 'łyżeczek'],
  'szczypta': ['szczypta', 'szczypty', 'szczypt'],
  'garść': ['garść', 'garści', 'garści'],
  'plaster': ['plaster', 'plastry', 'plastrów'],
  'puszka': ['puszka', 'puszki', 'puszek'],
  'opak.': ['opak.', 'opak.', 'opak.'],
  'szkl.': ['szkl.', 'szkl.', 'szkl.'],
  'kromka': ['kromka', 'kromki', 'kromek'],
  'liść': ['liść', 'liście', 'liści'],
  'gałązka': ['gałązka', 'gałązki', 'gałązek'],
  'kostka': ['kostka', 'kostki', 'kostek'],
  'słoik': ['słoik', 'słoiki', 'słoików'],
  'pęczek': ['pęczek', 'pęczki', 'pęczków'],
};

const UNIT_ALIASES = {
  g: 'g',
  kg: 'kg',
  ml: 'ml',
  l: 'l',
  szt: 'szt.',
  'szt.': 'szt.',
  sztuka: 'szt.',
  sztuki: 'szt.',
  sztuk: 'szt.',
  łyżka: 'łyżka',
  łyżki: 'łyżka',
  łyżek: 'łyżka',
  lyzka: 'łyżka',
  lyzki: 'łyżka',
  lyzek: 'łyżka',
  łyżeczka: 'łyżeczka',
  łyżeczki: 'łyżeczka',
  łyżeczek: 'łyżeczka',
  lyzeczka: 'łyżeczka',
  lyzeczki: 'łyżeczka',
  lyzeczek: 'łyżeczka',
  szczypta: 'szczypta',
  szczypty: 'szczypta',
  szczypt: 'szczypta',
  ząbek: 'ząbek',
  ząbki: 'ząbek',
  ząbków: 'ząbek',
  zabek: 'ząbek',
  zabki: 'ząbek',
  zabkow: 'ząbek',
  garść: 'garść',
  garści: 'garść',
  garsc: 'garść',
  garsci: 'garść',
  plaster: 'plaster',
  plastry: 'plaster',
  plastrów: 'plaster',
  plastrow: 'plaster',
  puszka: 'puszka',
  puszki: 'puszka',
  puszek: 'puszka',
  'opak.': 'opak.',
  opak: 'opak.',
  opakowanie: 'opak.',
  opakowania: 'opak.',
  opakowań: 'opak.',
  opakowan: 'opak.',
  'szkl.': 'szkl.',
  szkl: 'szkl.',
  szklanka: 'szkl.',
  szklanki: 'szkl.',
  szklanek: 'szkl.',
  kromka: 'kromka',
  kromki: 'kromka',
  kromek: 'kromka',
  liść: 'liść',
  liście: 'liść',
  liści: 'liść',
  lisc: 'liść',
  liscie: 'liść',
  lisci: 'liść',
  gałązka: 'gałązka',
  gałązki: 'gałązka',
  gałązek: 'gałązka',
  galazka: 'gałązka',
  galazki: 'gałązka',
  galazek: 'gałązka',
  kostka: 'kostka',
  kostki: 'kostka',
  kostek: 'kostka',
  słoik: 'słoik',
  słoiki: 'słoik',
  słoików: 'słoik',
  sloik: 'słoik',
  sloiki: 'słoik',
  sloikow: 'słoik',
  pęczek: 'pęczek',
  pęczki: 'pęczek',
  pęczków: 'pęczek',
  peczek: 'pęczek',
  peczki: 'pęczek',
  peczkow: 'pęczek',
};

export const KNOWN_UNITS = [...new Set(Object.values(UNIT_ALIASES))];

export function roundAmount(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

export function formatAmount(value) {
  if (value == null || value === '' || Number.isNaN(Number(value))) return '';
  const rounded = roundAmount(value);
  if (Number.isInteger(rounded)) return String(rounded);
  return String(rounded).replace('.', ',');
}

export function pluralIndex(amount) {
  if (amount == null || Number.isNaN(Number(amount))) return 2;
  const n = Math.abs(Number(amount));
  if (Math.abs(n - 1) < 1e-9) return 0;
  if (Math.abs(n - Math.round(n)) > 1e-9) return 1;
  const integer = Math.round(n);
  const mod10 = integer % 10;
  const mod100 = integer % 100;
  if (mod10 >= 2 && mod10 <= 4 && !(mod100 >= 12 && mod100 <= 14)) return 1;
  return 2;
}

export function formatUnit(unit, amount) {
  if (!unit) return '';
  const forms = UNIT_FORMS[unit];
  if (!forms) return unit;
  return forms[pluralIndex(amount)] ?? unit;
}

export function formatQuantity(ingredient) {
  if (!ingredient) return '';
  const amount = ingredient.amount;
  const unit = ingredient.unit ? formatUnit(ingredient.unit, amount) : '';
  const amountText = amount == null ? '' : formatAmount(amount);
  return [amountText, unit].filter(Boolean).join(' ');
}

export function formatIngredient(ingredient) {
  return [formatQuantity(ingredient), ingredient.name].filter(Boolean).join(' ');
}

export function scaleIngredient(ingredient, factor) {
  return {
    ...ingredient,
    amount: ingredient.amount == null ? null : roundAmount(ingredient.amount * factor),
  };
}

export function formatMinutes(minutes) {
  const value = Number(minutes) || 0;
  if (value < 60) return `${value} min`;
  const hours = Math.floor(value / 60);
  const rest = value % 60;
  if (!rest) return `${hours} godz.`;
  return `${hours} godz. ${rest} min`;
}

/** Polska liczba mnoga: 1 przepis, 2 przepisy, 5 przepisów. */
export function pluralPl(count, one, few, many) {
  const n = Math.abs(Number(count) || 0);
  if (n === 1) return one;
  if (Math.abs(n - Math.round(n)) > 1e-9) return few;
  const integer = Math.round(n);
  const mod10 = integer % 10;
  const mod100 = integer % 100;
  if (mod10 >= 2 && mod10 <= 4 && !(mod100 >= 12 && mod100 <= 14)) return few;
  return many;
}

/** Klucz do łączenia składników: bez polskich znaków, małymi literami. */
export function foldText(text) {
  return String(text ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ł/g, 'l')
    .replace(/Ł/g, 'L')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function cleanIngredientName(name) {
  const cleaned = String(name ?? '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return '';
  return cleaned.charAt(0).toLowerCase() + cleaned.slice(1);
}

export function canonicalKey(name) {
  return foldText(name);
}

export function makeIngredientKey(ingredient) {
  const name = canonicalKey(ingredient.key || ingredient.name);
  const unit = ingredient.unit || '';
  return `${name}|${foldText(unit)}`;
}

function parseAmountToken(token) {
  const normalized = token.replace(',', '.');
  if (normalized.includes('/')) {
    const [a, b] = normalized.split('/').map(Number);
    if (!b) return NaN;
    return a / b;
  }
  return Number(normalized);
}

/**
 * Parsuje linię składnika wpisaną przez użytkownika, np.:
 * "500 g mąki pszennej", "2 łyżki oliwy", "1/2 szkl. mleka", "sól do smaku".
 */
export function parseIngredientLine(line) {
  const cleaned = String(line ?? '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return null;
  const match = cleaned.match(/^([0-9]+(?:[.,][0-9]+)?|[0-9]+\/[0-9]+)\s*(.*)$/);
  if (!match) {
    const name = cleanIngredientName(cleaned);
    return { amount: null, unit: '', name, key: name };
  }
  const amount = parseAmountToken(match[1]);
  if (!Number.isFinite(amount) || amount <= 0) {
    const name = cleanIngredientName(cleaned);
    return { amount: null, unit: '', name, key: name };
  }
  const rest = match[2].trim();
  if (!rest) return null;
  const [firstToken, ...tail] = rest.split(' ');
  const normalizedToken = firstToken.toLowerCase();
  const unit = UNIT_ALIASES[normalizedToken];
  if (unit && tail.length > 0) {
    const name = cleanIngredientName(tail.join(' '));
    return { amount: roundAmount(amount), unit, name, key: name };
  }
  const name = cleanIngredientName(rest);
  return { amount: roundAmount(amount), unit: '', name, key: name };
}

export function todayLabel(date = new Date()) {
  return new Intl.DateTimeFormat('pl-PL', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(date);
}
