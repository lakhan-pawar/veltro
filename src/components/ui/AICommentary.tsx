"use client";

import { useState } from "react";
import { Mic, Volume2 } from "lucide-react";

export function AICommentary() {
  const [isSpeaking, setIsSpeaking] = useState(false);

  const speak = (text: string) => {
    if (!globalThis.window || !window.speechSynthesis) return;

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.pitch = 1.2;
    utterance.rate = 1.1;
    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    window.speechSynthesis.speak(utterance);
  };

  const generateAndSpeak = async (event: string) => {
    // In a real scenario, you'd call Groq to generate the "Hype-Man" text
    const mockCommentary = `OH MY WORD! WHAT A STRIKE! The ball is absolute fire! That is a pure aura goal!`;
    speak(mockCommentary);
  };

  return (
    <div className="flex items-center gap-2 bg-black/50 backdrop-blur-md rounded-full px-4 py-2 border border-white/10">
      <Volume2 className={`w-5 h-5 ${isSpeaking ? "text-blue-500 animate-pulse" : "text-white"}`} />
      <button 
        onClick={() => generateAndSpeak("GOAL")}
        className="text-xs font-bold uppercase tracking-widest text-white hover:text-blue-400 transition"
      >
        AI Commentary
      </button>
    </div>
  );
}
