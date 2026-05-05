import express, { Request, Response } from 'express';
import { handleUpdate, makeEnv } from './fsm/handler';
import { generatePdf } from './render/pipeline';
import { Update } from './telegram/types';
import { getDesign, listDesigns } from './designs/registry';

const PORT = Number(process.env.PORT ?? 3000);
const BOT_TOKEN = process.env.BOT_TOKEN;
const PUBLIC_URL = process.env.PUBLIC_URL;

if (!BOT_TOKEN) {
  console.error('BOT_TOKEN env var is required');
  process.exit(1);
}

const env = makeEnv(BOT_TOKEN);
const app = express();
app.set('trust proxy', true);
app.use(express.json({ limit: '1mb' }));

app.get('/', (_req, res) => {
  res.send('Lenta Bot is running');
});

app.post('/webhook', (req: Request, res: Response) => {
  res.status(200).end();
  const update = req.body as Update;
  handleUpdate(update, env).catch((e) => {
    console.error('handleUpdate top-level error:', e);
  });
});

app.get('/set-webhook', async (req, res) => {
  const secret = req.query.secret;
  if (secret !== BOT_TOKEN) {
    res.status(403).send('Forbidden');
    return;
  }
  const base = PUBLIC_URL ?? `${req.protocol}://${req.get('host')}`;
  const webhookUrl = `${base}/webhook`;
  const r = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/setWebhook`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url: webhookUrl }),
  });
  res.json(await r.json());
});

app.get('/test-render', async (req, res) => {
  const designId = Number(req.query.design ?? 36);
  const design = getDesign(designId);
  if (!design) {
    res.status(404).send(`Design ${designId} not found. Available: ${listDesigns().map((d) => d.id).join(', ')}`);
    return;
  }
  const names = ['Иванов Иван Иванович', 'Петрова Мария Сергеевна', 'Ахметов Арман Болатович'];
  const pdf = await generatePdf(design, names, {
    class: String(req.query.class ?? design.defaults.class),
    mainText: design.defaults.mainText,
    school: design.defaults.school,
  });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', 'inline; filename="test.pdf"');
  res.send(Buffer.from(pdf));
});

app.listen(PORT, () => {
  console.log(`Listening on :${PORT}`);
});
