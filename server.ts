import 'dotenv/config';
import express from 'express';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  EXTRACTION_MODEL,
  ExtractionError,
  extractInvoiceFromFile,
  extractInvoiceFromText,
} from './server/geminiExtractor.ts';
import { checkPythonValidatorHealth, validateInvoice } from './server/validationBridge.ts';
import { aggregateEvaluationSummary, evaluateSingleSample } from './server/evaluator.ts';
import { SAMPLE_INVOICES } from './shared/sampleInvoices.ts';
import type { InvoiceExtraction } from './shared/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/jpg',
  'image/png',
]);
const ALLOWED_EXTENSIONS = new Set(['.pdf', '.jpg', '.jpeg', '.png']);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const mimeOk = ALLOWED_MIME_TYPES.has(file.mimetype.toLowerCase());
    const extOk = ALLOWED_EXTENSIONS.has(ext);
    if (!mimeOk && !extOk) {
      cb(new ExtractionError('Unsupported file format. Please upload a PDF, JPG, JPEG, or PNG invoice.', 400, 'INVALID_FILE_TYPE'));
      return;
    }
    cb(null, true);
  },
});

function resolveCanonicalMimeType(rawMime: string, filename: string): string {
  const mime = (rawMime || '').trim().toLowerCase();
  if (mime === 'application/pdf' || mime === 'application/x-pdf') return 'application/pdf';
  if (mime === 'image/jpeg' || mime === 'image/jpg') return 'image/jpeg';
  if (mime === 'image/png') return 'image/png';

  const ext = path.extname(filename).toLowerCase();
  if (ext === '.pdf') return 'application/pdf';
  if (ext === '.png') return 'image/png';
  if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg';
  return mime || 'application/octet-stream';
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  // Handle malformed JSON request bodies cleanly instead of returning HTML
  app.use((err: unknown, req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (err instanceof SyntaxError && req.path.startsWith('/api/')) {
      res.status(400).json({ error: 'Malformed JSON request body.', code: 'BAD_JSON' });
      return;
    }
    next(err);
  });

  // Health & runtime capability status (never exposes API keys)
  app.get('/api/health', async (_req, res) => {
    const apiKeyPresent = Boolean(
      process.env.GEMINI_API_KEY &&
      process.env.GEMINI_API_KEY.trim() !== '' &&
      process.env.GEMINI_API_KEY.trim() !== 'MY_GEMINI_API_KEY'
    );
    const pythonValidatorActive = await checkPythonValidatorHealth();

    res.json({
      status: 'ok',
      gemini_configured: apiKeyPresent,
      model: EXTRACTION_MODEL,
      validator_mode: pythonValidatorActive ? 'pydantic-fastapi' : 'node-rule-engine',
    });
  });

  // Extract invoice from uploaded PDF/image OR pasted text
  app.post('/api/extract', (req, res, next) => {
    const contentType = req.headers['content-type'] || '';
    if (contentType.includes('multipart/form-data')) {
      upload.single('file')(req, res, (err) => {
        if (err) {
          if (err instanceof multer.MulterError) {
            if (err.code === 'LIMIT_FILE_SIZE') {
              res.status(400).json({
                error: 'File exceeds the 10 MB size limit. Please upload a smaller PDF or image.',
                code: 'FILE_TOO_LARGE',
              });
              return;
            }
            res.status(400).json({ error: `Upload error: ${err.message}`, code: 'UPLOAD_ERROR' });
            return;
          }
          if (err instanceof ExtractionError) {
            res.status(err.statusCode).json({ error: err.message, code: err.code });
            return;
          }
          res.status(400).json({ error: 'Invalid file upload.', code: 'UPLOAD_ERROR' });
          return;
        }
        next();
      });
    } else {
      next();
    }
  }, async (req, res) => {
    try {
      if (req.file) {
        if (req.file.size === 0) {
          res.status(400).json({ error: 'Uploaded file is empty.', code: 'EMPTY_FILE' });
          return;
        }
        const mime = resolveCanonicalMimeType(req.file.mimetype, req.file.originalname);
        const extracted = await extractInvoiceFromFile(
          req.file.buffer,
          mime,
          req.file.originalname
        );
        const validation = await validateInvoice(extracted);

        res.json({
          extracted,
          validation,
          source_meta: {
            input_type: mime === 'application/pdf' ? 'pdf' : 'image',
            filename: req.file.originalname,
            mime_type: mime,
            size_bytes: req.file.size,
            model_used: EXTRACTION_MODEL,
          },
        });
        return;
      }

      const rawText = typeof req.body?.text === 'string' ? req.body.text : '';
      const filename = typeof req.body?.filename === 'string' && req.body.filename.trim()
        ? req.body.filename.trim()
        : 'pasted-invoice.txt';
      const inputType = req.body?.sourceType === 'sample' ? 'sample' : 'text';

      if (!rawText.trim()) {
        res.status(400).json({
          error: 'Provide an invoice file (PDF, JPG, JPEG, PNG) or paste invoice text to extract.',
          code: 'MISSING_INPUT',
        });
        return;
      }

      const extracted = await extractInvoiceFromText(rawText);
      const validation = await validateInvoice(extracted);

      res.json({
        extracted,
        validation,
        source_meta: {
          input_type: inputType,
          filename,
          mime_type: 'text/plain',
          size_bytes: Buffer.byteLength(rawText, 'utf8'),
          model_used: EXTRACTION_MODEL,
        },
      });
    } catch (err) {
      if (err instanceof ExtractionError) {
        console.error(`[/api/extract] ${err.code} (${err.statusCode}): ${err.message}`);
        res.status(err.statusCode).json({ error: err.message, code: err.code });
        return;
      }
      const message = err instanceof Error ? err.message : 'Unexpected extraction error.';
      console.error('[/api/extract] INTERNAL_ERROR:', message);
      res.status(500).json({ error: message, code: 'INTERNAL_ERROR' });
    }
  });

  // Rule-based validation / revalidation endpoint (for manual edits)
  app.post('/api/validate', async (req, res) => {
    try {
      const invoice = req.body?.invoice as InvoiceExtraction | undefined;
      if (!invoice || typeof invoice !== 'object') {
        res.status(400).json({ error: 'Missing invoice payload to validate.', code: 'INVALID_PAYLOAD' });
        return;
      }
      const validation = await validateInvoice(invoice);
      res.json(validation);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Validation failed.';
      console.error('[/api/validate] VALIDATION_ERROR:', message);
      res.status(500).json({ error: message, code: 'VALIDATION_ERROR' });
    }
  });

  // Single sample evaluation endpoint (enables progressive live UI evaluation without timeouts)
  app.post('/api/evaluate-single', async (req, res) => {
    try {
      const sampleId = typeof req.body?.sampleId === 'string' ? req.body.sampleId : '';
      const sample = SAMPLE_INVOICES.find((s) => s.id === sampleId);
      if (!sample) {
        res.status(404).json({ error: `Sample invoice "${sampleId}" not found.`, code: 'SAMPLE_NOT_FOUND' });
        return;
      }
      const result = await evaluateSingleSample(sample);
      res.json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Evaluation failed.';
      console.error('[/api/evaluate-single] EVALUATION_ERROR:', message);
      res.status(500).json({ error: message, code: 'EVALUATION_ERROR' });
    }
  });

  // Batch evaluation endpoint
  app.post('/api/evaluate', async (req, res) => {
    try {
      const requestedIds = Array.isArray(req.body?.sampleIds) ? req.body.sampleIds : null;
      const targets = requestedIds
        ? SAMPLE_INVOICES.filter((s) => requestedIds.includes(s.id))
        : SAMPLE_INVOICES;

      if (targets.length === 0) {
        res.status(400).json({ error: 'No valid sample invoices selected.', code: 'NO_SAMPLES' });
        return;
      }

      const results = [];
      for (const sample of targets) {
        results.push(await evaluateSingleSample(sample));
      }
      const summary = aggregateEvaluationSummary(results);
      res.json(summary);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Batch evaluation failed.';
      console.error('[/api/evaluate] EVALUATION_ERROR:', message);
      res.status(500).json({ error: message, code: 'EVALUATION_ERROR' });
    }
  });

  // Ensure unknown /api/* routes always return JSON rather than Vite HTML
  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.', code: 'NOT_FOUND' });
  });

  // Static / Vite middleware
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`InvoiceIQ server listening on http://0.0.0.0:${PORT}`);
  });
  server.requestTimeout = 180_000;
  server.headersTimeout = 185_000;
}

startServer();
