import express from 'express';
import cors from 'cors';
import { env } from './env.js';
import { errorHandler } from './lib/http.js';
import { contactsRouter } from './routes/contacts.js';
import { listsRouter, tagsRouter } from './routes/lists.js';
import { templatesRouter } from './routes/templates.js';
import { campaignsRouter } from './routes/campaigns.js';
import { emailRouter } from './routes/email.js';
import { systemRouter } from './routes/system.js';

const app = express();

// Local-only tool: the Vite dev server is the sole browser origin.
app.use(cors({ origin: ['http://localhost:5173', 'http://127.0.0.1:5173'] }));
app.use(express.json({ limit: '25mb' }));

app.use('/api', systemRouter);
app.use('/api/contacts', contactsRouter);
app.use('/api/lists', listsRouter);
app.use('/api/tags', tagsRouter);
app.use('/api/templates', templatesRouter);
app.use('/api/campaigns', campaignsRouter);
app.use('/api/email', emailRouter);

app.use((_req, res) => res.status(404).json({ error: 'Not found' }));
app.use(errorHandler);

app.listen(env.port, () => {
  console.log(`\n  TriSparc Mail API  →  http://localhost:${env.port}`);
  console.log(`  Sender             →  ${env.senderName} <${env.senderEmail}>`);
  console.log(`  Reply-To           →  ${env.replyTo || '(not set — configure BREVO_REPLY_TO)'}`);
  console.log(`  Brevo key          →  ${env.brevoApiKey ? 'configured' : 'MISSING (set BREVO_API_KEY in .env)'}\n`);
});
