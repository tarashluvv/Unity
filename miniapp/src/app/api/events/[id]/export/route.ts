import { NextRequest } from 'next/server';
import path from 'path';
import fs from 'fs/promises';
import ExcelJS from 'exceljs';
import sql from '@/app/api/utils/sql';
import { getUserFromToken } from '@/app/api/utils/auth';
import { splitFullName } from '@/lib/normalize';

function formatDateRu(value?: string | null) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function extractFromNotes(notes: unknown, label: string) {
  const text = String(notes || '');
  const m = text.match(new RegExp(`${label}\\s*:\\s*([^\\n\\r]+)`, 'i'));
  return m?.[1]?.trim() || '';
}

async function loadImageBuffer(photoUrl?: string | null): Promise<Buffer | null> {
  if (!photoUrl) return null;
  try {
    if (/^https?:\/\//i.test(photoUrl)) {
      const res = await fetch(photoUrl);
      if (!res.ok) return null;
      return Buffer.from(await res.arrayBuffer());
    }
    const localPath = path.isAbsolute(photoUrl) ? photoUrl : path.join(process.cwd(), photoUrl);
    return await fs.readFile(localPath);
  } catch {
    return null;
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = getUserFromToken(request);
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.role !== 'admin' && user.role !== 'hr_manager' && user.role !== 'regional_hr' && user.role !== 'city_hr' && user.role !== 'regional_manager') {
    return Response.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { id } = await params;
  const eventId = parseInt(id, 10);
  if (!Number.isFinite(eventId)) return Response.json({ error: 'Invalid event id' }, { status: 400 });

  const templatePath = process.env.EVENT_EXPORT_TEMPLATE_PATH;
  if (!templatePath) return Response.json({ error: 'EVENT_EXPORT_TEMPLATE_PATH is not configured' }, { status: 500 });

  try {
    const eventRows = await sql`
      SELECT e.*, c.name as city_name
      FROM events e
      LEFT JOIN cities c ON e.city_id = c.id
      WHERE e.id = ${eventId}
      LIMIT 1
    `;
    if (!eventRows.length) return Response.json({ error: 'Not found' }, { status: 404 });
    const event = eventRows[0] as any;

    const participants = (await sql`
      SELECT
        a.last_name, a.first_name, a.full_name, a.phone, a.telegram, a.role_title, a.position, a.project, a.notes,
        c.name as city_name
      FROM event_participants ep
      JOIN activists a ON ep.activist_id = a.id
      LEFT JOIN cities c ON a.city_id = c.id
      WHERE ep.event_id = ${eventId}
      ORDER BY a.last_name, a.first_name, a.full_name
    `) as any[];

    const resolvedTemplatePath = path.isAbsolute(templatePath) ? templatePath : path.join(process.cwd(), templatePath);
    const templateBuffer = await fs.readFile(resolvedTemplatePath);

    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(templateBuffer as any);
    const ws = workbook.worksheets[0];
    if (!ws) return Response.json({ error: 'Template worksheet not found' }, { status: 500 });

    // Metadata by template: J labels, K:Q values
    ws.getCell('K1').value = event.title || '';
    ws.getCell('K2').value = formatDateRu(event.event_date);
    ws.getCell('K3').value = event.event_type || '';
    ws.getCell('K4').value = event.description || '';

    // Photo in K6:Q15
    const photoBuffer = await loadImageBuffer(event.photo_url);
    if (photoBuffer) {
      try {
        const ext = (event.photo_url || '').toLowerCase().includes('.png') ? 'png' : 'jpeg';
        const imageId = workbook.addImage({ buffer: photoBuffer as any, extension: ext as 'png' | 'jpeg' });
        ws.addImage(imageId, 'K6:Q15');
      } catch (e) {
        console.error('Failed to insert event photo into export', e);
      }
    }

    // Participants rows start at 2; template has prefilled № 1..28
    const startRow = 2;
    const maxRows = Math.max(ws.rowCount, startRow + participants.length - 1, 29);
    for (let i = 0; i < maxRows - startRow + 1; i++) {
      const rowNum = startRow + i;
      const p = participants[i];
      const row = ws.getRow(rowNum);
      if (p) {
        const fallback = splitFullName(p.full_name || '');
        const lastName = p.last_name || fallback.last_name;
        const firstName = p.first_name || fallback.first_name;
        const telegram = p.telegram || extractFromNotes(p.notes, 'Telegram');
        const project = p.project || extractFromNotes(p.notes, 'Проект');
        const roleTitle = p.role_title || p.position || '';
        row.getCell(1).value = i + 1;
        row.getCell(2).value = p.city_name || event.city_name || '';
        row.getCell(3).value = lastName;
        row.getCell(4).value = firstName;
        row.getCell(5).value = roleTitle;
        row.getCell(6).value = project;
        row.getCell(7).value = telegram;
        row.getCell(8).value = p.phone || '';
      } else {
        row.getCell(1).value = i + 1;
        for (let c = 2; c <= 8; c++) row.getCell(c).value = null;
      }
      row.commit();
    }

    const out = await workbook.xlsx.writeBuffer();
    const safeCity = String(event.city_name || 'Город').replace(/[\\/:*?"<>|]+/g, '_');
    const safeType = String(event.event_type || 'Вид').replace(/[\\/:*?"<>|]+/g, '_');
    const safeDate = formatDateRu(event.event_date).replace(/[\\/:*?"<>|]+/g, '-');
    const filename = `Мероприятие_${safeCity}_${safeType}_${safeDate || 'Дата'}.xlsx`;

    return new Response(Buffer.from(out), {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    console.error('Event export error:', error);
    return Response.json({ error: 'Failed to export event' }, { status: 500 });
  }
}
