import { NextRequest } from 'next/server';
import ExcelJS from 'exceljs';
import sql from '@/app/api/utils/sql';
import { getUser } from '@/app/api/utils/auth';
import { unauthorized, forbidden, badRequest } from '@/lib/errors';
import { isAdmin, isAnyHR, isCityHR, isRegionalHR } from '@/lib/permissions';
import { normalizeFio, normalizePhone } from '@/lib/normalize';

type Row = {
  rowNumber: number;
  last_name: string;
  first_name: string;
  telegram: string | null;
  phone: string | null;
  city: string | null;
  birth_date: string | null;
  role_title: string | null;
  project: string | null;
  phone_normalized: string;
  fio_normalized: string;
};

function cellText(v: any) {
  if (v == null) return '';
  if (typeof v === 'object' && 'text' in v) return String((v as any).text || '').trim();
  if (typeof v === 'object' && 'richText' in v) return (v as any).richText.map((r: any) => r.text).join('').trim();
  return String(v).trim();
}

function parseDate(v: any): string | null {
  if (!v) return null;
  if (v instanceof Date && !isNaN(v.getTime())) return v.toISOString().slice(0, 10);
  const s = cellText(v);
  const m = s.match(/^(\d{2})[./-](\d{2})[./-](\d{4})$/);
  if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  const d = new Date(s);
  if (!isNaN(d.getTime())) return d.toISOString().slice(0, 10);
  return null;
}

async function parseRows(buffer: Buffer): Promise<Row[]> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer as any);
  const ws = wb.worksheets[0];
  if (!ws) return [];
  const headerRow = ws.getRow(1);
  const headers: string[] = [];
  headerRow.eachCell({ includeEmpty: true }, (cell, col) => { headers[col] = cellText(cell.value).toLowerCase(); });

  const findCol = (...names: string[]) => headers.findIndex((h) => !!h && names.some((n) => h.includes(n)));
  const cLast = findCol('фамилия');
  const cFirst = findCol('имя');
  const cTg = findCol('telegram', 'телеграм');
  const cPhone = findCol('телефон', 'номер');
  const cCity = findCol('город');
  const cBirth = findCol('дата рождения', 'рождения');
  const cRole = findCol('роль');
  const cProject = findCol('проект');

  const rows: Row[] = [];
  ws.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;
    const last_name = cLast > 0 ? cellText(row.getCell(cLast).value) : '';
    const first_name = cFirst > 0 ? cellText(row.getCell(cFirst).value) : '';
    const telegram = cTg > 0 ? cellText(row.getCell(cTg).value) || null : null;
    const phone = cPhone > 0 ? cellText(row.getCell(cPhone).value) || null : null;
    const city = cCity > 0 ? cellText(row.getCell(cCity).value) || null : null;
    const birth_date = cBirth > 0 ? parseDate(row.getCell(cBirth).value) : null;
    const role_title = cRole > 0 ? cellText(row.getCell(cRole).value) || null : null;
    const project = cProject > 0 ? cellText(row.getCell(cProject).value) || null : null;
    if (!last_name && !first_name && !phone && !telegram) return;
    rows.push({
      rowNumber, last_name, first_name, telegram, phone, city, birth_date, role_title, project,
      phone_normalized: normalizePhone(phone),
      fio_normalized: normalizeFio(`${last_name} ${first_name}`),
    });
  });
  return rows;
}

