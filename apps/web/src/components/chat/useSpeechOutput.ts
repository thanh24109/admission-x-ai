"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  SPEECH_OUTPUT_LANG,
  pickVietnameseVoice,
  speechOutputErrorMessage,
  splitForSpeech,
  toSpeakableText,
  type SpeechOutputError,
} from "@/lib/speechOutput";

function synth(): SpeechSynthesis | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  return window.speechSynthesis;
}

/** Voices load asynchronously in Chrome: wait briefly for them the first time. */
function loadVoices(s: SpeechSynthesis): Promise<SpeechSynthesisVoice[]> {
  const now = s.getVoices();
  if (now.length > 0) return Promise.resolve(now);
  return new Promise((resolve) => {
    const done = () => {
      s.removeEventListener("voiceschanged", done);
      clearTimeout(timer);
      resolve(s.getVoices());
    };
    const timer = setTimeout(done, 1500);
    s.addEventListener("voiceschanged", done);
  });
}

/**
 * One answer is read at a time: `toggle(id, text)` starts reading it, or stops it
 * when it is the one being read. Reading stops when the component unmounts.
 */
export function useSpeechOutput() {
  const [supported, setSupported] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [error, setError] = useState<{ id: string; message: string } | null>(null);
  const runRef = useRef(0); // bumps on every start/stop, so stale callbacks do nothing
  const utterancesRef = useRef<SpeechSynthesisUtterance[]>([]); // kept alive (Chrome GC bug)

  useEffect(() => setSupported(synth() !== null), []);

  const stop = useCallback(() => {
    runRef.current += 1;
    utterancesRef.current = [];
    synth()?.cancel();
    setSpeakingId(null);
  }, []);

  const fail = useCallback((id: string, code: SpeechOutputError) => {
    setError({ id, message: speechOutputErrorMessage(code) });
  }, []);

  const speak = useCallback(
    async (id: string, content: string) => {
      const s = synth();
      stop();
      setError(null);
      if (!s) return fail(id, "unsupported");
      const pieces = splitForSpeech(toSpeakableText(content));
      if (pieces.length === 0) return;

      const run = runRef.current;
      setSpeakingId(id);
      const voice = pickVietnameseVoice(await loadVoices(s));
      if (run !== runRef.current) return;
      if (!voice) {
        setSpeakingId(null);
        return fail(id, "no-voice");
      }

      const utterances = pieces.map((piece, index) => {
        const utterance = new SpeechSynthesisUtterance(piece);
        utterance.voice = voice;
        utterance.lang = voice.lang || SPEECH_OUTPUT_LANG;
        utterance.rate = 1;
        if (index === pieces.length - 1) {
          utterance.onend = () => {
            if (run === runRef.current) setSpeakingId(null);
          };
        }
        utterance.onerror = (event) => {
          if (run !== runRef.current) return;
          if (event.error === "interrupted" || event.error === "canceled") return;
          stop();
          fail(id, "failed");
        };
        return utterance;
      });
      utterancesRef.current = utterances;
      utterances.forEach((utterance) => s.speak(utterance));
    },
    [fail, stop]
  );

  const toggle = useCallback(
    (id: string, content: string) => {
      if (speakingId === id) stop();
      else void speak(id, content);
    },
    [speak, speakingId, stop]
  );

  // An error note fades after a few seconds.
  useEffect(() => {
    if (!error) return;
    const timer = setTimeout(() => setError(null), 5000);
    return () => clearTimeout(timer);
  }, [error]);

  // Leaving the page never keeps reading.
  useEffect(() => () => {
    runRef.current += 1;
    synth()?.cancel();
  }, []);

  return { supported, speakingId, error, toggle, stop };
}
