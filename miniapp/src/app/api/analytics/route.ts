import sql from '@/app/api/utils/sql';
import { NextRequest } from 'next/server';
import { requireAdmin } from '@/app/api/utils/auth';

export async function GET(request: NextRequest) {
  const adminErr = await requireAdmin(request);
  if (adminErr) return adminErr;

  try {
    // Uploads per month (last 12 months)
    const uploadsPerMonth = await sql`
      SELECT 
        TO_CHAR(created_at, 'YYYY-MM') as month,
        COUNT(*) as count
      FROM files
      WHERE created_at >= NOW() - INTERVAL '12 months'
      GROUP BY TO_CHAR(created_at, 'YYYY-MM')
      ORDER BY month DESC
    `;

    // Most active regions
    const activeRegions = await sql`
      SELECT 
        r.name as region_name,
        COUNT(f.id) as file_count
      FROM files f
      JOIN regions r ON f.region_id = r.id
      GROUP BY r.id, r.name
      ORDER BY file_count DESC
      LIMIT 10
    `;

    // File size trends
    const fileSizeTrends = await sql`
      SELECT 
        TO_CHAR(created_at, 'YYYY-MM') as month,
        SUM(file_size) as total_size,
        AVG(file_size) as avg_size
      FROM files
      WHERE created_at >= NOW() - INTERVAL '12 months'
      GROUP BY TO_CHAR(created_at, 'YYYY-MM')
      ORDER BY month DESC
    `;

    // Top contributors
    const topContributors = await sql`
      SELECT 
        u.name as user_name,
        u.telegram_id,
        COUNT(f.id) as upload_count,
        SUM(f.file_size) as total_size
      FROM files f
      JOIN users u ON f.user_id = u.id
      GROUP BY u.id, u.name, u.telegram_id
      ORDER BY upload_count DESC
      LIMIT 10
    `;

    // Category breakdown
    const categoryBreakdown = await sql`
      SELECT 
        c.name as category_name,
        COUNT(f.id) as file_count
      FROM files f
      JOIN categories c ON f.category_id = c.id
      GROUP BY c.id, c.name
      ORDER BY file_count DESC
    `;

    // File type breakdown
    const fileTypeBreakdown = await sql`
      SELECT 
        file_type,
        COUNT(*) as count
      FROM files
      GROUP BY file_type
      ORDER BY count DESC
    `;

    // Overall stats
    const overallStats = await sql`
      SELECT 
        COUNT(*) as total_files,
        SUM(file_size) as total_size,
        AVG(file_size) as avg_size,
        COUNT(DISTINCT user_id) as total_users,
        COUNT(DISTINCT category_id) as total_categories,
        COUNT(DISTINCT region_id) as total_regions
      FROM files
    `;

    return Response.json({
      uploadsPerMonth,
      activeRegions,
      fileSizeTrends,
      topContributors,
      categoryBreakdown,
      fileTypeBreakdown,
      overallStats: overallStats[0],
      success: true,
    });
  } catch (error) {
    console.error('Error fetching analytics:', error);
    return Response.json({ error: 'Failed to fetch analytics' }, { status: 500 });
  }
}
