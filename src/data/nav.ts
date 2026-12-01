export interface NavItem {
  id: string;
  code: string;
  label: string;
}

/** Единый список навигации для UI и экспорта. */
export const NAV_ITEMS: NavItem[] = [
  { id: 's00', code: '00', label: 'Резюме и решения' },
  { id: 's01', code: '01', label: 'Вопросы и допущения' },
  { id: 's02', code: '02', label: 'Фактчек и журнал решений' },
  { id: 'lab', code: 'LAB', label: 'Симулятор' },
  { id: 'sA', code: 'A', label: 'Схема и потоки' },
  { id: 'sB', code: 'B', label: 'Конфигурация' },
  { id: 'sC', code: 'C', label: 'Производительность' },
  { id: 'sD', code: 'D', label: 'Ограничения и риски' },
  { id: 'sE', code: 'E', label: 'План внедрения' },
  { id: 'sF', code: 'F', label: 'Альтернативы и источники' },
];

export const HARDWARE_PILLS = [
  { label: 'GPU', value: 'RX 7900 XTX · 24 ГБ' },
  { label: 'RAM', value: '32 ГБ DDR5' },
  { label: 'HDD', value: '2 ТБ USB 3.0' },
];
