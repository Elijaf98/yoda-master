"use client";

import { useState } from "react";
import { YODA_MODELS, DEFAULT_MODEL_ID } from "@/lib/models";

type ResultKind = "translate" | "wisdom" | null;

// Свой оригинальный персонаж — зелёный мудрец (НЕ официальные арты Star Wars).
function SageAvatar() {
  return (
    <svg
      className="avatar"
      viewBox="0 0 120 120"
      role="img"
      aria-label="Зелёный мудрец"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <radialGradient id="skin" cx="50%" cy="40%" r="65%">
          <stop offset="0%" stopColor="#9ff0c4" />
          <stop offset="55%" stopColor="#5cc592" />
          <stop offset="100%" stopColor="#2f8f63" />
        </radialGradient>
        <radialGradient id="ear" cx="50%" cy="45%" r="70%">
          <stop offset="0%" stopColor="#7fe0aa" />
          <stop offset="100%" stopColor="#2c7d57" />
        </radialGradient>
        <linearGradient id="hood" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#8a7350" />
          <stop offset="100%" stopColor="#5a4a32" />
        </linearGradient>
      </defs>

      {/* Капюшон-плащ */}
      <path
        d="M60 116c-30 0-44-12-44-30 0-12 7-22 17-27-2 6-1 12 3 16-6-13-3-27 7-34 0 0 8 9 20 9s20-9 20-9c10 7 13 21 7 34 4-4 5-10 3-16 10 5 17 15 17 27 0 18-14 30-44 30z"
        fill="url(#hood)"
      />
      {/* Внутренняя тень капюшона */}
      <path
        d="M60 104c-19 0-29-9-29-23 0-16 13-29 29-29s29 13 29 29c0 14-10 23-29 23z"
        fill="#1c2716"
        opacity="0.35"
      />

      {/* Уши */}
      <path d="M33 56C16 47 6 50 6 50s9 13 25 18c6 2 9-9 2-12z" fill="url(#ear)" stroke="#256b49" strokeWidth="1" />
      <path d="M87 56c17-9 27-6 27-6s-9 13-25 18c-6 2-9-9-2-12z" fill="url(#ear)" stroke="#256b49" strokeWidth="1" />
      <path d="M16 52c5 5 11 9 16 11" stroke="#256b49" strokeWidth="1.2" fill="none" strokeLinecap="round" opacity="0.7" />
      <path d="M104 52c-5 5-11 9-16 11" stroke="#256b49" strokeWidth="1.2" fill="none" strokeLinecap="round" opacity="0.7" />

      {/* Лицо */}
      <path d="M60 36c16 0 26 13 26 30 0 16-12 27-26 27S34 82 34 66c0-17 10-30 26-30z" fill="url(#skin)" />

      {/* Морщины на лбу */}
      <path d="M48 49c4-3 8-3 11-1M61 48c3-2 7-2 11 1" stroke="#2c7d57" strokeWidth="1.6" fill="none" strokeLinecap="round" opacity="0.8" />
      <path d="M52 43c5-2 11-2 16 0" stroke="#2c7d57" strokeWidth="1.4" fill="none" strokeLinecap="round" opacity="0.55" />

      {/* Глаза — спокойные, прикрытые */}
      <path d="M44 60c3-3 9-3 12 0" stroke="#16241b" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      <path d="M64 60c3-3 9-3 12 0" stroke="#16241b" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      <circle cx="50" cy="61" r="1.5" fill="#16241b" />
      <circle cx="70" cy="61" r="1.5" fill="#16241b" />

      {/* Нос/переносица */}
      <path d="M60 64c-2 4-4 7-3 9 1 1 5 1 6 0 1-2-1-5-3-9z" fill="#3f9b6e" opacity="0.6" />

      {/* Рот — мудрая лёгкая улыбка */}
      <path d="M50 80c5 4 15 4 20 0" stroke="#16241b" strokeWidth="2" fill="none" strokeLinecap="round" />
      {/* Щёки-складки */}
      <path d="M46 72c-2 4-2 8 0 11M74 72c2 4 2 8 0 11" stroke="#2c7d57" strokeWidth="1.3" fill="none" strokeLinecap="round" opacity="0.5" />
    </svg>
  );
}

export default function Home() {
  const [text, setText] = useState("");
  const [model, setModel] = useState(DEFAULT_MODEL_ID);
  const [result, setResult] = useState("");
  const [resultKind, setResultKind] = useState<ResultKind>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  async function callYoda(mode: "translate" | "wisdom") {
    if (loading) return;
    setLoading(true);
    setError("");
    setCopied(false);
    if (mode === "wisdom") {
      setResult("");
      setResultKind(null);
    }

    try {
      const res = await fetch("/api/yoda", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode, text, model }),
      });

      const data = (await res.json()) as { result?: string; error?: string };

      if (!res.ok || !data.result) {
        setError(data.error || "Что-то пошло не так. Попробуй ещё раз.");
        return;
      }

      setResult(data.result);
      setResultKind(mode);
    } catch {
      setError("Не удалось связаться с сервером. Проверь соединение, хм.");
    } finally {
      setLoading(false);
    }
  }

  async function copyResult() {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Не вышло скопировать. Выдели текст вручную.");
    }
  }

  return (
    <main>
      <div className="card">
        <div className="header">
          <SageAvatar />
          <h1 className="title">Магистр Йода 🟢</h1>
          <p className="subtitle">
            Фразу твою перепишу я. Мудрость дня подарю, да.
          </p>
        </div>

        <label htmlFor="model">Модель</label>
        <div className="select-wrap">
          <select
            id="model"
            value={model}
            onChange={(e) => setModel(e.target.value)}
            disabled={loading}
          >
            {YODA_MODELS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
        </div>
        <p className="model-hint">
          {YODA_MODELS.find((m) => m.id === model)?.hint}
        </p>

        <label htmlFor="phrase">Твоя фраза</label>
        <textarea
          id="phrase"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Например: Я хочу научиться программировать."
          maxLength={2000}
          disabled={loading}
        />

        <div className="buttons">
          <button
            className="btn-primary"
            onClick={() => callYoda("translate")}
            disabled={loading || !text.trim()}
            aria-busy={loading}
          >
            Сказать как магистр Йода
          </button>
          <button
            className="btn-secondary"
            onClick={() => callYoda("wisdom")}
            disabled={loading}
            aria-busy={loading}
          >
            ✨ Мудрость дня
          </button>
        </div>

        {error && (
          <div className="error" role="alert">
            ⚠️ {error}
          </div>
        )}

        <div aria-live="polite">
          {loading && (
            <div className="result">
              <div className="loading">
                <span>Йода думает</span>
                <span className="dots">
                  <span></span>
                  <span></span>
                  <span></span>
                </span>
              </div>
            </div>
          )}

          {!loading && result && (
            <div className="result">
              <div className="result-label">
                {resultKind === "wisdom" ? "Мудрость дня" : "Перевод магистра"}
              </div>
              <div className="result-text">{result}</div>
              <button className="copy-btn" onClick={copyResult}>
                {copied ? "✓ Скопировано" : "📋 Скопировать"}
              </button>
            </div>
          )}
        </div>

        <p className="footer">
          Делай или не делай. Попытки нет.
        </p>
      </div>
    </main>
  );
}
