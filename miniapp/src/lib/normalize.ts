export function normalizePhone(value: string | null | undefined): string {
  const digits = String(value || '').replace(/\D/g, '');
  if (!digits) return '';
  let d = digits;
  if (d.length === 11 && d.startsWith('8')) d = '7' + d.slice(1);
  if (d.length === 10) d = '7' + d;
  return d;
}

export function normalizeFio(value: string | null | undefined): string {
  return String(value || '')
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/\s+/g, ' ')
    .trim();
}

export function splitFullName(fullName: string | null | undefined) {
  const parts = String(fullName || '').trim().split(/\s+/).filter(Boolean);
  return {
    last_name: parts[0] || '',
    first_name: parts.slice(1).join(' ') || '',
  };
}
