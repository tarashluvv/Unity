import { NextRequest } from 'next/server';
import sql from '@/app/api/utils/sql';
import { verifyToken } from '@/app/api/utils/auth';

export async function GET(request: NextRequest) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    const user = await verifyToken(token);
    if (!user) {
      return Response.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const fileId = searchParams.get('file_id');

    if (!fileId) {
      return Response.json({ success: false, error: 'Missing file_id' }, { status: 400 });
    }

    const comments = await sql`
      SELECT 
        c.*,
        u.name as user_name,
        u.family_name as user_family_name,
        u.profile_photo_url
      FROM file_comments c
      JOIN users u ON c.user_id = u.id
      WHERE c.file_id = ${fileId}
      ORDER BY c.created_at ASC
    `;

    return Response.json({ success: true, comments });
  } catch (error) {
    console.error('Error fetching comments:', error);
    return Response.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    const user = await verifyToken(token);
    if (!user) {
      return Response.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { file_id, comment_text, parent_comment_id, mentions } = await request.json();

    if (!file_id || !comment_text) {
      return Response.json({ success: false, error: 'Missing required fields' }, { status: 400 });
    }

    const result = await sql`
      INSERT INTO file_comments (file_id, user_id, comment_text, parent_comment_id, mentions)
      VALUES (${file_id}, ${user.id}, ${comment_text}, ${parent_comment_id || null}, ${JSON.stringify(mentions || [])})
      RETURNING *
    `;

    const comment = result[0];

    // Send notifications to mentioned users
    if (mentions && mentions.length > 0) {
      const mentionedUsers = await sql`
        SELECT telegram_id, name FROM users WHERE id = ANY(${mentions})
      `;

      for (const mentionedUser of mentionedUsers) {
        if (mentionedUser.telegram_id) {
          await fetch(`${process.env.NEXT_PUBLIC_CREATE_BASE_URL || ''}/api/telegram/notify`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              chatId: mentionedUser.telegram_id,
              message: `💬 <b>${user.name || 'Пользователь'}</b> упомянул вас в комментарии:\n\n"${comment_text}"`,
            }),
          });
        }
      }
    }

    return Response.json({ success: true, comment });
  } catch (error) {
    console.error('Error creating comment:', error);
    return Response.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
