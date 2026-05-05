export interface Update {
  update_id: number;
  message?: Message;
  callback_query?: CallbackQuery;
}

export interface Message {
  message_id: number;
  chat: Chat;
  text?: string;
  from?: User;
}

export interface CallbackQuery {
  id: string;
  from: User;
  message?: Message;
  data?: string;
}

export interface Chat {
  id: number;
}

export interface User {
  id: number;
  first_name: string;
}
