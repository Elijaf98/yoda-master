// Единый источник правды по моделям — импортируется и клиентом, и сервером.
// Сервер валидирует присланную модель по этому белому списку,
// чтобы клиент не мог подсунуть произвольное значение.

export interface YodaModel {
  id: string;
  label: string;
  hint: string;
}

export const YODA_MODELS: YodaModel[] = [
  {
    id: "Qwen/Qwen3-235B-A22B-Instruct-2507-FP8",
    label: "Qwen3 235B",
    hint: "Мудрый и обстоятельный — по умолчанию",
  },
  {
    id: "MiniMaxAI/MiniMax-M2.7",
    label: "MiniMax M2.7",
    hint: "Быстрый и лаконичный",
  },
];

export const DEFAULT_MODEL_ID = YODA_MODELS[0].id;

const MODEL_IDS = new Set(YODA_MODELS.map((m) => m.id));

export function isValidModel(id: unknown): id is string {
  return typeof id === "string" && MODEL_IDS.has(id);
}
