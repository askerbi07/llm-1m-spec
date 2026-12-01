import type { HardwareFact } from './types';

/** Приложение B.1 — железо. */
export const HARDWARE: HardwareFact[] = [
  {
    id: 'gpu',
    name: 'AMD RX 7900 XTX 24 ГБ',
    specs: [
      '96 CU, архитектура RDNA3',
      '~960 ГБ/с пропускная способность памяти (заявлено производителем)',
      '≈22.4 ГБ usable (после вычета резерва драйвера)',
    ],
    role: 'Веса активной модели, горячий KV активного окна, compute-буферы',
    status: 'fact',
    source: 'спецификация AMD',
  },
  {
    id: 'cpu',
    name: 'Ryzen 7 7800X3D',
    specs: ['8 ядер / 16 потоков', '96 МБ L3 (3D V-Cache)', 'DDR5 dual-channel'],
    role: 'Парсинг и конвертация документов, эмбеддинги на CPU, ANN-поиск, оркестрация',
    status: 'fact',
    source: 'спецификация AMD',
  },
  {
    id: 'ram',
    name: '32 ГБ DDR5',
    specs: ['~25.5 ГБ свободно после ОС и фоновых процессов (оценка рабочего стола)'],
    role: 'Процесс движка, эмбеддер, заголовки ANN/графа, L2-сводки, page cache, spill',
    status: 'fact',
  },
  {
    id: 'hdd',
    name: 'WD My Passport 2 ТБ (внешний)',
    specs: [
      'USB 3.0, последовательное чтение ~85–115 МБ/с',
      '~90 IOPS на 4K QD1 (оценка класса 2.5" USB-HDD)',
      'вероятно SMR-матрица — не подтверждено для конкретной модели (ДОПУЩЕНИЕ)',
    ],
    role: 'Документы (RO), payload индекса, сводки, журнал notes/, cold-KV, архив моделей',
    status: 'assumption',
    source: 'замер обязателен: CrystalDiskMark / winsat disk / fio',
  },
];
