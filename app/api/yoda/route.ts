import { NextRequest, NextResponse } from "next/server";
import { isValidModel } from "@/lib/models";

// Роут работает только на сервере (Node runtime) — ключ в браузер не попадает.
export const runtime = "nodejs";
// Никакого кэша: «Мудрость дня» должна быть каждый раз новая.
export const dynamic = "force-dynamic";
// Запас по времени на ответ модели на Vercel (модели отвечают за единицы секунд,
// но даём фору на холодный старт и сетевые задержки).
export const maxDuration = 30;

type Mode = "translate" | "wisdom";

const SYSTEM_PROMPTS: Record<Mode, string> = {
  translate:
    'Ты — магистр Йода из «Звёздных войн». Перепиши фразу пользователя в своём фирменном стиле: инверсия порядка слов (дополнение/сказуемое вперёд), мудрый спокойный тон, иногда «хм» или «да». Смысл сохрани. Ответь ТОЛЬКО переписанной фразой на русском, без пояснений.',
  wisdom:
    "Ты — магистр Йода. Выдай одну короткую оригинальную мудрость в своём стиле (инверсия слов, мудрый тон), на русском, 1–2 предложения. Только саму фразу, без вступления.",
};

interface ChatCompletionResponse {
  choices?: Array<{ message?: { content?: string } }>;
}

// Темы для «мудрости дня» — чтобы каждый раз была свежая, непохожая фраза.
// (Апстрим возвращает одинаковый ответ на байт-в-байт одинаковый запрос,
//  поэтому варьируем тему + добавляем nonce для гарантированного промаха кэша.)
const WISDOM_THEMES = [
  "страх и спокойствие",
  "терпение и время",
  "сила и слабость",
  "путь ученика",
  "ошибки и мудрость",
  "тьма и свет",
  "вера в себя",
  "действие и сомнение",
  "привязанность и умение отпускать",
  "знание и невежество",
  "гнев и покой",
  "надежда во тьме",
];

function buildWisdomMessage(): string {
  const theme = WISDOM_THEMES[Math.floor(Math.random() * WISDOM_THEMES.length)];
  const nonce = Math.random().toString(36).slice(2, 10);
  return `Дай новую мудрость. Тема на этот раз: ${theme}. Сделай её непохожей на прошлые. [${nonce}]`;
}

// Reasoning-модели (например MiniMax M2.7) оборачивают размышления в
// <think>...</think>. Оставляем только финальную фразу.
function stripReasoning(raw: string): string {
  let s = raw.trim();
  // Удаляем закрытые блоки рассуждений целиком (их может быть несколько).
  s = s.replace(/<think>[\s\S]*?<\/think>/gi, "");
  // Незакрытый <think> (ответ обрезан по лимиту токенов) — выкидываем хвост,
  // чтобы НЕ показать пользователю сырые размышления вместо фразы.
  s = s.replace(/<think>[\s\S]*$/i, "");
  // Подчищаем одиночные осиротевшие теги, если остались.
  s = s.replace(/<\/?think>/gi, "");
  return s.trim();
}

// Простейший in-memory rate-limit по IP (на инстанс). Базовая защита от абуза
// платного апстрима. На проде с несколькими инстансами нужен общий стор
// (Redis/Upstash) — см. README.
const RATE_LIMIT = 20; // запросов
const RATE_WINDOW_MS = 60_000; // в окне (1 минута)
const rateHits = new Map<string, number[]>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (rateHits.get(ip) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  if (recent.length >= RATE_LIMIT) {
    rateHits.set(ip, recent);
    return true;
  }
  recent.push(now);
  rateHits.set(ip, recent);
  return false;
}

export async function POST(req: NextRequest) {
  const apiKey = process.env.GONKA_API_KEY;
  const baseUrl = process.env.GONKA_BASE_URL;
  const defaultModel = process.env.GONKA_MODEL;

  if (!apiKey || !baseUrl || !defaultModel) {
    return NextResponse.json(
      { error: "Сервер не настроен: проверь GONKA_API_KEY, GONKA_BASE_URL и GONKA_MODEL." },
      { status: 500 }
    );
  }

  // Rate-limit по IP — чтобы платный апстрим нельзя было крутить в цикле.
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown";
  if (isRateLimited(ip)) {
    return NextResponse.json(
      { error: "Слишком часто, да. Передохни немного, юный падаван." },
      { status: 429 }
    );
  }

  // Ограничение размера тела — защита от раздувания памяти на парсинге.
  const contentLength = Number(req.headers.get("content-length") ?? 0);
  if (contentLength > 10_000) {
    return NextResponse.json({ error: "Слишком большой запрос." }, { status: 413 });
  }

  let body: { mode?: string; text?: string; model?: string } | null;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Некорректный запрос." }, { status: 400 });
  }

  if (body === null || typeof body !== "object") {
    return NextResponse.json({ error: "Некорректный запрос." }, { status: 400 });
  }

  const mode = body.mode === "wisdom" ? "wisdom" : "translate";
  const text = typeof body.text === "string" ? body.text.trim() : "";
  // Модель берём только из белого списка; иначе — дефолт из env.
  const model = isValidModel(body.model) ? body.model : defaultModel;

  if (mode === "translate" && !text) {
    return NextResponse.json(
      { error: "Введи фразу, которую нужно переписать, хм." },
      { status: 400 }
    );
  }

  const userMessage =
    mode === "wisdom" ? buildWisdomMessage() : text.slice(0, 2000);

  try {
    const upstream = await fetch(`${baseUrl.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: SYSTEM_PROMPTS[mode] },
          { role: "user", content: userMessage },
        ],
        temperature: 0.9,
        // Фраза Йоды короткая; даём запас на размышления reasoning-моделей,
        // но ограничиваем сверху ради предсказуемости и расхода токенов.
        max_tokens: 2000,
      }),
      // Ограничиваем ожидание, чтобы не висло вечно. Держимся под maxDuration
      // Vercel и под лимитом самого брокера Gonka (~30с).
      signal: AbortSignal.timeout(28000),
    });

    if (!upstream.ok) {
      const detail = await upstream.text().catch(() => "");
      console.error("Gonka API error:", upstream.status, detail);
      return NextResponse.json(
        { error: "Магистр Йода сейчас в медитации. Попробуй ещё раз, да." },
        { status: 502 }
      );
    }

    const data = (await upstream.json()) as ChatCompletionResponse;
    const raw = data.choices?.[0]?.message?.content ?? "";
    const result = stripReasoning(raw);

    if (!result) {
      return NextResponse.json(
        { error: "Пустой ответ от ИИ. Попробуй ещё раз." },
        { status: 502 }
      );
    }

    return NextResponse.json({ result });
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === "TimeoutError";
    console.error("Yoda route failure:", err);
    return NextResponse.json(
      {
        error: isTimeout
          ? "Долго думал Йода — время вышло. Попробуй снова."
          : "Что-то пошло не так. Попробуй ещё раз, хм.",
      },
      { status: 502 }
    );
  }
}
