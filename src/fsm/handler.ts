import { State, IDLE } from './state';
import { TelegramApi } from '../telegram/api';
import { Update } from '../telegram/types';
import { designKeyboard, confirmKeyboard } from '../telegram/keyboards';
import { generatePdf, generatePreviewPng } from '../render/pipeline';
import { MAX_NAMES, STATE_TTL } from '../config';
import { store, KVLike } from '../storage';
import { getDesign } from '../designs/registry';

interface Env {
  STATE: KVLike;
  BOT_TOKEN: string;
}

export function makeEnv(botToken: string): Env {
  return { STATE: store, BOT_TOKEN: botToken };
}

export async function handleUpdate(update: Update, env: Env): Promise<void> {
  const bot = new TelegramApi(env.BOT_TOKEN);
  const chatId = update.message?.chat.id ?? update.callback_query?.message?.chat.id;
  if (!chatId) return;

  try {
    await routeUpdate(update, env, bot, chatId);
  } catch (e) {
    const msg = e instanceof Error ? `${e.message}\n${e.stack ?? ''}` : String(e);
    console.error('handleUpdate failed:', msg);
    try {
      await bot.sendMessage(chatId, `\u274C Внутренняя ошибка:\n<pre>${msg.slice(0, 1000)}</pre>`);
    } catch {
      /* swallow */
    }
  }
}

async function routeUpdate(update: Update, env: Env, bot: TelegramApi, chatId: number): Promise<void> {
  const state = await getState(env.STATE, chatId);

  if (update.callback_query) {
    await bot.answerCallbackQuery(update.callback_query.id);
    await handleCallback(update.callback_query.data ?? '', chatId, state, bot, env);
    return;
  }

  const text = update.message?.text?.trim();
  if (!text) return;

  if (text === '/start') {
    await bot.sendMessage(chatId, 'Привет! Создаём заказ на выпускные ленты.\nНажми /new чтобы начать.');
    await setState(env.STATE, chatId, IDLE);
    return;
  }

  if (text === '/cancel') {
    await bot.sendMessage(chatId, 'Заказ отменён.');
    await setState(env.STATE, chatId, IDLE);
    return;
  }

  if (text === '/new') {
    await bot.sendMessage(chatId, 'Выбери дизайн:', designKeyboard());
    await setState(env.STATE, chatId, IDLE);
    return;
  }

  if (text.startsWith('/test')) {
    await runTest(text, bot, chatId);
    await setState(env.STATE, chatId, IDLE);
    return;
  }

  switch (state.step) {
    case 'await_school':
      await setState(env.STATE, chatId, { ...state, step: 'await_class', school: text });
      await bot.sendMessage(chatId, 'Введи класс (например 11А):');
      break;

    case 'await_class':
      await setState(env.STATE, chatId, { ...state, step: 'await_names', class: text });
      await bot.sendMessage(chatId, 'Введи имена, по одному на строку:');
      break;

    case 'await_names': {
      const names = text.split('\n').map((n) => n.trim()).filter(Boolean);
      if (names.length === 0) {
        await bot.sendMessage(chatId, 'Не нашёл имён. Введи имена, каждое на новой строке:');
        return;
      }
      if (names.length > MAX_NAMES) {
        await bot.sendMessage(chatId, `Максимум ${MAX_NAMES} имён за раз. Сейчас: ${names.length}.`);
        return;
      }
      const design = getDesign(state.design);
      const confirmState: State = {
        step: 'confirm',
        design: state.design,
        school: state.school,
        class: state.class,
        names,
        mainText: design?.defaults.mainText ?? '',
      };
      await setState(env.STATE, chatId, confirmState);
      await sendSummary(bot, chatId, confirmState);
      break;
    }

    case 'await_main_text': {
      const confirmState: State = {
        step: 'confirm',
        design: state.design,
        school: state.school,
        class: state.class,
        names: state.names,
        mainText: text,
      };
      await setState(env.STATE, chatId, confirmState);
      await sendSummary(bot, chatId, confirmState);
      break;
    }

    default:
      await bot.sendMessage(chatId, 'Используй /new чтобы создать новый заказ.');
  }
}

