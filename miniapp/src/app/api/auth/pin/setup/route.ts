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

    if (!pin || pin.length !== 4 || !/^\d{4}$/.test(pin)) {
      return Response.json({ error: 'PIN must be exactly 4 digits' }, { status: 400 });
    }

    // Hash the PIN
    const pinHash = await bcrypt.hash(pin, 10);

    // Update user's PIN
    await sql`
      UPDATE users 
      SET pin_hash = ${pinHash}, updated_at = CURRENT_TIMESTAMP
      WHERE id = ${decoded.userId}
    `;

    return Response.json({ success: true, message: 'PIN set successfully' });
  } catch (error) {
    console.error('PIN setup error:', error);
    return Response.json({ error: 'Failed to set PIN' }, { status: 500 });
  }
}
