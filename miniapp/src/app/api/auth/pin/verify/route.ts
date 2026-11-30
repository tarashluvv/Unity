import { NextRequest } from 'next/server';
import sql from '@/app/api/utils/sql';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { getJwtSecret } from '@/app/api/utils/auth';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { pin } = body;
    const authHeader = request.headers.get('authorization');

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const token = authHeader.substring(7);

    let decoded: any;
    try {
      decoded = jwt.verify(token, getJwtSecret());
    } catch {
      return Response.json({ error: 'Invalid token' }, { status: 401 });
    }

    if (!pin || pin.length !== 4) {
      return Response.json({ error: 'Invalid PIN format' }, { status: 400 });
    }

    // Get user's PIN hash
    const users = await sql`
      SELECT id, pin_hash FROM users WHERE id = ${decoded.userId}
    `;

    if (users.length === 0) {
      return Response.json({ error: 'User not found' }, { status: 404 });
    }

    const user = users[0];

    if (!user.pin_hash) {
      return Response.json({ error: 'PIN not set' }, { status: 400 });
    }

    // Verify PIN
    const isValid = await bcrypt.compare(pin, user.pin_hash);

    if (!isValid) {
      return Response.json({ error: 'Invalid PIN', success: false }, { status: 401 });
    }

    return Response.json({ success: true, message: 'PIN verified successfully' });
  } catch (error) {
    console.error('PIN verification error:', error);
    return Response.json({ error: 'Failed to verify PIN' }, { status: 500 });
  }
}
