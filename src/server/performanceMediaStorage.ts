import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { Readable } from 'stream';
import type { Request, Response } from 'express';
import { isSafeExternalGatewayUrl } from './financeValidators.ts';

interface S3MediaStorageConfig {
  endpoint: string;
  bucket: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  keyPrefix: string;
}

const SAFE_TENANT_RE = /^[a-zA-Z0-9_-]{1,64}$/;
const SAFE_VIDEO_FILE_RE = /^[a-zA-Z0-9_.-]+\.(mp4|webm|mov)$/i;

function resolveS3Config(): S3MediaStorageConfig | null {
  const provider = String(process.env.MEDIA_STORAGE_PROVIDER || 'local').trim().toLowerCase();
  if (provider !== 's3' && provider !== 'r2' && provider !== 'gcs') {
    return null;
  }
  const endpoint = String(process.env.MEDIA_S3_ENDPOINT || '').trim().replace(/\/+$/, '');
  const bucket = String(process.env.MEDIA_S3_BUCKET || '').trim();
  const region = String(process.env.MEDIA_S3_REGION || 'auto').trim() || 'auto';
  const accessKeyId = String(process.env.MEDIA_S3_ACCESS_KEY_ID || '').trim();
  const secretAccessKey = String(process.env.MEDIA_S3_SECRET_ACCESS_KEY || '').trim();
  const keyPrefix = String(process.env.MEDIA_S3_KEY_PREFIX || 'performances')
    .trim()
    .replace(/^\/+|\/+$/g, '');

  if (!endpoint || !bucket || !accessKeyId || !secretAccessKey) {
    return null;
  }
  if (!isSafeExternalGatewayUrl(endpoint)) {
    console.warn('[media-storage] Blocked unsafe MEDIA_S3_ENDPOINT; falling back to local disk storage.');
    return null;
  }
  return { endpoint, bucket, region, accessKeyId, secretAccessKey, keyPrefix };
}

export function isCloudMediaStorageActive(): boolean {
  return resolveS3Config() !== null;
}

function resolveLocalVideoPath(rawTenant: string, rawFile: string): { perfDir: string; targetFile: string } | null {
  if (!SAFE_TENANT_RE.test(rawTenant) || !SAFE_VIDEO_FILE_RE.test(rawFile)) {
    return null;
  }
  const baseUploadsDir = path.resolve(process.cwd(), 'data', 'uploads');
  const perfDir = path.resolve(baseUploadsDir, rawTenant, 'performances');
  const targetFile = path.resolve(perfDir, rawFile);
  if (!perfDir.startsWith(baseUploadsDir + path.sep) || !targetFile.startsWith(perfDir + path.sep)) {
    return null;
  }
  return { perfDir, targetFile };
}

function buildObjectKey(cfg: S3MediaStorageConfig, rawTenant: string, rawFile: string): string {
  const prefix = cfg.keyPrefix ? `${cfg.keyPrefix}/` : '';
  return `${prefix}${rawTenant}/${rawFile}`;
}

function sha256Hex(input: Buffer | string): string {
  return crypto.createHash('sha256').update(input).digest('hex');
}

function hmacSha256(key: Buffer | string, data: string): Buffer {
  return crypto.createHmac('sha256', key).update(data, 'utf8').digest();
}

