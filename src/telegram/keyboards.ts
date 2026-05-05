import { listDesigns } from '../designs/registry';

export function designKeyboard() {
  const designs = listDesigns();
  const rows = designs.map((d) => [
    { text: d.label, callback_data: `design:${d.id}` },
  ]);
  return { inline_keyboard: rows };
}

export function confirmKeyboard() {
  return {
    inline_keyboard: [
      [
        { text: '\u2705 Сгенерировать', callback_data: 'confirm:generate' },
        { text: '\u2699\uFE0F Изменить главный текст', callback_data: 'confirm:edit_main' },
      ],
      [{ text: '\u274C Отмена', callback_data: 'confirm:cancel' }],
    ],
  };
}
