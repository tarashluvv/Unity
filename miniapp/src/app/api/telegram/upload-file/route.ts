import { NextRequest } from 'next/server';
import sql from '@/app/api/utils/sql';
import { verifyToken } from '@/app/api/utils/auth';
import { requirePermission } from '@/lib/permissions';
import { unauthorized } from '@/lib/errors';

const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const TELEGRAM_CHAT_ID = process.env.TELEGRAM_CHAT_ID;

export async function POST(request: NextRequest) {
  try {
    const authHeader = request.headers.get('authorization');
    const token = authHeader?.replace('Bearer ', '');
    const user = await verifyToken(token);

    if (!user) {
      console.error('[Upload] Unauthorized - no valid token');
      return unauthorized();
    }

    const permissionError = requirePermission(user, 'can_upload');
    if (permissionError) {
      console.error('[Upload] Permission denied - user lacks can_upload');
      return permissionError;
    }

    if (!TELEGRAM_BOT_TOKEN || !TELEGRAM_CHAT_ID) {
      console.error('[Upload] Missing Telegram config:', {
        hasToken: !!TELEGRAM_BOT_TOKEN,
        hasChatId: !!TELEGRAM_CHAT_ID,
      });
      return Response.json({ error: 'Telegram bot configuration missing' }, { status: 500 });
    }

    const formData = await request.formData();
    const file = formData.get('file') as File;
    const file_name = formData.get('file_name') as string;
    const description = formData.get('description') as string;
    const category_id = formData.get('category_id') as string;
    const region_id = formData.get('region_id') as string | null;
    const campaign_id = formData.get('campaign_id') as string | null;
    const city_id = formData.get('city_id') as string | null;

    if (!file || !category_id) {
      console.error('[Upload] Missing required fields:', { hasFile: !!file, category_id });
      return Response.json({ error: 'file and category_id are required' }, { status: 400 });
    }

    const fileBuffer = await file.arrayBuffer();

    const caption = `📎 <b>${file_name || file.name || 'File'}</b>${description ? `\n${description}` : ''}`;
    const telegramForm = new FormData();
    telegramForm.append('chat_id', TELEGRAM_CHAT_ID);
    telegramForm.append('caption', caption);
    telegramForm.append('parse_mode', 'HTML');
    telegramForm.append(
      'document',
      new Blob([fileBuffer], { type: file.type || 'application/octet-stream' }),
      file_name || file.name || 'file'
    );

    const telegramResponse = await fetch(
      `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendDocument`,
      { method: 'POST', body: telegramForm }
    );

    const telegramData = await telegramResponse.json();

    if (!telegramData.ok) {
      console.error('[Upload] Telegram API error:', JSON.stringify(telegramData));
      return Response.json(
        { error: `Telegram error: ${telegramData.description || 'Unknown error'}` },
        { status: 500 }
      );
    }

    let version = 1;
    const cityIdInt = city_id ? parseInt(city_id) : null;
    const campaignIdInt = campaign_id ? parseInt(campaign_id) : null;
    const effectiveFileName = file_name || file.name || 'Uploaded file';

    if (cityIdInt) {
      // City model: one canonical document per city — mark ALL city files as not-latest
      await sql`
        UPDATE files SET is_latest = false
        WHERE city_id = ${cityIdInt} AND is_latest = true
      `;
      const latestVersion = await sql`
        SELECT MAX(version) as max_version FROM files WHERE city_id = ${cityIdInt}
      `;
      if (latestVersion[0]?.max_version) version = parseInt(latestVersion[0].max_version) + 1;
    } else if (campaignIdInt) {
      // Campaign model: multiple files per campaign, version tracked per file_name
      await sql`
        UPDATE files SET is_latest = false
        WHERE campaign_id = ${campaignIdInt}
          AND file_name = ${effectiveFileName}
          AND is_latest = true
      `;
      const latestVersion = await sql`
        SELECT MAX(version) as max_version FROM files
        WHERE campaign_id = ${campaignIdInt} AND file_name = ${effectiveFileName}
      `;
      if (latestVersion[0]?.max_version) version = parseInt(latestVersion[0].max_version) + 1;
    } else if (region_id) {
      // Region-level files (e.g. republican teams): version tracked per region + file_name
      const regionIdInt = parseInt(region_id);
      await sql`
        UPDATE files SET is_latest = false
        WHERE region_id = ${regionIdInt}
          AND file_name = ${effectiveFileName}
          AND city_id IS NULL AND campaign_id IS NULL
          AND is_latest = true
      `;
      const latestVersion = await sql`
        SELECT MAX(version) as max_version FROM files
        WHERE region_id = ${regionIdInt}
          AND file_name = ${effectiveFileName}
          AND city_id IS NULL AND campaign_id IS NULL
      `;
      if (latestVersion[0]?.max_version) version = parseInt(latestVersion[0].max_version) + 1;
    } else {
      // Category-level files (e.g. BEK): version tracked per category + file_name
      const categoryIdInt = parseInt(category_id);
      await sql`
        UPDATE files SET is_latest = false
        WHERE category_id = ${categoryIdInt}
          AND file_name = ${effectiveFileName}
          AND region_id IS NULL AND city_id IS NULL AND campaign_id IS NULL
          AND is_latest = true
      `;
      const latestVersion = await sql`
        SELECT MAX(version) as max_version FROM files
        WHERE category_id = ${categoryIdInt}
          AND file_name = ${effectiveFileName}
          AND region_id IS NULL AND city_id IS NULL AND campaign_id IS NULL
      `;
      if (latestVersion[0]?.max_version) version = parseInt(latestVersion[0].max_version) + 1;
    }

    const uploaderId: number = user.id;

    const fileRecord = await sql`
      INSERT INTO files (
        user_id, telegram_file_id, file_name, file_type, file_url, description,
        category_id, region_id, campaign_id, city_id, version, is_latest
      )
      VALUES (
        ${uploaderId},
        ${telegramData.result.document?.file_id || ''},
        ${effectiveFileName},
        ${file.type || 'application/octet-stream'},
        ${null},
        ${description || ''},
        ${parseInt(category_id)},
        ${region_id ? parseInt(region_id) : null},
        ${campaignIdInt},
        ${cityIdInt},
        ${version},
        true
      )
      RETURNING id, telegram_file_id, file_name, file_type, file_url, description,
                category_id, region_id, campaign_id, city_id, version, is_latest, created_at
    `;

    return Response.json({ success: true, file: fileRecord[0] });
  } catch (error) {
    console.error('[Upload] Unhandled error:', error);
    return Response.json({ error: 'Failed to upload file' }, { status: 500 });
  }
}
