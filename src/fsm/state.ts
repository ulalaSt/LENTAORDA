export type State =
  | { step: 'idle' }
  | { step: 'await_school'; design: number }
  | { step: 'await_class'; design: number; school: string }
  | { step: 'await_names'; design: number; school: string; class: string }
  | {
      step: 'confirm';
      design: number;
      school: string;
      class: string;
      names: string[];
      mainText: string;
    }
  | {
      step: 'await_main_text';
      design: number;
      school: string;
      class: string;
      names: string[];
      mainText: string;
    };

export const IDLE: State = { step: 'idle' };
