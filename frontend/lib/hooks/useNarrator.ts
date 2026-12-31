"use client";

import { useCallback, useEffect, useRef, useState } from "react";

interface NarratorOptions {
  /** Captions only: words advance on a timer and nothing is spoken. */
  muted: boolean;
  rate?: number;
  voiceURI?: string;
  lang?: string;
  loop?: boolean;
}

export const canSpeak = () => typeof window !== "undefined" && "speechSynthesis" in window;

// Some systems expose the speech API but have no voices and never answer.
const SILENT_ENGINE_MS = 3000;

/** Reads `lines` one after another with the browser's own speech engine (text
 *  never leaves the device unless the chosen voice is a network voice), and
 *  reports the line and the character it has reached. */
export function useNarrator(lines: string[], { muted, rate = 1, voiceURI, lang, loop = false }: NarratorOptions) {
  const [index, setIndex] = useState(0);
  const [char, setChar] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [engineFailed, setEngineFailed] = useState(false);
  const silent = muted || engineFailed;
  // Bumped by seek so re-reading the current line restarts it.
  const [nonce, setNonce] = useState(0);
  const lineCount = lines.length;
  const linesRef = useRef(lines);
  useEffect(() => {
    linesRef.current = lines;
  });

  const seek = useCallback((next: number) => {
    setIndex(Math.max(0, next));
    setChar(0);
    setNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!playing) return;
    const text = linesRef.current[index];
    let timer: ReturnType<typeof setTimeout>;

    const advance = () => {
      const last = index >= lineCount - 1;
      setChar(0);
      if (last && !loop) setPlaying(false);
      else setIndex(last ? 0 : index + 1);
    };
    if (text === undefined) {
      timer = setTimeout(advance, 0);
      return () => clearTimeout(timer);
    }

    if (silent || !canSpeak()) {
      const words = [...text.matchAll(/\S+/g)];
      let i = 0;
      const step = () => {
        if (i >= words.length) return advance();
        setChar(words[i].index);
        const length = words[i][0].length;
        i += 1;
        timer = setTimeout(step, (90 + length * 38 + (i === words.length ? 700 : 0)) / rate);
      };
      step();
      return () => clearTimeout(timer);
    }

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = rate;
    const voice = speechSynthesis.getVoices().find((v) => v.voiceURI === voiceURI);
    if (voice) utterance.voice = voice;
    if (voice || lang) utterance.lang = voice?.lang ?? lang!;
    utterance.onstart = () => clearTimeout(timer);
    utterance.onboundary = (event) => setChar(event.charIndex);
    utterance.onend = advance;
    utterance.onerror = () => setEngineFailed(true);
    timer = setTimeout(() => setEngineFailed(true), SILENT_ENGINE_MS);
    speechSynthesis.cancel();
    speechSynthesis.speak(utterance);
    return () => {
      clearTimeout(timer);
      utterance.onstart = utterance.onboundary = utterance.onend = utterance.onerror = null;
      speechSynthesis.cancel();
    };
  }, [playing, index, nonce, silent, rate, voiceURI, lang, loop, lineCount]);

  return { index, char, playing, setPlaying, seek, engineFailed };
}
