import { NextRequest } from 'next/server';
import sql from '@/app/api/utils/sql';
import { getUserFromToken } from '@/app/api/utils/auth';

export async function GET(request: NextRequest) {
  try {
    const user = getUserFromToken(request);
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const cityId = searchParams.get('city_id');
    const campaignId = searchParams.get('campaign_id');
    const fileName = searchParams.get('file_name');
    const regionId = searchParams.get('region_id');
    const categoryId = searchParams.get('category_id');

    if (!cityId && !campaignId && !fileName && !regionId && !categoryId) {
      return Response.json(
        { error: 'city_id, campaign_id, file_name, region_id, or category_id is required' },
        { status: 400 }
      );
    }

    let files;
    if (fileName) {
      files = await sql`
        SELECT f.id, f.file_name, f.file_url, f.file_type, f.file_size, f.description,
               f.version, f.is_latest, f.created_at, f.telegram_file_id, f.user_id,
               u.name as uploader_name, u.family_name as uploader_family_name
        FROM files f
        LEFT JOIN users u ON f.user_id = u.id
        WHERE f.file_name = ${fileName}
        ORDER BY f.version DESC
      `;
    } else if (cityId) {
      files = await sql`
        SELECT f.id, f.file_name, f.file_url, f.file_type, f.file_size, f.description,
               f.version, f.is_latest, f.created_at, f.telegram_file_id, f.user_id,
               u.name as uploader_name, u.family_name as uploader_family_name
        FROM files f
        LEFT JOIN users u ON f.user_id = u.id
        WHERE f.city_id = ${cityId}
        ORDER BY f.version DESC
      `;
    } else if (campaignId) {
      files = await sql`
        SELECT f.id, f.file_name, f.file_url, f.file_type, f.file_size, f.description,
               f.version, f.is_latest, f.created_at, f.telegram_file_id, f.user_id,
               u.name as uploader_name, u.family_name as uploader_family_name
        FROM files f
        LEFT JOIN users u ON f.user_id = u.id
        WHERE f.campaign_id = ${campaignId}
        ORDER BY f.version DESC
      `;
    } else if (regionId) {
      files = await sql`
        SELECT f.id, f.file_name, f.file_url, f.file_type, f.file_size, f.description,
               f.version, f.is_latest, f.created_at, f.telegram_file_id, f.user_id,
               u.name as uploader_name, u.family_name as uploader_family_name
        FROM files f
        LEFT JOIN users u ON f.user_id = u.id
        WHERE f.region_id = ${regionId}
          AND f.city_id IS NULL AND f.campaign_id IS NULL
        ORDER BY f.version DESC
      `;
    } else {
      files = await sql`
        SELECT f.id, f.file_name, f.file_url, f.file_type, f.file_size, f.description,
               f.version, f.is_latest, f.created_at, f.telegram_file_id, f.user_id,
               u.name as uploader_name, u.family_name as uploader_family_name
        FROM files f
        LEFT JOIN users u ON f.user_id = u.id
        WHERE f.category_id = ${categoryId}
          AND f.region_id IS NULL AND f.city_id IS NULL AND f.campaign_id IS NULL
        ORDER BY f.version DESC
      `;
    }

    return Response.json({ success: true, files, versions: files });
  } catch (error) {
    console.error('Get file versions error:', error);
    return Response.json({ error: 'Failed to fetch file versions' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = getUserFromToken(request);
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Только администратор может восстанавливать версии файлов' }, { status: 403 });

    const { file_id } = await request.json();

    if (!file_id) {
      return Response.json({ success: false, error: 'Missing file_id' }, { status: 400 });
    }

    const fileToRestore = await sql`SELECT * FROM files WHERE id = ${file_id}`;

    if (fileToRestore.length === 0) {
      return Response.json({ success: false, error: 'File not found' }, { status: 404 });
    }

    const file = fileToRestore[0];

    // Scope the restore to the same city or campaign, not just file_name globally
    if (file.city_id) {
      // City model: mark ALL city files as not-latest, then set this one
      await sql`UPDATE files SET is_latest = false WHERE city_id = ${file.city_id}`;
    } else if (file.campaign_id) {
      // Campaign model: only mark same-named files in this campaign as not-latest
      await sql`
        UPDATE files SET is_latest = false
        WHERE campaign_id = ${file.campaign_id} AND file_name = ${file.file_name}
      `;
    } else if (file.region_id) {
      await sql`
        UPDATE files SET is_latest = false
        WHERE region_id = ${file.region_id}
          AND file_name = ${file.file_name}
          AND city_id IS NULL AND campaign_id IS NULL
      `;
    } else {
      await sql`
        UPDATE files SET is_latest = false
        WHERE category_id = ${file.category_id}
          AND file_name = ${file.file_name}
          AND region_id IS NULL AND city_id IS NULL AND campaign_id IS NULL
      `;
    }

    await sql`UPDATE files SET is_latest = true WHERE id = ${file_id}`;

    return Response.json({ success: true, message: 'Version restored successfully' });
  } catch (error) {
    console.error('Error restoring file version:', error);
    return Response.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
