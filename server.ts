import express from 'express';
import type { Request, Response } from 'express';
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import path from 'node:path';
import { INITIAL_EXHIBITS } from './src/types/museum.ts';

const PORT = 3000;
const HOST = '0.0.0.0';

const UPLOADS_DIR = path.resolve(process.cwd(), 'public', 'uploads');
const EXHIBITS_JSON_PATH = path.resolve(UPLOADS_DIR, 'exhibits.json');

const VALID_EXHIBIT_IDS = new Set(INITIAL_EXHIBITS.map((ex) => ex.id));
const VALID_VARIANTS = new Set([
  'guadalajara_cathedral',
  'orchid_mantis',
  'strawberry_figurine',
  'mobius',
  'geode',
  'chalk_heart_stone',
  'butterfly_specimen',
  'portrait_plaque',
  'stele',
  'sundial_spire',
  'bagel_lump',
  'frog_seats',
  'demie_poupee',
  'chessboard',
  'xenomorph',
]);

interface StoredExhibitPatch {
  title?: string;
  artistOrOrigin?: string;
  year?: string;
  medium?: string;
  description?: string;
  customImageUrl?: string;
  artifactVariant?: string;
  isPlaceholder?: boolean;
}

const MAX_DATA_URL_BYTES = 8 * 1024 * 1024; // 8 MB decoded limit

function ensureSafeExhibitId(rawId: unknown): string | null {
  if (typeof rawId !== 'string') return null;
  if (!/^[a-z0-9-]+$/.test(rawId)) return null;
  if (!VALID_EXHIBIT_IDS.has(rawId)) return null;
  return rawId;
}

function resolveInsideUploads(filename: string): string | null {
  const safeName = path.basename(filename);
  const resolved = path.resolve(UPLOADS_DIR, safeName);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
    return null;
  }
  return resolved;
}

function detectImageExtension(buf: Buffer, declaredMime: string): string | null {
  // Check magic bytes to guarantee actual raster image payload
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'jpg';
  }
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47
  ) {
    return 'png';
  }
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }
  if (declaredMime === 'jpeg' || declaredMime === 'jpg') return null;
  return null;
}

async function ensureUploadsDir(): Promise<void> {
  await fs.mkdir(UPLOADS_DIR, { recursive: true });
}

