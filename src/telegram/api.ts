export class TelegramApi {
  private baseUrl: string;

  constructor(token: string) {
    this.baseUrl = `https://api.telegram.org/bot${token}`;
  }

  async sendMessage(
    chatId: number,
    text: string,
    replyMarkup?: object,
  ): Promise<void> {
    await this.call('sendMessage', {
      chat_id: chatId,
      text,
      parse_mode: 'HTML',
      ...(replyMarkup && { reply_markup: replyMarkup }),
    });
  }

  async sendDocument(
    chatId: number,
    file: Uint8Array,
    filename: string,
    caption?: string,
  ): Promise<void> {
    const form = new FormData();
    form.append('chat_id', String(chatId));
    const buf = file instanceof Uint8Array ? file : new Uint8Array(file);
    form.append('document', new Blob([buf as BlobPart], { type: 'application/pdf' }), filename);
    if (caption) form.append('caption', caption);

    await fetch(`${this.baseUrl}/sendDocument`, { method: 'POST', body: form });
  }

  async sendPhoto(chatId: number, png: Uint8Array, caption?: string): Promise<void> {
    const form = new FormData();
    form.append('chat_id', String(chatId));
    const buf = png instanceof Uint8Array ? png : new Uint8Array(png);
    form.append('photo', new Blob([buf as BlobPart], { type: 'image/png' }), 'preview.png');
    if (caption) form.append('caption', caption);
    await fetch(`${this.baseUrl}/sendPhoto`, { method: 'POST', body: form });
  }

  async answerCallbackQuery(id: string, text?: string): Promise<void> {
    await this.call('answerCallbackQuery', {
      callback_query_id: id,
      ...(text && { text }),
    });
  }

  private async call(method: string, body: object): Promise<unknown> {
    const resp = await fetch(`${this.baseUrl}/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    return resp.json();
  }
}