async function handleCallback(
  data: string,
  chatId: number,
  state: State,
  bot: TelegramApi,
  env: Env,
): Promise<void> {
  const designMatch = /^design:(\d+)$/.exec(data);
  if (designMatch) {
    const designId = Number(designMatch[1]);
    const design = getDesign(designId);
    if (!design) {
      await bot.sendMessage(chatId, 'Этот дизайн больше недоступен. Нажми /new и выбери другой.');
      return;
    }
    if (design.slots.school) {
      await setState(env.STATE, chatId, { step: 'await_school', design: designId });
      await bot.sendMessage(chatId, 'Введи школу:');
    } else {
      await setState(env.STATE, chatId, { step: 'await_class', design: designId, school: '' });
      await bot.sendMessage(chatId, 'Введи класс (например 11А):');
    }
    return;
  }

  if (data === 'confirm:cancel') {
    await setState(env.STATE, chatId, IDLE);
    await bot.sendMessage(chatId, 'Заказ отменён.');
    return;
  }

  if (data === 'confirm:edit_main' && state.step === 'confirm') {
    await setState(env.STATE, chatId, { ...state, step: 'await_main_text' });
    await bot.sendMessage(chatId, `Текущий текст: <b>${state.mainText}</b>\nВведи новый главный текст:`);
    return;
  }

  if (data === 'confirm:generate' && state.step === 'confirm') {
    const design = getDesign(state.design);
    if (!design) {
      await bot.sendMessage(chatId, 'Дизайн не найден. Начни заново: /new');
      await setState(env.STATE, chatId, IDLE);
      return;
    }
    await bot.sendMessage(chatId, `\u23F3 Генерирую ${state.names.length} лент...`);
    try {
      const t0 = Date.now();
      const opts = { class: state.class, mainText: state.mainText, school: state.school };
      const preview = generatePreviewPng(design, state.names[0]!, opts);
      await bot.sendPhoto(chatId, preview, `Превью первой ленты (${state.names[0]})`);
      const CHUNK = 20;
      const total = state.names.length;
      const chunks = Math.ceil(total / CHUNK);

      for (let i = 0; i < total; i += CHUNK) {
        const batch = state.names.slice(i, i + CHUNK);
        const partNum = Math.floor(i / CHUNK) + 1;
        const tBatch = Date.now();
        const pdf = await generatePdf(design, batch, opts);
        const batchElapsed = ((Date.now() - tBatch) / 1000).toFixed(1);
        const filename =
          chunks === 1 ? `lentas_${state.class}.pdf` : `lentas_${state.class}_part${partNum}.pdf`;
        const caption =
          chunks === 1
            ? `${batch.length} лент готово (${batchElapsed}с)`
            : `Часть ${partNum}/${chunks} — ${batch.length} лент (${batchElapsed}с)`;
        await bot.sendDocument(chatId, pdf, filename, caption);
        console.log(`PDF batch ${partNum}/${chunks}: ${batch.length} pages, ${pdf.length} bytes, ${batchElapsed}s`);
      }

      const elapsed = ((Date.now() - t0) / 1000).toFixed(1);
      if (chunks > 1) {
        await bot.sendMessage(chatId, `✅ Готово: ${total} лент в ${chunks} файлах (${elapsed}с)`);
      }
    } catch (e) {
      const msg = e instanceof Error ? `${e.message}\n${e.stack ?? ''}` : 'Unknown error';
      console.error('PDF generation failed:', msg);
      await bot.sendMessage(chatId, `\u274C Ошибка генерации:\n<pre>${msg.slice(0, 1000)}</pre>`);
    }
    await setState(env.STATE, chatId, IDLE);
  }
}

const TEST_NAMES = [
  'Айдар', 'Дамир', 'Ержан', 'Алия', 'Айдана', 'Бекзат', 'Нурлан', 'Асель',
  'Марат', 'Дина', 'Ержан', 'Камила', 'Тимур', 'Аружан', 'Олжас', 'Сабина',
  'Арман', 'Мадина', 'Ислам', 'Айгерим', 'Санжар', 'Жанель', 'Алишер', 'Дария',
  'Бауыржан', 'Назым', 'Ерасыл', 'Аяулым', 'Ансар', 'Гульназ',
];

async function runTest(text: string, bot: TelegramApi, chatId: number): Promise<void> {
  const parts = text.split(/\s+/);
  const count = Math.max(1, Math.min(MAX_NAMES, parseInt(parts[1] ?? '10', 10) || 10));
  const designId = parseInt(parts[2] ?? '36', 10);
  const design = getDesign(designId);
  if (!design) {
    await bot.sendMessage(chatId, `Дизайн ${designId} не найден. Доступные: 21, 36.`);
    return;
  }

  const names = Array.from({ length: count }, (_, i) => {
    const base = TEST_NAMES[i % TEST_NAMES.length]!;
    return i < TEST_NAMES.length ? base : `${base} ${Math.floor(i / TEST_NAMES.length) + 1}`;
  });

  const opts = {
    class: '11А',
    mainText: design.defaults.mainText,
    school: design.defaults.school || 'Тестовая школа №1',
  };

  await bot.sendMessage(chatId, `⏳ Тест: дизайн #${designId}, ${count} лент...`);

  const tPrev = Date.now();
  const preview = generatePreviewPng(design, names[0]!, opts);
  const prevElapsed = ((Date.now() - tPrev) / 1000).toFixed(2);
  await bot.sendPhoto(chatId, preview, `Превью (${names[0]}) — ${prevElapsed}с`);

  const t0 = Date.now();
  const pdf = await generatePdf(design, names, opts);
  const elapsed = ((Date.now() - t0) / 1000).toFixed(2);
  const sizeKb = (pdf.length / 1024).toFixed(1);
  await bot.sendDocument(
    chatId,
    pdf,
    `test_${designId}_${count}.pdf`,
    `${count} лент, ${sizeKb} KB, ${elapsed}с`,
  );
}

async function sendSummary(
  bot: TelegramApi,
  chatId: number,
  state: Extract<State, { step: 'confirm' }>,
): Promise<void> {
  const lines = [
    `<b>Дизайн:</b> #${state.design}`,
    `<b>Школа:</b> ${state.school}`,
    `<b>Класс:</b> ${state.class}`,
    `<b>Главный текст:</b> ${state.mainText}`,
    `<b>Имена (${state.names.length}):</b>`,
    ...state.names.map((n, i) => `  ${i + 1}. ${n}`),
  ];
  await bot.sendMessage(chatId, lines.join('\n'), confirmKeyboard());
}

async function getState(kv: KVLike, chatId: number): Promise<State> {
  const raw = await kv.get(`state:${chatId}`);
  if (!raw) return IDLE;
  return JSON.parse(raw) as State;
}

async function setState(kv: KVLike, chatId: number, state: State): Promise<void> {
  await kv.put(`state:${chatId}`, JSON.stringify(state), { expirationTtl: STATE_TTL });
}
