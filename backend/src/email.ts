import nodemailer from 'nodemailer';

const SMTP_HOST = process.env.SMTP_HOST;
const SMTP_PORT = parseInt(process.env.SMTP_PORT || '587');
const SMTP_USER = process.env.SMTP_USER;
const SMTP_PASS = process.env.SMTP_PASS;
const FROM_EMAIL = process.env.FROM_EMAIL || 'noreply@pharma-pruning.com';

let transporter: nodemailer.Transporter | null = null;

if (SMTP_HOST && SMTP_USER && SMTP_PASS) {
  transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port: SMTP_PORT,
    secure: SMTP_PORT === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });
}

export async function sendEmail(to: string, subject: string, html: string): Promise<void> {
  if (!transporter) {
    console.log(`[EMAIL MOCK] To: ${to}`);
    console.log(`[EMAIL MOCK] Subject: ${subject}`);
    console.log(`[EMAIL MOCK] Body: ${html}`);
    return;
  }
  await transporter.sendMail({ from: FROM_EMAIL, to, subject, html });
}

export async function sendValidationAssignmentEmail(
  to: string,
  name: string,
  productCount: number,
  batchFilename: string
): Promise<void> {
  const subject = `Pruning Validation – ${productCount} product(s) assigned to you`;
  const html = `
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;">
      <div style="background:#0057A8;padding:20px;text-align:center;">
        <h1 style="color:white;margin:0;">Pharma Pruning Validation</h1>
      </div>
      <div style="padding:30px;background:#f5f7fa;">
        <p>Dear ${name},</p>
        <p>A new batch of products has been uploaded for validation: <strong>${batchFilename}</strong></p>
        <p>You have been assigned <strong>${productCount} product(s)</strong> to validate.</p>
        <p>Please log in to the Pruning Validation Portal to review and validate your assigned products.</p>
        <a href="${process.env.FRONTEND_URL || 'http://localhost:5173'}"
           style="display:inline-block;background:#0057A8;color:white;padding:12px 24px;text-decoration:none;border-radius:4px;margin-top:10px;">
          Go to Portal
        </a>
      </div>
      <div style="padding:20px;text-align:center;color:#666;font-size:12px;">
        <p>This is an automated message from the Pharma Pruning Validation System.</p>
      </div>
    </div>
  `;
  await sendEmail(to, subject, html);
}
