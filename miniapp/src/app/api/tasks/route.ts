import { NextRequest } from 'next/server';
import sql from '@/app/api/utils/sql';
import { getUserFromToken } from '@/app/api/utils/auth';

export async function GET(request: NextRequest) {
  try {
    const user = getUserFromToken(request);
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    let tasks;
    if (user.role === 'admin') {
      // Admins see all tasks
      tasks = await sql`
        SELECT
          t.*,
          assignee.name  AS assigned_to_name,
          assignee.family_name AS assigned_to_family_name,
          assigner.name  AS assigned_by_name,
          assigner.family_name AS assigned_by_family_name
        FROM tasks t
        LEFT JOIN users assignee ON t.assigned_to_user_id = assignee.id
        LEFT JOIN users assigner ON t.assigned_by_user_id = assigner.id
        ORDER BY
          CASE t.priority WHEN 'high' THEN 1 WHEN 'medium' THEN 2 WHEN 'low' THEN 3 ELSE 4 END,
          t.created_at DESC
      `;
    } else {
      // Regular users see tasks they created OR were assigned to
      tasks = await sql`
        SELECT
          t.*,
          assignee.name  AS assigned_to_name,
          assignee.family_name AS assigned_to_family_name,
          assigner.name  AS assigned_by_name,
          assigner.family_name AS assigned_by_family_name
        FROM tasks t
        LEFT JOIN users assignee ON t.assigned_to_user_id = assignee.id
        LEFT JOIN users assigner ON t.assigned_by_user_id = assigner.id
        WHERE t.user_id = ${user.userId} OR t.assigned_to_user_id = ${user.userId}
        ORDER BY
          CASE t.priority WHEN 'high' THEN 1 WHEN 'medium' THEN 2 WHEN 'low' THEN 3 ELSE 4 END,
          t.created_at DESC
      `;
    }

    return Response.json({ success: true, tasks });
  } catch (error: any) {
    console.error('Get tasks error:', error);
    return Response.json(
      { error: 'Failed to fetch tasks', detail: error?.message ?? String(error) },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = getUserFromToken(request);
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await request.json();
    const { title, description, status, priority, due_date, assigned_to_user_id } = body;

    if (!title) return Response.json({ error: 'Title is required' }, { status: 400 });

    // Only admins can assign tasks to other users
    const finalAssignedTo =
      user.role === 'admin' && assigned_to_user_id ? assigned_to_user_id : null;
    const finalAssignedBy = finalAssignedTo ? user.userId : null;

    const newTasks = await sql`
      INSERT INTO tasks (user_id, title, description, status, priority, due_date, assigned_to_user_id, assigned_by_user_id)
      VALUES (
        ${user.userId},
        ${title},
        ${description || ''},
        ${status || 'pending'},
        ${priority || 'medium'},
        ${due_date || null},
        ${finalAssignedTo},
        ${finalAssignedBy}
      )
      RETURNING id, title, description, status, priority, due_date, created_at, updated_at,
                assigned_to_user_id, assigned_by_user_id
    `;

    const task = newTasks[0];

    // Send Telegram notification if assigned to someone
    if (finalAssignedTo && task.id) {
      try {
        await fetch(`${process.env.NEXT_PUBLIC_CREATE_APP_URL || ''}/api/tasks/notify`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: request.headers.get('authorization') || '',
          },
          body: JSON.stringify({ task_id: task.id, notification_type: 'assigned' }),
        });
      } catch (notifyErr) {
        console.error('Failed to send task notification:', notifyErr);
        // Non-fatal — task was still created
      }
    }

    return Response.json({ success: true, task });
  } catch (error: any) {
    console.error('Create task error:', error);
    return Response.json(
      { error: 'Failed to create task', detail: error?.message ?? String(error) },
      { status: 500 }
    );
  }
}
