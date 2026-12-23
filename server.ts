import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import {
  rateLimiter,
  sanitizePayload,
  validateMediaPayload,
  securityHeaders,
} from './src/middleware/security.ts';
import { registerHealthAndInstitutionsRoutes } from './src/server/routes/healthAndInstitutionsRoutes.ts';
import { registerAuthRoutes } from './src/server/routes/authRoutes.ts';
import { registerStudentsRoutes } from './src/server/routes/studentsRoutes.ts';
import { registerAdmissionsRoutes } from './src/server/routes/admissionsRoutes.ts';
import { registerStaffAndTeachersRoutes } from './src/server/routes/staffAndTeachersRoutes.ts';
import { registerAttendanceAndExamsRoutes } from './src/server/routes/attendanceAndExamsRoutes.ts';
import { registerCmsRoutes } from './src/server/routes/cmsRoutes.ts';
import { registerPerformancesRoutes } from './src/server/routes/performancesRoutes.ts';
import { registerFinanceRoutes } from './src/server/routes/financeRoutes.ts';
import { registerMessagingRoutes } from './src/server/routes/messagingRoutes.ts';
import { registerMessagingControlRoutes } from './src/server/routes/messagingControlRoutes.ts';
import { registerSettingsBundleRoutes } from './src/server/routes/settingsBundleRoutes.ts';
import { registerSettingsDiaryRoutes } from './src/server/routes/settingsDiaryRoutes.ts';
import { registerSettingsCollectionsAndAssetRoutes } from './src/server/routes/settingsCollectionsAndAssetRoutes.ts';
import { registerDocumentEngineRoutes } from './src/server/routes/documentEngineRoutes.ts';
import { registerSystemSnapshotRoutes } from './src/server/routes/systemSnapshotRoutes.ts';
import { registerDomainsRoutes } from './src/server/routes/domainsRoutes.ts';
import { registerPublicWebsiteRoutes } from './src/server/routes/publicWebsiteRoutes.ts';
import { registerServerAuditRoutes } from './src/server/studentAdmissionAudit.ts';
import { isApprovedTenantHost, resolveInstitutionIdFromHost } from './src/db/tenant.ts';
import { getInstitutions, ensureHostMapHydrated } from './src/db/institutions.ts';
import {
  buildTenantManifestJson,
  injectTenantSeoIntoHtml,
  isTrustProxyEnabled,
  getTrustedRequestHost,
  getTrustedRequestProto,
} from './src/server/domainService.ts';
import './src/db/schemaBootstrap.ts';
import { seedDatabaseIfEmpty } from './src/db/seed.ts';
import { migrateLegacyStudentIdsIfNeeded } from './src/db/studentIdMigration.ts';

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  if (isTrustProxyEnabled()) {
    app.set('trust proxy', 1);
  }
  const rawPort = process.env.PORT;
  const listenTarget: string | number =
    rawPort && !/^\d+$/.test(rawPort) ? rawPort : Number(rawPort) || 3000;

  // 1. Enterprise Security Headers
  app.use(securityHeaders);

  // 2. Route-scoped body parsers: larger JSON ceiling only for backup snapshots; strict 5MB ceiling everywhere else
  app.use('/api/system/restore-snapshot', express.json({ limit: '20mb' }));
  app.use('/api/system/snapshots', express.json({ limit: '20mb' }));
  app.use(
    express.json({
      limit: '5mb',
      verify: (req, _res, buf) => {
        if (req.url && req.url.startsWith('/api/whatsapp/webhook')) {
          (req as any).rawBody = buf;
        }
      },
    })
  );
  app.use(express.urlencoded({ limit: '5mb', extended: true }));

  // Graceful JSON 413 / 400 malformed-JSON handler (never leaks Express stack traces)
  app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (err && (err.type === 'entity.too.large' || err.status === 413)) {
      return res.status(413).json({
        success: false,
        error: 'আপলোড করা ফাইল বা ডাটার সাইজ নির্ধারিত সীমার চেয়ে বড়। অনুগ্রহ করে ছোট ফাইল দিন।',
      });
    }
    if (err && err.type === 'entity.parse.failed') {
      return res.status(400).json({
        success: false,
        error: 'অনুরোধের JSON ফরম্যাট সঠিক নয়।',
      });
    }
    next(err);
  });

  // 3. Recursive anti-XSS payload sanitizer & global Base64 media guard
  app.use(sanitizePayload);
  app.use('/api/', validateMediaPayload);

  // 4. API Rate Limiting against DoS & Scraping (dedicated global bucket)
  app.use('/api/', rateLimiter(60000, 250, 'global_api'));

  // CORS & Preflight handling: strict same-origin / allowlisted origin validation (no wildcard on authenticated APIs)
  const configuredOrigins = new Set(
    [
      ...String(process.env.ALLOWED_ORIGINS || '').split(','),
      String(process.env.APP_URL || ''),
    ]
      .map((s) => s.trim().toLowerCase().replace(/\/+$/, ''))
      .filter(Boolean)
  );
  const isProdRuntime =
    process.env.NODE_ENV === 'production' ||
    Boolean(process.env.K_SERVICE) ||
    Boolean(process.env.RENDER);
  const allowLocalhostCors = !isProdRuntime || String(process.env.ALLOW_LOCALHOST_CORS || '').toLowerCase() === 'true';

  app.use((req, res, next) => {
    const requestOrigin = String(req.headers.origin || '').trim();
    let isAllowedOrigin = false;
    if (requestOrigin) {
      try {
        const parsedOrigin = new URL(requestOrigin);
        const normalizedOrigin = `${parsedOrigin.protocol}//${parsedOrigin.host}`.toLowerCase();
        const originHost = parsedOrigin.host.toLowerCase();
        const originHostname = parsedOrigin.hostname.toLowerCase();
        const reqHost = getTrustedRequestHost(req).toLowerCase();
        const reqHostname = reqHost.split(':')[0];

        if (
          (reqHost && originHost === reqHost) ||
          (reqHostname && originHostname === reqHostname) ||
          (allowLocalhostCors && (originHostname === 'localhost' || originHostname === '127.0.0.1')) ||
          isApprovedTenantHost(originHostname) ||
          configuredOrigins.has(normalizedOrigin)
        ) {
          isAllowedOrigin = true;
        }
      } catch {
        isAllowedOrigin = false;
      }

      if (isAllowedOrigin) {
        res.header('Access-Control-Allow-Origin', requestOrigin);
        res.header('Access-Control-Allow-Credentials', 'true');
        res.header('Vary', 'Origin');
        res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
        res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization, x-institution-id, x-session-token');
      }
    }
    if (req.method === 'OPTIONS') {
      return res.sendStatus(isAllowedOrigin || !requestOrigin ? 204 : 403);
    }
    next();
  });

  // Register modular domain API routes in original priority order
  registerHealthAndInstitutionsRoutes(app);
  registerAuthRoutes(app);
  registerStudentsRoutes(app);
  registerAdmissionsRoutes(app);
  registerStaffAndTeachersRoutes(app);
  registerAttendanceAndExamsRoutes(app);
  registerCmsRoutes(app);
  registerPerformancesRoutes(app);
  registerFinanceRoutes(app);
  registerMessagingRoutes(app);
  registerMessagingControlRoutes(app);
  registerSettingsBundleRoutes(app);
  registerSettingsCollectionsAndAssetRoutes(app);
  registerDocumentEngineRoutes(app);
  registerSettingsDiaryRoutes(app);
  registerSystemSnapshotRoutes(app);
  registerDomainsRoutes(app);
  registerPublicWebsiteRoutes(app);
  registerServerAuditRoutes(app);

  // Dynamic per-tenant PWA Web App Manifest (resolves trusted Host or ?inst=)
  app.get('/manifest.json', async (req, res) => {
    try {
      const rawHost = getTrustedRequestHost(req);
      await ensureHostMapHydrated(false);
      let hostInstId = resolveInstitutionIdFromHost(rawHost);
      if (!hostInstId && rawHost) {
        await ensureHostMapHydrated(true);
        hostInstId = resolveInstitutionIdFromHost(rawHost);
      }
      const queryInst = typeof req.query.inst === 'string' ? req.query.inst.trim() : '';
      const targetInstId = hostInstId || queryInst || 'inst-001';
      const list = await getInstitutions();
      const matched =
        list.find((i) => String(i.id || '').toLowerCase() === targetInstId.toLowerCase()) ||
        list[0];
      const manifest = buildTenantManifestJson(matched);
      res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
      res.setHeader(
        'Cache-Control',
        !hostInstId && queryInst ? 'private, no-cache' : 'public, max-age=300'
      );
      res.setHeader('Vary', 'Host, X-Forwarded-Host');
      return res.json(manifest);
    } catch {
      const fallbackPath = path.join(process.cwd(), 'public', 'manifest.json');
      if (fs.existsSync(fallbackPath)) {
        return res.sendFile(fallbackPath);
      }
      return res.status(404).end();
    }
  });

  // Final sanitized JSON error fallback for API routes (prevents leaking stack traces)
  app.use('/api/', (err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const status = typeof err?.status === 'number' && err.status >= 400 && err.status < 600 ? err.status : 500;
    console.error('Unhandled API middleware error:', err?.message || err);
    if (!res.headersSent) {
      res.status(status).json({
        success: false,
        error: status >= 500 ? 'অভ্যন্তরীণ সার্ভার ত্রুটি ঘটেছে।' : (err?.message || 'অনুরোধটি প্রক্রিয়াকরণ করা যায়নি।'),
      });
    }
  });

  // Helper to resolve host-bound institution for dynamic SEO/OpenGraph HTML meta tags
  const resolveHtmlForTenantHost = async (req: express.Request, rawHtml: string): Promise<string> => {
    try {
      const rawHost = getTrustedRequestHost(req);
      await ensureHostMapHydrated(false);
      let hostInstId = resolveInstitutionIdFromHost(rawHost);
      if (!hostInstId && rawHost) {
        await ensureHostMapHydrated(true);
        hostInstId = resolveInstitutionIdFromHost(rawHost);
      }
      if (!hostInstId) return rawHtml;
      const list = await getInstitutions();
      const matched = list.find((i) => String(i.id || '').toLowerCase() === hostInstId.toLowerCase());
      if (!matched) return rawHtml;
      const proto = getTrustedRequestProto(req);
      const canonicalOrigin = rawHost ? `${proto}://${rawHost}` : '';
      return injectTenantSeoIntoHtml(rawHtml, matched, canonicalOrigin);
    } catch {
      return rawHtml;
    }
  };

  const isHtmlNavigationPath = (req: express.Request): boolean => {
    const reqPath = req.path || '/';
    if (reqPath.startsWith('/api/') || reqPath.startsWith('/@') || reqPath.startsWith('/src/') || reqPath.startsWith('/node_modules/')) {
      return false;
    }
    const ext = path.extname(reqPath).toLowerCase();
    if (ext && ext !== '.html') {
      return false;
    }
    return Boolean(req.accepts('html'));
  };

  // Vite middleware for development; static dist serving when built in production
  const distPath = path.join(process.cwd(), 'dist');
  const distIndexHtml = path.join(distPath, 'index.html');
  const hasBuiltDist = fs.existsSync(distIndexHtml);
  const useStaticDist =
    hasBuiltDist &&
    (process.env.NODE_ENV === 'production' ||
      Boolean(process.env.K_SERVICE) ||
      Boolean(process.env.RENDER) ||
      Boolean(process.env.PASSENGER_APP_ENV));

  if (!useStaticDist) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        watch: null,
      },
      appType: 'spa',
    });

    // Inject per-tenant SEO/OG meta tags on SPA HTML navigation when accessed via custom domain/subdomain
    app.get('*', async (req, res, next) => {
      if (!isHtmlNavigationPath(req)) {
        return next();
      }
      try {
        const rawHost = getTrustedRequestHost(req);
        await ensureHostMapHydrated(false);
        let matchedId = resolveInstitutionIdFromHost(rawHost);
        if (!matchedId && rawHost) {
          await ensureHostMapHydrated(true);
          matchedId = resolveInstitutionIdFromHost(rawHost);
        }
        if (!matchedId) {
          return next();
        }
        const rawIndex = await fs.promises.readFile(path.join(process.cwd(), 'index.html'), 'utf-8');
        const transformed = await vite.transformIndexHtml(req.originalUrl || '/', rawIndex);
        const personalized = await resolveHtmlForTenantHost(req, transformed);
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('Vary', 'Host, X-Forwarded-Host');
        return res.status(200).send(personalized);
      } catch {
        return next();
      }
    });

    app.use(vite.middlewares);
  } else {
    const NO_CACHE_STATIC_FILES = new Set([
      'index.html',
      'sw.js',
      'registerSW.js',
      'push-sw.js',
      'manifest.webmanifest',
    ]);
    app.use(
      express.static(distPath, {
        index: false,
        setHeaders: (res, filePath) => {
          const baseName = path.basename(filePath);
          if (NO_CACHE_STATIC_FILES.has(baseName)) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
            res.setHeader('Pragma', 'no-cache');
            res.setHeader('Expires', '0');
          }
        },
      })
    );
    app.get('*', async (req, res) => {
      if (!isHtmlNavigationPath(req)) {
        return res.status(404).end();
      }
      if (fs.existsSync(distIndexHtml)) {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.setHeader('Pragma', 'no-cache');
        res.setHeader('Expires', '0');
        try {
          const rawHtml = await fs.promises.readFile(distIndexHtml, 'utf-8');
          const personalized = await resolveHtmlForTenantHost(req, rawHtml);
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          res.setHeader('Vary', 'Host, X-Forwarded-Host');
          return res.status(200).send(personalized);
        } catch {
          return res.sendFile(distIndexHtml);
        }
      } else {
        res.status(503).send('Application is starting up, please refresh in a moment.');
      }
    });
  }

  const onServerListening = () => {
    console.log(`Server running on ${typeof listenTarget === 'string' ? listenTarget : `http://localhost:${listenTarget}`}`);
    const triggerBootstrapAndSeed = (allowRetry: boolean) => {
      seedDatabaseIfEmpty()
        .then(async (ok) => {
          await migrateLegacyStudentIdsIfNeeded().catch((migErr: any) => {
            console.warn('[migration] Student ID migration notice:', migErr?.message || migErr);
          });
          if (!ok && allowRetry) {
            setTimeout(() => triggerBootstrapAndSeed(false), 8000);
          }
        })
        .catch(async (err: any) => {
          console.warn('[seed] SQL seed skipped or failed (fallback active):', err?.message || err);
          await migrateLegacyStudentIdsIfNeeded().catch((migErr: any) => {
            console.warn('[migration] Student ID fallback migration notice:', migErr?.message || migErr);
          });
          if (allowRetry) {
            setTimeout(() => triggerBootstrapAndSeed(false), 8000);
          }
        });
    };
    setTimeout(() => triggerBootstrapAndSeed(true), 250);
  };

  const server =
    typeof listenTarget === 'string' || Boolean(process.env.PASSENGER_APP_ENV)
      ? app.listen(listenTarget, onServerListening)
      : app.listen(listenTarget, '0.0.0.0', onServerListening);

  server.on('error', (err: any) => {
    console.warn('Server listen notice:', err?.message || err);
  });
}

startServer();