export async function POST(request: NextRequest) {
  try {
    const user = await getUser(request);
    if (!user) return unauthorized();
    if (!isAdmin(user) && !isAnyHR(user)) return forbidden('No access');

    const form = await request.formData();
    const file = form.get('file');
    const mode = String(form.get('mode') || 'preview'); // preview | confirm
    const decisionsRaw = form.get('decisions');
    if (!(file instanceof File)) return badRequest('file is required');
    if (file.name.toLowerCase().endsWith('.xls')) {
      return badRequest('Формат .xls не поддерживается. Сохраните файл как .xlsx и попробуйте снова.');
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const rows = await parseRows(buffer);

  // Load cities for mapping
  const cities = await sql`SELECT id, name, region_id FROM cities` as any[];
  const cityByName = new Map(cities.map((c) => [String(c.name).toLowerCase().trim(), c]));

  // Build duplicate lookup
  const phones = rows.map((r) => r.phone_normalized).filter(Boolean);
  const fios = rows.map((r) => r.fio_normalized).filter(Boolean);
  const existing = await sql(
    `SELECT id, last_name, first_name, phone, phone_normalized, fio_normalized, city_id, telegram, birth_date, role_title, project
     FROM activists
     WHERE (phone_normalized = ANY($1) AND phone_normalized IS NOT NULL AND phone_normalized <> '')
        OR (fio_normalized = ANY($2) AND fio_normalized IS NOT NULL AND fio_normalized <> '')`,
    [phones, fios]
  ) as any[];

  const byPhone = new Map<string, any[]>();
  const byFio = new Map<string, any[]>();
  for (const e of existing) {
    if (e.phone_normalized) byPhone.set(e.phone_normalized, [...(byPhone.get(e.phone_normalized) || []), e]);
    if (e.fio_normalized) byFio.set(e.fio_normalized, [...(byFio.get(e.fio_normalized) || []), e]);
  }

  const preview = rows.map((r) => {
    const matches = new Map<number, any>();
    for (const m of byPhone.get(r.phone_normalized) || []) matches.set(m.id, { ...m, matchBy: 'phone' });
    for (const m of byFio.get(r.fio_normalized) || []) {
      const prev = matches.get(m.id);
      matches.set(m.id, { ...m, matchBy: prev ? 'phone+fio' : 'fio' });
    }
    const cityMatch = r.city ? cityByName.get(r.city.toLowerCase().trim()) : null;
    const conflict = matches.size > 0;
    return {
      ...r,
      city_id: cityMatch?.id ?? null,
      region_id: cityMatch?.region_id ?? null,
      conflict,
      matches: Array.from(matches.values()),
    };
  });

  if (mode !== 'confirm') {
    return Response.json({
      success: true,
      mode: 'preview',
      total: preview.length,
      conflicts: preview.filter((p) => p.conflict).length,
      rows: preview,
    });
  }

  const decisions = decisionsRaw ? JSON.parse(String(decisionsRaw)) : {};
  // decisions: { [rowNumber]: { action: 'skip'|'update'|'create', targetId?: number } }
  let created = 0, updated = 0, skipped = 0, errors: any[] = [];

  for (const r of preview) {
    const d = decisions[String(r.rowNumber)] || (r.conflict ? { action: 'skip' } : { action: 'create' });
    try {
      if (d.action === 'skip') { skipped++; continue; }
      if (!r.city_id) { skipped++; errors.push({ row: r.rowNumber, error: 'Город не найден' }); continue; }

      // scope check
      if (!isAdmin(user)) {
        if (isCityHR(user) && Number(user.assigned_city_id) !== Number(r.city_id)) { skipped++; errors.push({ row: r.rowNumber, error: 'Нет доступа к городу' }); continue; }
        if (isRegionalHR(user) && Number(user.assigned_region_id) !== Number(r.region_id)) { skipped++; errors.push({ row: r.rowNumber, error: 'Нет доступа к региону' }); continue; }
      }

      if (d.action === 'update' && d.targetId) {
        await sql`
          UPDATE activists SET
            last_name=${r.last_name}, first_name=${r.first_name},
            telegram=${r.telegram}, phone=${r.phone}, phone_normalized=${r.phone_normalized || null}, fio_normalized=${r.fio_normalized || null},
            city_id=${r.city_id}, region_id=${r.region_id}, birth_date=${r.birth_date}, role_title=${r.role_title}, project=${r.project},
            full_name=${`${r.last_name} ${r.first_name}`.trim()}, position=${r.role_title}, updated_at=NOW()
          WHERE id=${Number(d.targetId)}
        `;
        updated++;
      } else if (d.action === 'create' || !r.conflict) {
        await sql`
          INSERT INTO activists (last_name, first_name, full_name, telegram, phone, phone_normalized, fio_normalized, city_id, region_id, birth_date, role_title, project, created_by, position, status)
          VALUES (${r.last_name}, ${r.first_name}, ${`${r.last_name} ${r.first_name}`.trim()}, ${r.telegram}, ${r.phone}, ${r.phone_normalized || null}, ${r.fio_normalized || null}, ${r.city_id}, ${r.region_id}, ${r.birth_date}, ${r.role_title}, ${r.project}, ${user.id}, ${r.role_title}, ${'active'})
        `;
        created++;
      } else {
        skipped++;
      }
    } catch (e: any) {
      errors.push({ row: r.rowNumber, error: e?.message || 'error' });
    }
  }

    return Response.json({ success: true, mode: 'confirm', total: preview.length, created, updated, skipped, errors });
  } catch (e: any) {
    console.error('activists import error', e);
    return Response.json({ error: e?.message || 'Import failed' }, { status: 500 });
  }
}
