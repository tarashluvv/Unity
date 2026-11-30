import { NextRequest } from 'next/server';
import sql from '@/app/api/utils/sql';
import { getUserFromToken } from '@/app/api/utils/auth';

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = getUserFromToken(request);
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { id } = await params;
    const body = await request.json();

    // Fetch the task to check ownership/assignment
    const existing = await sql`SELECT * FROM tasks WHERE id = ${id}`;
    if (existing.length === 0) return Response.json({ error: 'Task not found' }, { status: 404 });

    const task = existing[0];
    const isOwner = task.user_id === user.userId;
    const isAssignee = task.assigned_to_user_id === user.userId;
    const isAdmin = user.role === 'admin';

    if (!isOwner && !isAssignee && !isAdmin) {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    // Assignees (non-owners, non-admins) may only change status
    const allowedFields: string[] =
      isOwner || isAdmin
        ? ['title', 'description', 'status', 'priority', 'due_date', 'assigned_to_user_id']
        : ['status'];

    const { title, description, status, priority, due_date, assigned_to_user_id } = body;

    const updates: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    if (allowedFields.includes('title') && title !== undefined) {
      updates.push(`title = $${paramIndex++}`);
      values.push(title);
    }
    if (allowedFields.includes('description') && description !== undefined) {
      updates.push(`description = $${paramIndex++}`);
      values.push(description);
    }
    if (allowedFields.includes('status') && status !== undefined) {
      updates.push(`status = $${paramIndex++}`);
      values.push(status);
    }
    if (allowedFields.includes('priority') && priority !== undefined) {
      updates.push(`priority = $${paramIndex++}`);
      values.push(priority);
    }
    if (allowedFields.includes('due_date') && due_date !== undefined) {
      updates.push(`due_date = $${paramIndex++}`);
      values.push(due_date);
    }
    if (allowedFields.includes('assigned_to_user_id') && assigned_to_user_id !== undefined) {
      updates.push(`assigned_to_user_id = $${paramIndex++}`);
      values.push(assigned_to_user_id);
      // update assigner too
      updates.push(`assigned_by_user_id = $${paramIndex++}`);
      values.push(assigned_to_user_id ? user.userId : null);
    }

    if (updates.length === 0)
      return Response.json({ error: 'No fields to update' }, { status: 400 });

    updates.push(`updated_at = CURRENT_TIMESTAMP`);
    values.push(id);

    const query = `
      UPDATE tasks
      SET ${updates.join(', ')}
      WHERE id = $${paramIndex}
      RETURNING id, title, description, status, priority, due_date, created_at, updated_at,
                assigned_to_user_id, assigned_by_user_id
    `;

    const updatedTasks = await sql(query, values);
    if (updatedTasks.length === 0)
      return Response.json({ error: 'Task not found' }, { status: 404 });

    return Response.json({ success: true, task: updatedTasks[0] });
  } catch (error) {
    console.error('Update task error:', error);
    return Response.json({ error: 'Failed to update task' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = getUserFromToken(request);
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { id } = await params;

    // Admins can delete any task; others only their own
    let result;
    if (user.role === 'admin') {
      result = await sql`DELETE FROM tasks WHERE id = ${id} RETURNING id`;
    } else {
      result =
        await sql`DELETE FROM tasks WHERE id = ${id} AND user_id = ${user.userId} RETURNING id`;
    }

    if (result.length === 0) return Response.json({ error: 'Task not found' }, { status: 404 });

    return Response.json({ success: true });
  } catch (error) {
    console.error('Delete task error:', error);
    return Response.json({ error: 'Failed to delete task' }, { status: 500 });
  }
}
