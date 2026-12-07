"use client";

import { useRef, useState } from "react";
import { CheckCircle2, Eraser, Eye, PenTool, Sparkles } from "lucide-react";

const COLORS = ["#0f172a", "#4f46e5", "#0ea5e9", "#e11d48"];

interface Props {
  promptMarkdown?: string;
  expectedLatex?: string;
}

export function ScratchpadCanvas({ promptMarkdown, expectedLatex }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const [color, setColor] = useState(COLORS[0]);
  const [hasInk, setHasInk] = useState(false);
  const [checking, setChecking] = useState(false);
  const [visionNotice, setVisionNotice] = useState<string | null>(null);
  const [visionDraft, setVisionDraft] = useState<{
    transcription: string;
    feedback: string;
    confirmed: boolean;
  } | null>(null);

  function getPos(e: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  }

  function handlePointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    canvas.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    setHasInk(true);
    const { x, y } = getPos(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.6;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
  }

  function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current) return;
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const { x, y } = getPos(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  }

  function handlePointerUp() {
    drawingRef.current = false;
  }

  function clearCanvas() {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasInk(false);
    setVisionDraft(null);
    setVisionNotice(null);
  }

  async function handleCheckWorking() {
    const canvas = canvasRef.current;
    if (!canvas || !promptMarkdown || !expectedLatex || checking) return;
    setChecking(true);
    setVisionNotice(null);
    setVisionDraft(null);

    try {
      // Composite onto an opaque white downscaled canvas (540x180) to keep token cost tiny
      const exportCanvas = document.createElement("canvas");
      exportCanvas.width = 540;
      exportCanvas.height = 180;
      const ectx = exportCanvas.getContext("2d");
      if (!ectx) return;
      ectx.fillStyle = "#ffffff";
      ectx.fillRect(0, 0, exportCanvas.width, exportCanvas.height);
      ectx.drawImage(canvas, 0, 0, exportCanvas.width, exportCanvas.height);
      const imageDataUrl = exportCanvas.toDataURL("image/png");

      const res = await fetch("/api/ai/check-working", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          image_data_url: imageDataUrl,
          prompt_markdown: promptMarkdown,
          expected_latex: expectedLatex,
        }),
      });
      const data = await res.json();
      if (data.fallback) {
        setVisionNotice(data.message);
      } else if (data.result) {
        setVisionDraft({
          transcription: data.result.transcription,
          feedback: data.result.feedback,
          confirmed: false,
        });
      }
    } catch {
      setVisionNotice("Unable to check working right now—your rough pad stays local.");
    } finally {
      setChecking(false);
    }
  }

  return (
    <div className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-medium text-slate-600">
          <PenTool className="h-3.5 w-3.5 text-indigo-600" />
          <span>Rough Scratchpad (private &amp; local by default)</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {COLORS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setColor(c)}
              aria-label={`Select ink colour ${c}`}
              className={`h-5 w-5 rounded-full border-2 transition ${
                color === c ? "scale-110 border-indigo-500" : "border-slate-200"
              }`}
              style={{ backgroundColor: c }}
            />
          ))}
          {promptMarkdown && expectedLatex && (
            <button
              type="button"
              disabled={!hasInk || checking}
              onClick={handleCheckWorking}
              className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-40"
            >
              <Eye className="h-3.5 w-3.5" />
              {checking ? "Reading..." : "Check my working"}
            </button>
          )}
          <button
            type="button"
            onClick={clearCanvas}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
          >
            <Eraser className="h-3.5 w-3.5" />
            Clear
          </button>
        </div>
      </div>

      <canvas
        ref={canvasRef}
        width={720}
        height={240}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="h-44 w-full touch-none rounded-lg border border-dashed border-slate-300 bg-slate-50/70"
      />

      {visionNotice && (
        <p className="rounded-lg bg-slate-50 p-2.5 text-xs text-slate-600">
          {visionNotice}
        </p>
      )}

      {/* PRD §5.5: Always show transcription back to student for confirmation BEFORE showing/logging feedback */}
      {visionDraft && (
        <div className="space-y-2 rounded-xl border border-indigo-200 bg-indigo-50/50 p-3 text-xs">
          <p className="font-bold text-indigo-900">
            Step 1 — Did I read your handwriting right?
          </p>
          <p className="rounded-lg bg-white p-2 font-mono text-slate-800 ring-1 ring-slate-200">
            {visionDraft.transcription}
          </p>
          {!visionDraft.confirmed ? (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  setVisionDraft((prev) =>
                    prev ? { ...prev, confirmed: true } : null
                  )
                }
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-700"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Yes, check my steps
              </button>
              <button
                type="button"
                onClick={() => setVisionDraft(null)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-600 hover:bg-slate-50"
              >
                No, misread (dismiss)
              </button>
            </div>
          ) : (
            <div className="flex items-start gap-2 rounded-lg bg-white p-2.5 text-slate-700 ring-1 ring-emerald-200">
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <p>{visionDraft.feedback}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
