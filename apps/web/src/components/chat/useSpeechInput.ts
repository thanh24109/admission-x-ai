"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MAX_RECORDING_MS, SPEECH_LANG, speechErrorMessage } from "@/lib/speechInput";

/* Minimal typings: the Web Speech API is not in TypeScript's DOM lib. */
interface RecognitionAlternative {
  transcript: string;
}
interface RecognitionResult {
  isFinal: boolean;
  0: RecognitionAlternative;
}
interface RecognitionEvent {
  resultIndex: number;
  results: ArrayLike<RecognitionResult>;
}
interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type RecognitionCtor = new () => Recognition;

function recognitionCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: RecognitionCtor;
    webkitSpeechRecognition?: RecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export type SpeechState = "idle" | "recording" | "finishing";

/**
 * Click to record, `stop()` to finish: `onDone` then gets the recognised text.
 * Chrome ends a continuous session on its own after a silence; while the user
 * is still recording the session is restarted and the text carried over.
 */
export function useSpeechInput(onDone: (text: string) => void) {
  const [supported, setSupported] = useState(false);
  const [state, setState] = useState<SpeechState>("idle");
  const [transcript, setTranscript] = useState("");
  const [elapsedMs, setElapsedMs] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const recognitionRef = useRef<Recognition | null>(null);
  const wantRef = useRef<"record" | "finish" | "cancel">("cancel");
  const committedRef = useRef(""); // finals of earlier sessions
  const sessionRef = useRef({ final: "", interim: "" });
  const startedAtRef = useRef(0);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => setSupported(recognitionCtor() !== null), []);

  const fullText = () =>
    [committedRef.current, sessionRef.current.final, sessionRef.current.interim]
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();

  const reset = () => {
    recognitionRef.current = null;
    committedRef.current = "";
    sessionRef.current = { final: "", interim: "" };
    setTranscript("");
    setElapsedMs(0);
    setState("idle");
  };

  const begin = useCallback(() => {
    const Ctor = recognitionCtor();
    if (!Ctor) {
      setError(speechErrorMessage("unsupported"));
      return;
    }
    const recognition = new Ctor();
    recognition.lang = SPEECH_LANG;
    recognition.continuous = true;
    recognition.interimResults = true;

    recognition.onresult = (event) => {
      let final = "";
      let interim = "";
      for (let i = 0; i < event.results.length; i += 1) {
        const result = event.results[i];
        if (result.isFinal) final += ` ${result[0].transcript}`;
        else interim += ` ${result[0].transcript}`;
      }
      sessionRef.current = { final, interim };
      setTranscript(fullText());
    };

    recognition.onerror = (event) => {
      // Silence and our own abort are not worth a message while recording.
      if (event.error === "no-speech" || event.error === "aborted") return;
      wantRef.current = "cancel";
      setError(speechErrorMessage(event.error));
    };

    recognition.onend = () => {
      const { final, interim } = sessionRef.current;
      committedRef.current = `${committedRef.current} ${final} ${interim}`.trim();
      sessionRef.current = { final: "", interim: "" };
      if (wantRef.current === "record") {
        try {
          recognition.start(); // Chrome stopped after a silence: keep listening
          return;
        } catch {
          wantRef.current = "finish";
        }
      }
      const text = committedRef.current.replace(/\s+/g, " ").trim();
      if (wantRef.current === "finish") {
        if (text) onDoneRef.current(text);
        else setError(speechErrorMessage("no-speech"));
      }
      reset();
    };

    recognitionRef.current = recognition;
    committedRef.current = "";
    sessionRef.current = { final: "", interim: "" };
    wantRef.current = "record";
    startedAtRef.current = Date.now();
    setError(null);
    setTranscript("");
    setElapsedMs(0);
    try {
      recognition.start();
      setState("recording");
    } catch {
      recognitionRef.current = null;
      setError(speechErrorMessage("unknown"));
    }
  }, []);

  /** Stop listening and hand the text over (`onDone`). */
  const stop = useCallback(() => {
    if (!recognitionRef.current || wantRef.current !== "record") return;
    wantRef.current = "finish";
    setState("finishing");
    recognitionRef.current.stop();
  }, []);

  /** Throw the recording away. */
  const cancel = useCallback(() => {
    if (!recognitionRef.current) return;
    wantRef.current = "cancel";
    recognitionRef.current.abort();
  }, []);

  // Recording clock and the hard time limit.
  useEffect(() => {
    if (state !== "recording") return;
    const timer = setInterval(() => {
      const elapsed = Date.now() - startedAtRef.current;
      setElapsedMs(elapsed);
      if (elapsed >= MAX_RECORDING_MS) stop();
    }, 250);
    return () => clearInterval(timer);
  }, [state, stop]);

  // Leaving the page never keeps the microphone open.
  useEffect(
    () => () => {
      wantRef.current = "cancel";
      recognitionRef.current?.abort();
    },
    []
  );

  return {
    supported,
    state,
    transcript,
    elapsedMs,
    error,
    clearError: () => setError(null),
    start: begin,
    stop,
    cancel,
  };
}
