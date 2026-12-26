import { manualCopy } from "./feedback";
import { useEffect, useRef, useState } from "react";
import {
  Terminal,
  Play,
  Square,
  ChevronDown,
  ChevronUp,
  Trash2,
  Copy,
  Check,
} from "lucide-react";
import { execute, type Result } from "./execute";
import "./console.css";
export const languages = {
  python: ["Python", "py"],
  javascript: ["JavaScript", "js"],
  c: ["C", "c"],
  cpp: ["C++", "cpp"],
  java: ["Java", "java"],
};
export type Language = keyof typeof languages;
export function Console({
  language,
  read,
}: {
  language: Language;
  read: () => string;
}) {
  const [open, expand] = useState(true);
  const [input, setInput] = useState("");
  const [tab, select] = useState("Output");
  const [result, show] = useState<Result | null>(null);
  const [copied, copy] = useState(false);
  const cancel = useRef<() => void>();
  const busy = result?.phase === "loading" || result?.phase === "running";
  const canRun = language === "python" || language === "javascript";
  useEffect(() => () => cancel.current?.(), []);
  function run() {
    if (!canRun || busy) return;
    expand(true);
    select("Output");
    copy(false);
    const code = read();
    if (!code.trim() || code.length > 100000) {
      show({
        phase: "error",
        elapsed: 0,
        text: code.trim()
          ? "Run up to 100,000 characters."
          : "Write some code first.",
      });
      return;
    }
    cancel.current = execute(language, code, input, show);
  }
  const help = canRun
    ? language === "python"
      ? "Use print() for output and input() to read each line."
      : "Use console.log() for output and readline() for input."
    : "Syntax highlighting only. Download the file to run it locally.";
  return (
    <section className="console" aria-label="Local console">
      <div className="consoleBar">
        <button
          title="Toggle console"
          aria-label="Toggle console"
          aria-expanded={open}
          onClick={() => expand(!open)}
        >
          {open ? <ChevronDown /> : <ChevronUp />}
        </button>
        {["Output", "Input"].map((label) => (
          <button
            key={label}
            aria-pressed={open && tab === label}
            onClick={() => {
              select(label);
              expand(true);
            }}
          >
            {label === "Output" && <Terminal />}
            {label}
          </button>
        ))}
        <span className="spacer" />
        {result?.text && tab === "Output" && open && !busy && (
          <>
            <button
              aria-label="Copy output"
              title="Copy output"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(result.text);
                  copy(true);
                  setTimeout(() => copy(false), 1500);
                } catch {
                  void manualCopy("Copy output", result.text);
                }
              }}
            >
              {copied ? <Check /> : <Copy />}
            </button>
            <button
              aria-label="Clear output"
              title="Clear output"
              onClick={() => show(null)}
            >
              <Trash2 />
            </button>
          </>
        )}
        {busy ? (
          <button className="stop" onClick={() => cancel.current?.()}>
            <Square />
            Stop
          </button>
        ) : canRun ? (
          <button className="run" onClick={run}>
            <Play size={15} fill="currentColor" />
            Run
          </button>
        ) : (
          <small>Editor only</small>
        )}
      </div>
      {open && (
        <div className="consoleBody">
          {tab === "Input" ? (
            <textarea
              aria-label="Program input"
              maxLength={16000}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Enter one value per line before running. Input stays on this device."
            />
          ) : (
            <>
              <div className={"meta " + result?.phase} role="status">
                {result
                  ? result.phase.toUpperCase() +
                    (result.elapsed ? " · " + result.elapsed + " ms" : "")
                  : "LOCAL CONSOLE"}{" "}
                · {languages[language][0]} · Only you see this
              </div>
              <pre className={result?.phase}>
                {result ? result.text || "Finished without output." : help}
              </pre>
            </>
          )}
        </div>
      )}
    </section>
  );
}