async function readSavedMap(): Promise<Record<string, StoredExhibitPatch>> {
  try {
    const raw = await fs.readFile(EXHIBITS_JSON_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Record<string, StoredExhibitPatch>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

async function writeSavedMap(
  map: Record<string, StoredExhibitPatch>
): Promise<void> {
  await ensureUploadsDir();
  const target = resolveInsideUploads('exhibits.json');
  if (!target) return;
  await fs.writeFile(target, JSON.stringify(map, null, 2), 'utf8');
}

function sanitizeText(val: unknown, maxLen = 600): string | undefined {
  if (typeof val !== 'string') return undefined;
  return val.slice(0, maxLen);
}

async function saveDataUrlImageForExhibit(
  id: string,
  dataUrl: string
): Promise<string | null> {
  const match = /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(
    dataUrl
  );
  if (!match) return null;

  const declaredExt = match[1].toLowerCase();
  const b64 = match[2];
  if (b64.length > MAX_DATA_URL_BYTES * 1.4) return null;

  const buf = Buffer.from(b64, 'base64');
  if (buf.length === 0 || buf.length > MAX_DATA_URL_BYTES) return null;

  const ext = detectImageExtension(buf, declaredExt);
  if (!ext) return null;

  await ensureUploadsDir();
  // Clean up any prior extension for this exhibit ID
  for (const oldExt of ['jpg', 'png', 'webp']) {
    const oldPath = resolveInsideUploads(`${id}.${oldExt}`);
    if (oldPath && oldExt !== ext && fsSync.existsSync(oldPath)) {
      await fs.unlink(oldPath).catch(() => {});
    }
  }

  const filename = `${id}.${ext}`;
  const destPath = resolveInsideUploads(filename);
  if (!destPath) return null;

  await fs.writeFile(destPath, buf);
  return `/uploads/${filename}`;
}

async function applyPatchToSavedMap(
  saved: Record<string, StoredExhibitPatch>,
  id: string,
  payload: Record<string, unknown>
): Promise<void> {
  const existing = saved[id] ?? {};
  const next: StoredExhibitPatch = { ...existing };

  const title = sanitizeText(payload.title, 180);
  const artistOrOrigin = sanitizeText(payload.artistOrOrigin, 180);
  const year = sanitizeText(payload.year, 80);
  const medium = sanitizeText(payload.medium, 240);
  const description = sanitizeText(payload.description, 1200);

  if (title !== undefined) next.title = title;
  if (artistOrOrigin !== undefined) next.artistOrOrigin = artistOrOrigin;
  if (year !== undefined) next.year = year;
  if (medium !== undefined) next.medium = medium;
  if (description !== undefined) next.description = description;

  if (
    typeof payload.artifactVariant === 'string' &&
    VALID_VARIANTS.has(payload.artifactVariant)
  ) {
    next.artifactVariant = payload.artifactVariant;
  }

  if (typeof payload.isPlaceholder === 'boolean') {
    next.isPlaceholder = payload.isPlaceholder;
  }

  if (typeof payload.customImageUrl === 'string') {
    if (payload.customImageUrl.startsWith('data:image/')) {
      const publicUrl = await saveDataUrlImageForExhibit(
        id,
        payload.customImageUrl
      );
      if (publicUrl) {
        next.customImageUrl = publicUrl;
        next.isPlaceholder = false;
      }
    } else if (/^\/uploads\/[a-z0-9-]+\.(jpg|png|webp)$/.test(payload.customImageUrl)) {
      const checkFile = resolveInsideUploads(path.basename(payload.customImageUrl));
      if (checkFile && fsSync.existsSync(checkFile)) {
        next.customImageUrl = payload.customImageUrl;
        next.isPlaceholder = false;
      }
    }
  }

  saved[id] = next;
}

async function startServer() {
  await ensureUploadsDir();

  const app = express();
  app.use(express.json({ limit: '16mb' }));

  // Serve persisted artwork uploads directly in both dev and production
  app.use('/uploads', express.static(UPLOADS_DIR));

  // Serve static assets and ensure /assets/aistudio backwards-compatibility
  const PUBLIC_DIR = path.resolve(process.cwd(), 'public');
  const ASSETS_DIR = path.resolve(PUBLIC_DIR, 'assets');
  const IMAGES_DIR = path.resolve(ASSETS_DIR, 'images');
  app.use('/assets/images', express.static(IMAGES_DIR));
  app.use('/assets/aistudio', express.static(IMAGES_DIR));
  app.use('/assets', express.static(ASSETS_DIR));

  app.get('/api/exhibits', async (_req: Request, res: Response) => {
    try {
      const saved = await readSavedMap();
      // Verify any referenced upload files exist on disk
      for (const [id, patch] of Object.entries(saved)) {
        if (
          patch.customImageUrl &&
          patch.customImageUrl.startsWith('/uploads/')
        ) {
          const filePath = resolveInsideUploads(
            path.basename(patch.customImageUrl)
          );
          if (!filePath || !fsSync.existsSync(filePath)) {
            delete saved[id].customImageUrl;
            saved[id].isPlaceholder = true;
          }
        }
      }
      res.json({ exhibits: saved });
    } catch {
      res.status(500).json({ error: 'Failed to load exhibit state' });
    }
  });

  app.post('/api/exhibits/save', async (req: Request, res: Response) => {
    try {
      const body = req.body as Record<string, unknown> | undefined;
      const id = ensureSafeExhibitId(body?.id);
      if (!id || !body) {
        res.status(400).json({ error: 'Invalid exhibit ID' });
        return;
      }
      const saved = await readSavedMap();
      await applyPatchToSavedMap(saved, id, body);
      await writeSavedMap(saved);
      res.json({ ok: true, id, patch: saved[id] });
    } catch {
      res.status(500).json({ error: 'Failed to save exhibit update' });
    }
  });

  app.post('/api/exhibits/sync', async (req: Request, res: Response) => {
    try {
      const body = req.body as
        | { patches?: Record<string, Record<string, unknown>> }
        | undefined;
      const patches = body?.patches;
      if (!patches || typeof patches !== 'object') {
        res.status(400).json({ error: 'Invalid patches payload' });
        return;
      }
      const saved = await readSavedMap();
      let changed = false;
      for (const [rawId, patch] of Object.entries(patches)) {
        const id = ensureSafeExhibitId(rawId);
        if (!id || !patch || typeof patch !== 'object') continue;
        // Only write image from client sync if it is a new data URL or server doesn't already have one
        const hasServerImage = Boolean(saved[id]?.customImageUrl);
        if (
          typeof patch.customImageUrl === 'string' &&
          patch.customImageUrl.startsWith('data:image/')
        ) {
          await applyPatchToSavedMap(saved, id, patch);
          changed = true;
        } else if (!hasServerImage && Object.keys(patch).length > 0) {
          await applyPatchToSavedMap(saved, id, patch);
          changed = true;
        }
      }
      if (changed) {
        await writeSavedMap(saved);
      }
      res.json({ ok: true, exhibits: saved });
    } catch {
      res.status(500).json({ error: 'Failed to sync exhibits' });
    }
  });

  app.delete('/api/exhibits/:id/artwork', async (req: Request, res: Response) => {
    try {
      const id = ensureSafeExhibitId(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid exhibit ID' });
        return;
      }
      for (const ext of ['jpg', 'png', 'webp']) {
        const target = resolveInsideUploads(`${id}.${ext}`);
        if (target && fsSync.existsSync(target)) {
          await fs.unlink(target).catch(() => {});
        }
      }
      const saved = await readSavedMap();
      if (saved[id]) {
        delete saved[id].customImageUrl;
        saved[id].isPlaceholder = true;
        await writeSavedMap(saved);
      }
      res.json({ ok: true, id });
    } catch {
      res.status(500).json({ error: 'Failed to remove artwork' });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, HOST, () => {
    console.log(`Vellum Pavilion server listening on http://${HOST}:${PORT}`);
  });
}

startServer();