function encodeS3UriPath(rawPath: string): string {
  return rawPath
    .split('/')
    .map((segment) => encodeURIComponent(segment).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`))
    .join('/');
}

function buildSignedS3Request(params: {
  cfg: S3MediaStorageConfig;
  method: 'PUT' | 'GET' | 'DELETE';
  objectKey: string;
  payloadHash: string;
  extraHeaders?: Record<string, string>;
}): { url: string; headers: Record<string, string> } {
  const { cfg, method, objectKey, payloadHash, extraHeaders = {} } = params;
  const endpointUrl = new URL(cfg.endpoint);
  const canonicalPath = encodeS3UriPath(`/${cfg.bucket}/${objectKey}`.replace(/\/+/g, '/'));
  const url = `${endpointUrl.origin}${canonicalPath}`;

  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);

  const rawHeaders: Record<string, string> = {
    host: endpointUrl.host,
    'x-amz-content-sha256': payloadHash,
    'x-amz-date': amzDate,
  };
  for (const [k, v] of Object.entries(extraHeaders)) {
    if (v) rawHeaders[k.toLowerCase()] = v.trim();
  }

  const sortedHeaderKeys = Object.keys(rawHeaders).sort();
  const canonicalHeaders = sortedHeaderKeys.map((k) => `${k}:${rawHeaders[k]}\n`).join('');
  const signedHeaders = sortedHeaderKeys.join(';');
  const canonicalRequest = [
    method,
    canonicalPath,
    '',
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join('\n');

  const credentialScope = `${dateStamp}/${cfg.region}/s3/aws4_request`;
  const stringToSign = ['AWS4-HMAC-SHA256', amzDate, credentialScope, sha256Hex(canonicalRequest)].join('\n');

  const kDate = hmacSha256(`AWS4${cfg.secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, cfg.region);
  const kService = hmacSha256(kRegion, 's3');
  const kSigning = hmacSha256(kService, 'aws4_request');
  const signature = crypto.createHmac('sha256', kSigning).update(stringToSign, 'utf8').digest('hex');

  const headers: Record<string, string> = {
    'x-amz-content-sha256': payloadHash,
    'x-amz-date': amzDate,
    Authorization: `AWS4-HMAC-SHA256 Credential=${cfg.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
  };
  for (const [k, v] of Object.entries(extraHeaders)) {
    if (v) headers[k] = v.trim();
  }
  return { url, headers };
}

export async function putPerformanceVideoObject(params: {
  tenantDir: string;
  fileName: string;
  buffer: Buffer;
  contentType: string;
}): Promise<{ storage: 's3' | 'local' }> {
  const { tenantDir, fileName, buffer, contentType } = params;
  const localPaths = resolveLocalVideoPath(tenantDir, fileName);
  if (!localPaths) {
    throw new Error('Invalid tenant storage path or file name');
  }

  const s3 = resolveS3Config();
  if (s3) {
    const objectKey = buildObjectKey(s3, tenantDir, fileName);
    const { url, headers } = buildSignedS3Request({
      cfg: s3,
      method: 'PUT',
      objectKey,
      payloadHash: sha256Hex(buffer),
      extraHeaders: { 'content-type': contentType },
    });
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 25_000);
    try {
      const putRes = await fetch(url, {
        method: 'PUT',
        redirect: 'error',
        headers,
        body: new Uint8Array(buffer),
        signal: controller.signal,
      });
      if (!putRes.ok) {
        throw new Error(`Cloud storage upload failed (HTTP ${putRes.status})`);
      }
      return { storage: 's3' };
    } finally {
      clearTimeout(timer);
    }
  }

  await fs.promises.mkdir(localPaths.perfDir, { recursive: true });
  await fs.promises.writeFile(localPaths.targetFile, buffer);
  return { storage: 'local' };
}

export async function deletePerformanceVideoObject(tenantDir: string, fileName: string): Promise<void> {
  const localPaths = resolveLocalVideoPath(tenantDir, fileName);
  if (!localPaths) return;

  const s3 = resolveS3Config();
  if (s3) {
    try {
      const objectKey = buildObjectKey(s3, tenantDir, fileName);
      const { url, headers } = buildSignedS3Request({
        cfg: s3,
        method: 'DELETE',
        objectKey,
        payloadHash: sha256Hex(''),
      });
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 10_000);
      try {
        await fetch(url, { method: 'DELETE', redirect: 'error', headers, signal: controller.signal });
      } finally {
        clearTimeout(timer);
      }
    } catch {
      // Best-effort cloud cleanup
    }
  }

  try {
    if (fs.existsSync(localPaths.targetFile)) {
      await fs.promises.unlink(localPaths.targetFile);
    }
  } catch {
    // Best-effort local cleanup
  }
}

export function resolveVideoContentType(fileName: string): string {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.webm')) return 'video/webm';
  if (lower.endsWith('.mov')) return 'video/quicktime';
  return 'video/mp4';
}

export async function streamPerformanceVideoObject(params: {
  tenantDir: string;
  fileName: string;
  req: Request;
  res: Response;
  isPublicStream: boolean;
}): Promise<boolean> {
  const { tenantDir, fileName, req, res, isPublicStream } = params;
  const localPaths = resolveLocalVideoPath(tenantDir, fileName);
  if (!localPaths) {
    res.status(403).json({ success: false, error: 'Forbidden' });
    return true;
  }

  const contentType = resolveVideoContentType(fileName);
  const rangeHeader = typeof req.headers.range === 'string' ? req.headers.range.trim() : '';
  const cacheControl = isPublicStream ? 'public, max-age=86400' : 'private, no-store';

  const s3 = resolveS3Config();
  if (s3) {
    try {
      const objectKey = buildObjectKey(s3, tenantDir, fileName);
      const { url, headers } = buildSignedS3Request({
        cfg: s3,
        method: 'GET',
        objectKey,
        payloadHash: sha256Hex(''),
        extraHeaders: rangeHeader ? { range: rangeHeader } : undefined,
      });
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 20_000);
      const upstream = await fetch(url, {
        method: 'GET',
        redirect: 'error',
        headers,
        signal: controller.signal,
      }).finally(() => clearTimeout(timer));

      if (upstream.status === 200 || upstream.status === 206) {
        const outHeaders: Record<string, string> = {
          'Content-Type': upstream.headers.get('content-type') || contentType,
          'Accept-Ranges': 'bytes',
          'Cache-Control': cacheControl,
        };
        const contentLength = upstream.headers.get('content-length');
        const contentRange = upstream.headers.get('content-range');
        if (contentLength) outHeaders['Content-Length'] = contentLength;
        if (contentRange) outHeaders['Content-Range'] = contentRange;
        res.writeHead(upstream.status, outHeaders);
        if (upstream.body) {
          const nodeStream = Readable.fromWeb(upstream.body as any);
          nodeStream.on('error', () => {
            if (!res.headersSent) res.status(500).end();
          });
          nodeStream.pipe(res);
        } else {
          res.end();
        }
        return true;
      }
      if (upstream.status === 416) {
        const contentRange = upstream.headers.get('content-range');
        if (contentRange) res.setHeader('Content-Range', contentRange);
        res.status(416).end();
        return true;
      }
      // On 404 in cloud bucket, fall through to check local disk for pre-migration files
    } catch {
      // Fall through to local disk if present
    }
  }

  if (!fs.existsSync(localPaths.targetFile)) {
    res.status(404).json({ success: false, error: 'ভিডিও ফাইলটি খুঁজে পাওয়া যায়নি।' });
    return true;
  }

  const stat = await fs.promises.stat(localPaths.targetFile);
  const fileSize = stat.size;
  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Content-Type', contentType);
  res.setHeader('Cache-Control', cacheControl);

  if (rangeHeader) {
    const rangeMatch = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader);
    if (!rangeMatch || (!rangeMatch[1] && !rangeMatch[2])) {
      res.status(416).setHeader('Content-Range', `bytes */${fileSize}`);
      res.end();
      return true;
    }
    let start: number;
    let end: number;
    if (!rangeMatch[1] && rangeMatch[2]) {
      const suffixLen = parseInt(rangeMatch[2], 10);
      if (!Number.isFinite(suffixLen) || suffixLen <= 0) {
        res.status(416).setHeader('Content-Range', `bytes */${fileSize}`);
        res.end();
        return true;
      }
      start = Math.max(0, fileSize - suffixLen);
      end = fileSize - 1;
    } else {
      start = parseInt(rangeMatch[1], 10);
      const parsedEnd = rangeMatch[2]
        ? parseInt(rangeMatch[2], 10)
        : Math.min(start + 2 * 1024 * 1024 - 1, fileSize - 1);
      end = Math.min(parsedEnd, fileSize - 1);
    }
    if (Number.isNaN(start) || Number.isNaN(end) || start < 0 || start >= fileSize || end < start) {
      res.status(416).setHeader('Content-Range', `bytes */${fileSize}`);
      res.end();
      return true;
    }
    const chunkSize = end - start + 1;
    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${fileSize}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': chunkSize,
      'Content-Type': contentType,
    });
    const stream = fs.createReadStream(localPaths.targetFile, { start, end });
    stream.on('error', () => {
      if (!res.headersSent) res.status(500).end();
    });
    stream.pipe(res);
    return true;
  }

  res.writeHead(200, {
    'Content-Length': fileSize,
    'Content-Type': contentType,
    'Accept-Ranges': 'bytes',
  });
  const stream = fs.createReadStream(localPaths.targetFile);
  stream.on('error', () => {
    if (!res.headersSent) res.status(500).end();
  });
  stream.pipe(res);
  return true;
}
