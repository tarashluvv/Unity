import { NextRequest } from 'next/server';
import { requireAuth, isAuthResponse } from '@/app/api/utils/auth';

export async function GET(request: NextRequest) {
  const auth = requireAuth(request);
  if (isAuthResponse(auth)) return auth;

  try {
    const searchParams = request.nextUrl.searchParams;
    const type = searchParams.get('type'); // 'campaign', 'city', or 'file'
    const id = searchParams.get('id');
    const size = searchParams.get('size') || '300';

    if (!type || !id) {
      return Response.json({ error: 'Type and ID are required' }, { status: 400 });
    }

    const baseUrl = process.env.NEXT_PUBLIC_CREATE_APP_URL || 'http://localhost:3000';
    let targetUrl = '';

    if (type === 'campaign') {
      targetUrl = `${baseUrl}/?qr=campaign&campaignId=${id}`;
    } else if (type === 'city') {
      targetUrl = `${baseUrl}/?qr=city&cityId=${id}`;
    } else if (type === 'file') {
      // Unique URL per file — encodes fileId so the scanner can deep-link to it
      targetUrl = `${baseUrl}/?qr=file&fileId=${id}`;
    } else {
      return Response.json({ error: 'Invalid type' }, { status: 400 });
    }

    const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&data=${encodeURIComponent(targetUrl)}&bgcolor=1c1c1e&color=d7d7d7&margin=10`;

    return Response.json({ qrUrl, targetUrl, success: true });
  } catch (error) {
    console.error('Error generating QR code:', error);
    return Response.json({ error: 'Failed to generate QR code' }, { status: 500 });
  }
}
