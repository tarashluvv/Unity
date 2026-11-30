import { NextRequest } from 'next/server';
import sql from '@/app/api/utils/sql';
import { verifyToken } from '@/app/api/utils/auth';

const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;

export async function POST(request: NextRequest) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    const user = await verifyToken(token);
    if (!user) {
      return Response.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { task_id, notification_type } = await request.json();

    if (!task_id || !notification_type) {
      return Response.json({ success: false, error: 'Missing required fields' }, { status: 400 });
    }

    // For 'assigned' notifications, notify the ASSIGNEE.
    // For other types, notify the task creator.
    let tasks;
    if (notification_type === 'assigned') {
      tasks = await sql`
        SELECT t.*,
               assignee.telegram_id AS telegram_id,
               assignee.name        AS assigned_to_name
        FROM tasks t
        JOIN users assignee ON assignee.id = t.assigned_to_user_id
        WHERE t.id = ${task_id}
      `;
    } else {
      tasks = await sql`
        SELECT t.*,
               creator.telegram_id AS telegram_id,
               creator.name        AS user_name
        FROM tasks t
        JOIN users creator ON creator.id = t.user_id
        WHERE t.id = ${task_id}
      `;
    }

    if (tasks.length === 0) {
      return Response.json(
        { success: false, error: 'Task not found or no assignee' },
        { status: 404 }
      );
    }

    const task = tasks[0];

    if (!task.telegram_id) {
      return Response.json(
        { success: false, error: 'Target user has no Telegram ID' },
        { status: 400 }
      );
    }

    let message = '';

    if (notification_type === 'assigned') {
      message = `✅ <b>Вам назначена новая задача</b>\n\n📋 ${task.title}\n👤 Назначил: ${user.name || 'Администратор'}\n\n${task.description ? `📝 ${task.description}\n\n` : ''}Откройте приложение для подробностей.`;
    } else if (notification_type === 'deadline') {
      const dueDate = task.due_date
        ? new Date(task.due_date).toLocaleDateString('ru-RU')
        : 'Не указан';
      message = `⏰ <b>Напоминание о задаче</b>\n\n📋 ${task.title}\n⏳ Срок: ${dueDate}\n\nНе забудьте выполнить задачу вовремя!`;
    } else if (notification_type === 'completed') {
      message = `✅ <b>Задача выполнена</b>\n\n📋 ${task.title}\n\nОтличная работа!`;
    }

    if (!TELEGRAM_BOT_TOKEN) {
      return Response.json({ success: false, error: 'Bot token not configured' }, { status: 500 });
    }

    const telegramUrl = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`;
    const response = await fetch(telegramUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: task.telegram_id,
        text: message,
        parse_mode: 'HTML',
      }),
    });

    const data = await response.json();

    if (!data.ok) {
      console.error('Telegram API error:', data);
      return Response.json({ success: false, error: data.description }, { status: 500 });
    }

    return Response.json({ success: true, messageId: data.result.message_id });
  } catch (error) {
    console.error('Error sending task notification:', error);
    return Response.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
