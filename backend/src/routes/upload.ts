import { Router, Request, Response } from 'express';
import multer from 'multer';
import * as XLSX from 'xlsx';
import path from 'path';
import fs from 'fs';
import db from '../db';
import { requireAuth, requireRole, JwtPayload } from '../auth';
import { sendValidationAssignmentEmail } from '../email';

const router = Router();
router.use(requireAuth);

const uploadsDir = path.join(__dirname, '..', '..', 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: uploadsDir,
  filename: (_req, file, cb) => {
    const ts = Date.now();
    cb(null, `${ts}-${file.originalname}`);
  },
});

const upload = multer({
  storage,
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (['.xlsx', '.xls'].includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Only Excel files allowed'));
    }
  },
});

// Column name mapping from Excel headers to DB fields
function mapRow(row: Record<string, any>) {
  return {
    requestor: row['Requestor'] ?? null,
    request_date: row['Request Date'] ? String(row['Request Date']) : null,
    gmid_code: row['GMID Code'] ?? null,
    gmid_description: row['GMID Description'] ?? null,
    go_bi_confirmed: row['Go B&I confirmed'] ?? row['Go B&I Confirmed'] ?? null,
    go_gm_confirmed: row['Go GM confirmed'] ?? row['Go GM Confirmed'] ?? null,
    country: row['Country'] ?? null,
    business_rational: row['Business Rational / PPA Role'] ?? row['Business Rational'] ?? null,
    sales_recovery_plan: row['Sales Recovery plan (at brand level)'] ?? row['Sales Recovery Plan'] ?? null,
    region: row['Region'] ?? null,
    api: row['API'] ?? null,
    manufacturing_site: row['Manufacturing site'] ?? row['Manufacturing Site'] ?? null,
    product_family: row['Product Family'] ?? null,
    ns_y: parseFloat(row['NS Y']) || null,
    vol_y: parseFloat(row['Vol Y']) || null,
    dm_y: parseFloat(row['DM Y']) || null,
    veeva_link: row['Veeva link for Registration / Notification'] ?? row['Veeva Link'] ?? null,
    ma_withdrawn: row['By pruning this GMID the MA will be withdrawn?'] ?? row['MA Withdrawn'] ?? null,
    global_local_inn: row['Global - Local INN'] ?? row['Global Local INN'] ?? null,
  };
}

function assignValidators(productId: number, product: Record<string, any>) {
  const functions = ['Global RGM', 'Science Hub', 'M&S', 'Alliance', 'ARMS', 'Finance'];
  const assignedUsers: { userId: number; fn: string; email: string; name: string }[] = [];

  for (const fn of functions) {
    const routes = db.prepare(
      'SELECT * FROM stakeholder_routing WHERE function = ?'
    ).all(fn) as any[];

    for (const route of routes) {
      // Check if all non-null routing fields match the product
      const matches = (
        (route.region === null || route.region === product.region) &&
        (route.api === null || route.api === product.api) &&
        (route.global_local_inn === null || route.global_local_inn === product.global_local_inn) &&
        (route.product_family === null || route.product_family === product.product_family) &&
        (route.manufacturing_site === null || route.manufacturing_site === product.manufacturing_site)
      );

      if (matches) {
        // Check not already assigned
        const existing = db.prepare(
          'SELECT id FROM validations WHERE product_id = ? AND user_id = ? AND function = ?'
        ).get(productId, route.user_id, fn);

        if (!existing) {
          db.prepare(
            'INSERT INTO validations (product_id, user_id, function) VALUES (?, ?, ?)'
          ).run(productId, route.user_id, fn);

          const user = db.prepare('SELECT id, email, name FROM users WHERE id = ?').get(route.user_id) as any;
          if (user) {
            assignedUsers.push({ userId: user.id, fn, email: user.email, name: user.name });
          }
        }
      }
    }
  }

  return assignedUsers;
}

router.post('/', requireRole('admin'), upload.single('file'), async (req: Request, res: Response) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: 'No file uploaded' });
      return;
    }

    const user = (req as any).user as JwtPayload;

    // Create batch record
    const batchResult = db.prepare(
      'INSERT INTO batches (filename, uploaded_by) VALUES (?, ?)'
    ).run(req.file.originalname, user.id);
    const batchId = batchResult.lastInsertRowid as number;

    // Parse Excel
    const workbook = XLSX.readFile(req.file.path);
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json(sheet, { defval: null }) as Record<string, any>[];

    let productsCreated = 0;
    const userAssignments: Map<number, { email: string; name: string; count: number }> = new Map();

    for (const row of rows) {
      const mapped = mapRow(row);

      // Skip rows without GMID code
      if (!mapped.gmid_code) continue;

      const result = db.prepare(`
        INSERT INTO products (
          requestor, request_date, gmid_code, gmid_description,
          go_bi_confirmed, go_gm_confirmed, country, business_rational,
          sales_recovery_plan, region, api, manufacturing_site, product_family,
          ns_y, vol_y, dm_y, veeva_link, ma_withdrawn, global_local_inn, batch_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        mapped.requestor, mapped.request_date, mapped.gmid_code, mapped.gmid_description,
        mapped.go_bi_confirmed, mapped.go_gm_confirmed, mapped.country, mapped.business_rational,
        mapped.sales_recovery_plan, mapped.region, mapped.api, mapped.manufacturing_site, mapped.product_family,
        mapped.ns_y, mapped.vol_y, mapped.dm_y, mapped.veeva_link, mapped.ma_withdrawn, mapped.global_local_inn, batchId
      );

      const productId = result.lastInsertRowid as number;
      productsCreated++;

      const assigned = assignValidators(productId, mapped);
      for (const a of assigned) {
        const existing = userAssignments.get(a.userId);
        if (existing) {
          existing.count++;
        } else {
          userAssignments.set(a.userId, { email: a.email, name: a.name, count: 1 });
        }
      }
    }

    // Send email notifications (async, don't block response)
    const emailPromises: Promise<void>[] = [];
    for (const [, info] of userAssignments) {
      emailPromises.push(
        sendValidationAssignmentEmail(info.email, info.name, info.count, req.file.originalname)
          .catch((err) => console.error(`Email failed for ${info.email}:`, err))
      );
    }
    Promise.all(emailPromises).catch(console.error);

    res.json({
      message: 'Upload successful',
      batchId,
      productsCreated,
      validatorsNotified: userAssignments.size,
    });
  } catch (err: any) {
    console.error('Upload error:', err);
    res.status(500).json({ error: err.message || 'Upload failed' });
  }
});

// Get batches list
router.get('/batches', (req: Request, res: Response) => {
  const batches = db.prepare(`
    SELECT b.*, u.name as uploader_name,
           COUNT(p.id) as product_count
    FROM batches b
    JOIN users u ON b.uploaded_by = u.id
    LEFT JOIN products p ON p.batch_id = b.id
    GROUP BY b.id
    ORDER BY b.uploaded_at DESC
  `).all();
  res.json(batches);
});

export default router;
