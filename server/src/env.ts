import { config } from 'dotenv';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
config({ path: path.join(rootDir, '.env') });

export const env = {
  rootDir,
  port: Number(process.env.PORT ?? 3001),
  appUrl: process.env.APP_URL ?? `http://localhost:${process.env.PORT ?? 3001}`,
  brevoApiKey: process.env.BREVO_API_KEY?.trim() ?? '',
  senderEmail: process.env.BREVO_SENDER_EMAIL?.trim() || 'contact@trisparc.co',
  senderName: process.env.BREVO_SENDER_NAME?.trim() || 'TriSparc',
  replyTo: process.env.BREVO_REPLY_TO?.trim() || '',
};

/** Never return the key itself — only whether it looks configured. */
export const hasApiKey = () => env.brevoApiKey.length > 0;
