import { NextRequest } from 'next/server';
import { requireAuth, isAuthResponse } from '@/app/api/utils/auth';
import { promises as fs } from 'fs';
import path from 'path';
import crypto from 'crypto';

const UPLOADCARE_PUBLIC_KEY = process.env.EXPO_PUBLIC_UPLOADCARE_PUBLIC_KEY;
const FILE_STORAGE_DIR = process.env.FILE_STORAGE_DIR;

async function saveLocal(file: File) {
  const dir = FILE_STORAGE_DIR || path.join(process.cwd(), 'uploads');
  await fs.mkdir(dir, { recursive: true });
  const ext = path.extname(file.name) || '';
  const name = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
  const full = path.join(dir, name);
  const buf = Buffer.from(await file.arrayBuffer());
  await fs.writeFile(full, buf);
  const url = `/api/files/raw/${encodeURIComponent(name)}`;
  return { url, file_id: name, mimeType: file.type || null, storage_path: full, size: buf.length };
}

export async function POST(request: NextRequest) {
  const auth = requireAuth(request);
  if (isAuthResponse(auth)) return auth;

  try {
    const contentType = request.headers.get('content-type') || '';
    let fileToUpload: File | Blob | null = null;
    let fileName = 'file';

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      const file = formData.get('file');
      if (!file || !(file instanceof File)) return Response.json({ error: 'No file provided' }, { status: 400 });
      fileToUpload = file;
      fileName = file.name;
    } else if (contentType.includes('application/json')) {
      const body = await request.json();
      if (body.url) {
        const urlResponse = await fetch(body.url);
        if (!urlResponse.ok) return Response.json({ error: 'Failed to fetch file from URL' }, { status: 400 });
        const blob = await urlResponse.blob();
        fileToUpload = new File([blob], body.url.split('/').pop() || 'file', { type: blob.type });
        fileName = (fileToUpload as File).name;
      } else {
        return Response.json({ error: 'Invalid request body' }, { status: 400 });
      }
    } else {
      const buffer = await request.arrayBuffer();
      fileToUpload = new File([buffer], 'file');
    }

    if (!(fileToUpload instanceof File)) fileToUpload = new File([fileToUpload], fileName);

    // Prefer local storage for self-hosted deployment
    if (FILE_STORAGE_DIR || !UPLOADCARE_PUBLIC_KEY) {
      const saved = await saveLocal(fileToUpload as File);
      return Response.json(saved);
    }

    const uploadFormData = new FormData();
    uploadFormData.append('UPLOADCARE_PUB_KEY', UPLOADCARE_PUBLIC_KEY);
    uploadFormData.append('UPLOADCARE_STORE', '1');
    uploadFormData.append('file', fileToUpload, fileName);

    const uploadResponse = await fetch('https://upload.uploadcare.com/base/', { method: 'POST', body: uploadFormData });
    const uploadData = await uploadResponse.json();
    if (!uploadResponse.ok || !uploadData.file) {
      return Response.json({ error: uploadData.error || 'Upload failed' }, { status: uploadResponse.status });
    }
    return Response.json({ url: `https://ucarecdn.com/${uploadData.file}/`, mimeType: uploadData.mime_type || null, file_id: uploadData.file });
  } catch (error) {
    console.error('[Upload] Unhandled error:', error);
    return Response.json({ error: error instanceof Error ? error.message : 'Upload failed' }, { status: 500 });
  }
}
