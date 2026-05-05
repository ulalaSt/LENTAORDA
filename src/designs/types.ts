export interface SlotBox {
  width: number;
  height: number;
  baseFontSize: number;
  strokeRatio: number;
  padding: number;
}

export interface Design {
  id: number;
  label: string;
  svg: string;
  pageWidthMm: number;
  pageHeightMm: number;
  slots: Record<string, SlotBox>;
  defaults: {
    mainText: string;
    school: string;
    class: string;
  };
}
