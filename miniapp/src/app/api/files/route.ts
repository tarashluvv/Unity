import { NextRequest } from 'next/server';
import sql from '@/app/api/utils/sql';
import { verifyToken } from '@/app/api/utils/auth';
import { enforceRegionScope } from '@/lib/permissions';
import { unauthorized } from '@/lib/errors';

export async function GET(request: NextRequest) {
  try {
    const authHeader = request.headers.get('authorization');
    const token = authHeader?.replace('Bearer ', '');
    const user = await verifyToken(token);

    if (!user) {
      return unauthorized();
    }

    const { searchParams } = new URL(request.url);
    const categoryId = searchParams.get('category_id');
    const campaignId = searchParams.get('campaign_id');
    const cityId = searchParams.get('city_id');
    const latestOnly = searchParams.get('latest_only') === 'true';

    let queryParts = [];
    let params: any[] = [];

    if (categoryId) {
      queryParts.push(`category_id = $${params.length + 1}`);
      params.push(categoryId);
    }

    if (campaignId) {
      queryParts.push(`campaign_id = $${params.length + 1}`);
      params.push(campaignId);
    }

    if (cityId) {
      queryParts.push(`city_id = $${params.length + 1}`);
      params.push(cityId);
    }

    if (latestOnly) {
      queryParts.push('is_latest = true');
    }

    // Regional managers can only see files in their assigned region
    const scopedRegion = enforceRegionScope(user);
    if (scopedRegion !== null) {
      queryParts.push(`region_id = $${params.length + 1}`);
      params.push(scopedRegion);
    }

    const whereClause = queryParts.length > 0 ? 'WHERE ' + queryParts.join(' AND ') : '';

    const files = await sql(
      `SELECT f.id, f.user_id, f.telegram_file_id, f.file_name, f.file_type, f.file_size, f.file_url,
              f.description, f.category_id, f.region_id, f.campaign_id, f.city_id, f.version, f.is_latest, f.created_at,
              u.name as uploader_name, u.family_name as uploader_family_name
       FROM files f
       LEFT JOIN users u ON f.user_id = u.id
       ${whereClause}
       ORDER BY f.created_at DESC`,
      params
    );

    return Response.json({ success: true, files });
  } catch (error) {
    console.error('Get files error:', error);
    return Response.json({ error: 'Failed to fetch files' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const authHeader = request.headers.get('authorization');
    const token = authHeader?.replace('Bearer ', '');
    const user = await verifyToken(token);

    if (!user) {
      return unauthorized();
    }

    // Only admins can upload/change files
    if (user.role !== 'admin') {
      return Response.json({ error: 'Только администратор может загружать файлы' }, { status: 403 });
    }

    const body = await request.json();
    const {
      file_name,
      file_url,
      file_type,
      file_size,
      description,
      telegram_file_id,
      category_id,
      region_id,
      campaign_id,
      city_id,
      device_info,
      file_hash,
    } = body;

    if (!file_name || !category_id) {
      return Response.json({ error: 'file_name and category_id are required' }, { status: 400 });
    }

    const ipAddress =
      request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip') || 'unknown';

    // Versioning logic
    let version = 1;
    if (city_id) {
      // City model: one canonical document per city — mark ALL city files as not-latest
      await sql`
        UPDATE files SET is_latest = false
        WHERE city_id = ${city_id} AND is_latest = true
      `;
      const latestVersion = await sql`
        SELECT MAX(version) as max_version FROM files WHERE city_id = ${city_id}
      `;
      if (latestVersion[0]?.max_version) {
        version = parseInt(latestVersion[0].max_version) + 1;
      }
    } else if (campaign_id) {
      // Campaign model: version tracked per file_name within the campaign
      await sql`
        UPDATE files SET is_latest = false
        WHERE campaign_id = ${campaign_id}
          AND file_name = ${file_name}
          AND is_latest = true
      `;
      const latestVersion = await sql`
        SELECT MAX(version) as max_version FROM files
        WHERE campaign_id = ${campaign_id} AND file_name = ${file_name}
      `;
      if (latestVersion[0]?.max_version) {
        version = parseInt(latestVersion[0].max_version) + 1;
      }
    }

    const newFiles = await sql`
      INSERT INTO files (
        user_id, file_name, file_url, file_type, file_size, description, telegram_file_id,
        category_id, region_id, campaign_id, city_id, version, is_latest,
        device_info, ip_address, file_hash
      )
      VALUES (
        ${user.id}, ${file_name}, ${file_url || null}, ${file_type || null}, ${file_size || null},
        ${description || ''}, ${telegram_file_id || null},
        ${category_id}, ${region_id || null}, ${campaign_id || null}, ${city_id || null},
        ${version}, true,
        ${device_info || null}, ${ipAddress}, ${file_hash || null}
      )
      RETURNING id, file_name, file_url, file_type, file_size, description, category_id, region_id, 
                campaign_id, city_id, version, is_latest, created_at, device_info, ip_address
    `;

    // Log the upload activity
    await sql`
      INSERT INTO activity_log (user_id, action, entity_type, entity_id, details, ip_address)
      VALUES (
        ${user.id}, 
        'upload', 
        'file', 
        ${newFiles[0].id}, 
        ${JSON.stringify({ file_name, file_type: file_type || 'unknown' })},
        ${ipAddress}
      )
    `;

    return Response.json({ success: true, file: newFiles[0] });
  } catch (error) {
    console.error('Create file error:', error);
    return Response.json({ error: 'Failed to create file' }, { status: 500 });
  }
}
