import { NextRequest } from 'next/server';
import sql from '@/app/api/utils/sql';
import { getUserFromToken } from '@/app/api/utils/auth';

export async function GET(request: NextRequest) {
  try {
    const user = getUserFromToken(request);
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Get active tasks count (pending + in_progress)
    const activeTasksResult = await sql`
      SELECT COUNT(*) as count
      FROM tasks
      WHERE user_id = ${user.userId}
        AND status IN ('pending', 'in_progress')
    `;

    // Get completed tasks count
    const completedTasksResult = await sql`
      SELECT COUNT(*) as count
      FROM tasks
      WHERE user_id = ${user.userId}
        AND status = 'completed'
    `;

    // Get total campaigns count
    const campaignsResult = await sql`
      SELECT COUNT(*) as count
      FROM campaigns
    `;

    // Get urgent tasks count (high priority, not completed)
    const urgentTasksResult = await sql`
      SELECT COUNT(*) as count
      FROM tasks
      WHERE user_id = ${user.userId}
        AND priority = 'high'
        AND status != 'completed'
    `;

    return Response.json({
      success: true,
      stats: {
        activeTasks: parseInt(activeTasksResult[0].count),
        completedTasks: parseInt(completedTasksResult[0].count),
        campaigns: parseInt(campaignsResult[0].count),
        urgentTasks: parseInt(urgentTasksResult[0].count),
      },
    });
  } catch (error) {
    console.error('Get stats error:', error);
    return Response.json({ error: 'Failed to fetch stats' }, { status: 500 });
  }
}
