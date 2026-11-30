import sql from '@/app/api/utils/sql';
import { NextRequest } from 'next/server';
import { requireAuth, isAuthResponse } from '@/app/api/utils/auth';

export async function GET(request: NextRequest) {
  const auth = requireAuth(request);
  if (isAuthResponse(auth)) return auth;

  try {
    const searchParams = request.nextUrl.searchParams;
    const query = searchParams.get('q') || '';
    const fileType = searchParams.get('fileType');
    const categoryId = searchParams.get('categoryId');
    const regionId = searchParams.get('regionId');
    const cityId = searchParams.get('cityId');
    const campaignId = searchParams.get('campaignId');
    const uploaderId = searchParams.get('uploaderId');
    const dateFrom = searchParams.get('dateFrom');
    const dateTo = searchParams.get('dateTo');
    const limit = parseInt(searchParams.get('limit') || '50');
    const offset = parseInt(searchParams.get('offset') || '0');

    let sqlQuery = `
      SELECT 
        f.*,
        u.name as uploader_name,
        c.name as category_name,
        r.name as region_name,
        ci.name as city_name,
        ca.title as campaign_title
      FROM files f
      LEFT JOIN users u ON f.user_id = u.id
      LEFT JOIN categories c ON f.category_id = c.id
      LEFT JOIN regions r ON f.region_id = r.id
      LEFT JOIN cities ci ON f.city_id = ci.id
      LEFT JOIN campaigns ca ON f.campaign_id = ca.id
      WHERE 1=1
    `;
    const params: any[] = [];
    let paramIndex = 1;

    if (query) {
      sqlQuery += ` AND (
        LOWER(f.file_name) LIKE LOWER($${paramIndex}) OR
        LOWER(f.description) LIKE LOWER($${paramIndex})
      )`;
      params.push(`%${query}%`);
      paramIndex++;
    }

    if (fileType) {
      sqlQuery += ` AND f.file_type = $${paramIndex}`;
      params.push(fileType);
      paramIndex++;
    }

    if (categoryId) {
      sqlQuery += ` AND f.category_id = $${paramIndex}`;
      params.push(categoryId);
      paramIndex++;
    }

    if (regionId) {
      sqlQuery += ` AND f.region_id = $${paramIndex}`;
      params.push(regionId);
      paramIndex++;
    }

    if (cityId) {
      sqlQuery += ` AND f.city_id = $${paramIndex}`;
      params.push(cityId);
      paramIndex++;
    }

    if (campaignId) {
      sqlQuery += ` AND f.campaign_id = $${paramIndex}`;
      params.push(campaignId);
      paramIndex++;
    }

    if (uploaderId) {
      sqlQuery += ` AND f.user_id = $${paramIndex}`;
      params.push(uploaderId);
      paramIndex++;
    }

    if (dateFrom) {
      sqlQuery += ` AND f.created_at >= $${paramIndex}`;
      params.push(dateFrom);
      paramIndex++;
    }

    if (dateTo) {
      sqlQuery += ` AND f.created_at <= $${paramIndex}`;
      params.push(dateTo);
      paramIndex++;
    }

    sqlQuery += ` ORDER BY f.created_at DESC LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
    params.push(limit, offset);

    const files = await sql(sqlQuery, params);

    // Get total count
    let countQuery = `SELECT COUNT(*) as total FROM files f WHERE 1=1`;
    const countParams: any[] = [];
    let countParamIndex = 1;

    if (query) {
      countQuery += ` AND (LOWER(f.file_name) LIKE LOWER($${countParamIndex}) OR LOWER(f.description) LIKE LOWER($${countParamIndex}))`;
      countParams.push(`%${query}%`);
      countParamIndex++;
    }

    if (fileType) {
      countQuery += ` AND f.file_type = $${countParamIndex}`;
      countParams.push(fileType);
      countParamIndex++;
    }

    if (categoryId) {
      countQuery += ` AND f.category_id = $${countParamIndex}`;
      countParams.push(categoryId);
      countParamIndex++;
    }

    if (regionId) {
      countQuery += ` AND f.region_id = $${countParamIndex}`;
      countParams.push(regionId);
      countParamIndex++;
    }

    if (cityId) {
      countQuery += ` AND f.city_id = $${countParamIndex}`;
      countParams.push(cityId);
      countParamIndex++;
    }

    if (campaignId) {
      countQuery += ` AND f.campaign_id = $${countParamIndex}`;
      countParams.push(campaignId);
      countParamIndex++;
    }

    if (uploaderId) {
      countQuery += ` AND f.user_id = $${countParamIndex}`;
      countParams.push(uploaderId);
      countParamIndex++;
    }

    if (dateFrom) {
      countQuery += ` AND f.created_at >= $${countParamIndex}`;
      countParams.push(dateFrom);
      countParamIndex++;
    }

    if (dateTo) {
      countQuery += ` AND f.created_at <= $${countParamIndex}`;
      countParams.push(dateTo);
      countParamIndex++;
    }

    const countResult = await sql(countQuery, countParams);
    const total = parseInt(countResult[0]?.total || '0');

    return Response.json({
      files,
      total,
      limit,
      offset,
      success: true,
    });
  } catch (error) {
    console.error('Error searching files:', error);
    return Response.json({ error: 'Failed to search files' }, { status: 500 });
  }
}
