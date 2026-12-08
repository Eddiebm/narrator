export const runtime = 'nodejs';
export const maxDuration = 30;

import { NextRequest, NextResponse } from 'next/server';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

function getClient() {
  const accountId = process.env.R2_ACCOUNT_ID;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
  if (!accountId || !accessKeyId || !secretAccessKey) return null;
  return new S3Client({
    region: 'auto',
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId, secretAccessKey },
  });
}

export async function POST(req: NextRequest) {
  const client = getClient();
  if (!client) {
    return NextResponse.json({ error: 'R2 not configured' }, { status: 503 });
  }

  const { key, contentType = 'application/zip' } = await req.json() as {
    key: string;
    contentType?: string;
  };
  if (!key) return NextResponse.json({ error: 'Missing key' }, { status: 400 });

  const bucket = process.env.R2_BUCKET_NAME;
  if (!bucket) return NextResponse.json({ error: 'R2_BUCKET_NAME not set' }, { status: 503 });

  const command = new PutObjectCommand({ Bucket: bucket, Key: key, ContentType: contentType });
  const presignedUrl = await getSignedUrl(client, command, { expiresIn: 3600 });

  const publicBase = (process.env.R2_PUBLIC_URL ?? '').replace(/\/$/, '');
  const publicUrl = `${publicBase}/${key}`;

  return NextResponse.json({ presignedUrl, publicUrl });
}
