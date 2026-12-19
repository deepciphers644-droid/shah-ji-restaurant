import type { NextFunction, Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ApiError } from '../utils/apiError.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distDir = path.resolve(__dirname, '../../../frontend/dist');

export function hasFrontendDist(): boolean {
  return fs.existsSync(path.join(distDir, 'index.html'));
}

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ico': 'image/x-icon',
};

const COMPRESSIBLE_EXTS = new Set(['.js', '.css', '.html', '.svg', '.json']);
const IMMUTABLE_CACHE = 'public, max-age=31536000, immutable';
const HTML_CACHE = 'no-cache, must-revalidate';

function isImmutablePath(reqPath: string): boolean {
  return (
    reqPath.startsWith('/assets/') ||
    reqPath.startsWith('/images/') ||
    reqPath.startsWith('/fonts/')
  );
}

function sendPrecompressedOrFile(
  req: Request,
  res: Response,
  filePath: string,
  cacheControl: string,
): boolean {
  if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
    return false;
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] ?? 'application/octet-stream';
  res.setHeader('Content-Type', contentType);
  res.setHeader('Cache-Control', cacheControl);

  if (COMPRESSIBLE_EXTS.has(ext)) {
    const acceptEncoding = req.headers['accept-encoding'] ?? '';
    const accepts = Array.isArray(acceptEncoding)
      ? acceptEncoding.join(',')
      : acceptEncoding;

    if (accepts.includes('br') && fs.existsSync(`${filePath}.br`)) {
      res.setHeader('Content-Encoding', 'br');
      res.setHeader('Vary', 'Accept-Encoding');
      res.sendFile(`${filePath}.br`);
      return true;
    }

    if (accepts.includes('gzip') && fs.existsSync(`${filePath}.gz`)) {
      res.setHeader('Content-Encoding', 'gzip');
      res.setHeader('Vary', 'Accept-Encoding');
      res.sendFile(`${filePath}.gz`);
      return true;
    }
  }

  res.sendFile(filePath);
  return true;
}

export function staticSpaMiddleware(req: Request, res: Response, next: NextFunction): void {
  if (
    req.path === '/api' ||
    req.path.startsWith('/api/') ||
    req.path === '/socket.io' ||
    req.path.startsWith('/socket.io/')
  ) {
    next();
    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    next();
    return;
  }

  let reqPath: string;
  try {
    reqPath = decodeURIComponent(req.path);
  } catch {
    next(ApiError.badRequest('Malformed request path', 'INVALID_PATH'));
    return;
  }

  if (reqPath === '/' || reqPath === '/index.html') {
    const indexPath = path.join(distDir, 'index.html');
    if (sendPrecompressedOrFile(req, res, indexPath, HTML_CACHE)) {
      return;
    }
  }

  const safeRelative = path.normalize(reqPath).replace(/^(\.\.(\/|\\|$))+/, '').replace(/^\/+/, '');
  const targetFile = path.resolve(distDir, safeRelative);

  if (targetFile.startsWith(distDir + path.sep)) {
    const cacheHeader = isImmutablePath(reqPath) ? IMMUTABLE_CACHE : HTML_CACHE;
    if (sendPrecompressedOrFile(req, res, targetFile, cacheHeader)) {
      return;
    }
  }

  // SPA fallback for client routes
  if (!path.extname(reqPath)) {
    const indexPath = path.join(distDir, 'index.html');
    if (sendPrecompressedOrFile(req, res, indexPath, HTML_CACHE)) {
      return;
    }
  }

  next();
}
