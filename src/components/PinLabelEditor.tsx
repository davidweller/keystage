"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  ImagePlus,
  MapPin,
  Sparkles,
  Trash2,
} from "lucide-react";
import type { DemoTopic } from "@/lib/demo-data";
import {
  loadCustomPinDiagrams,
  saveCustomPinDiagrams,
  type CustomPinDiagram,
  type CustomPinPoint,
} from "@/lib/storage/parent-assets";

interface Props {
  topics: DemoTopic[];
}

const SAMPLE_LEAF_SVG_DATA_URL =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 220">
      <rect width="420" height="220" rx="12" fill="#f0fdf4"/>
      <rect x="24" y="22" width="372" height="16" rx="4" fill="#bbf7d0" stroke="#16a34a" stroke-width="2"/>
      <rect x="24" y="42" width="372" height="58" rx="4" fill="#dcfce7" stroke="#15803d" stroke-width="2"/>
      <g fill="#4ade80" stroke="#15803d" stroke-width="1.5">
        <rect x="34" y="48" width="26" height="46" rx="6"/>
        <rect x="68" y="48" width="26" height="46" rx="6"/>
        <rect x="102" y="48" width="26" height="46" rx="6"/>
        <rect x="136" y="48" width="26" height="46" rx="6"/>
        <rect x="170" y="48" width="26" height="46" rx="6"/>
        <rect x="204" y="48" width="26" height="46" rx="6"/>
        <rect x="238" y="48" width="26" height="46" rx="6"/>
        <rect x="272" y="48" width="26" height="46" rx="6"/>
        <rect x="306" y="48" width="26" height="46" rx="6"/>
        <rect x="340" y="48" width="26" height="46" rx="6"/>
      </g>
      <rect x="24" y="106" width="372" height="68" rx="4" fill="#ecfdf5" stroke="#22c55e" stroke-width="2" stroke-dasharray="5 4"/>
      <g fill="#86efac" stroke="#16a34a" stroke-width="1.5">
        <circle cx="66" cy="134" r="16"/>
        <circle cx="132" cy="148" r="15"/>
        <circle cx="204" cy="130" r="17"/>
        <circle cx="282" cy="146" r="16"/>
        <circle cx="348" cy="132" r="15"/>
      </g>
      <rect x="24" y="178" width="160" height="18" rx="4" fill="#bbf7d0" stroke="#16a34a" stroke-width="2"/>
      <rect x="236" y="178" width="160" height="18" rx="4" fill="#bbf7d0" stroke="#16a34a" stroke-width="2"/>
      <ellipse cx="192" cy="187" rx="8" ry="6" fill="#15803d"/>
      <ellipse cx="228" cy="187" rx="8" ry="6" fill="#15803d"/>
    </svg>`
  );

function downscaleRasterIfNeeded(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.onload = () => {
      const dataUrl = String(reader.result ?? "");
      if (file.type === "image/svg+xml") {
        resolve(dataUrl);
        return;
      }
      const img = new Image();
      img.onload = () => {
        const maxWidth = 960;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/png", 0.9));
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export function PinLabelEditor({ topics }: Props) {
  const [savedDiagrams, setSavedDiagrams] = useState<CustomPinDiagram[]>([]);
  const [title, setTitle] = useState("");
  const [subjectSlug, setSubjectSlug] = useState<
    "ks3-science" | "ks3-geography"
  >("ks3-science");
  const [topicSlug, setTopicSlug] = useState<string>("all");
  const [imageDataUrl, setImageDataUrl] = useState<string>("");
  const [pins, setPins] = useState<CustomPinPoint[]>([]);
  const [selectedPinId, setSelectedPinId] = useState<number | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setSavedDiagrams(loadCustomPinDiagrams());
  }, []);

  const subjectTopics = useMemo(
    () =>
      topics
        .filter((t) => t.subject_slug === subjectSlug)
        .sort((a, b) => a.year_group - b.year_group || a.order_index - b.order_index),
    [topics, subjectSlug]
  );

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatusMsg(null);
    try {
      const dataUrl = await downscaleRasterIfNeeded(file);
      setImageDataUrl(dataUrl);
      if (!title.trim()) {
        setTitle(file.name.replace(/\.[^.]+$/, ""));
      }
      setPins([]);
      setSelectedPinId(null);
    } catch {
      setStatusMsg("Could not load that file — please try an SVG, PNG, or JPG.");
    }
  }

  function loadSampleLeafDiagram() {
    setSubjectSlug("ks3-science");
    setTopicSlug("y8-bio-plants");
    setTitle("Leaf Cross-Section (Custom)");
    setImageDataUrl(SAMPLE_LEAF_SVG_DATA_URL);
    setPins([
      {
        id: 1,
        xPct: 50,
        yPct: 14,
        label: "Waxy Cuticle",
        role: "Reduces water loss by evaporation from the upper leaf surface",
      },
      {
        id: 2,
        xPct: 35,
        yPct: 32,
        label: "Palisade Mesophyll",
        role: "Packed with chloroplasts for maximum photosynthesis",
      },
      {
        id: 3,
        xPct: 68,
        yPct: 64,
        label: "Spongy Mesophyll",
        role: "Air spaces allow CO₂ and O₂ gases to diffuse rapidly",
      },
      {
        id: 4,
        xPct: 50,
        yPct: 86,
        label: "Stoma & Guard Cells",
        role: "Pore on lower surface controlling gas exchange and transpiration",
      },
    ]);
    setSelectedPinId(1);
    setStatusMsg("Sample Leaf Cross-Section loaded — click anywhere on the image to add more pins or Save.");
  }

  function handleCanvasClick(e: React.MouseEvent<HTMLDivElement>) {
    if (!imageDataUrl) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const xPct = Number((((e.clientX - rect.left) / rect.width) * 100).toFixed(1));
    const yPct = Number((((e.clientY - rect.top) / rect.height) * 100).toFixed(1));
    const nextId = pins.length > 0 ? Math.max(...pins.map((p) => p.id)) + 1 : 1;
    const newPin: CustomPinPoint = {
      id: nextId,
      xPct: Math.max(3, Math.min(97, xPct)),
      yPct: Math.max(3, Math.min(97, yPct)),
      label: `Structure ${nextId}`,
      role: "",
    };
    setPins((prev) => [...prev, newPin]);
    setSelectedPinId(nextId);
    setStatusMsg(null);
  }

  function updatePin(id: number, patch: Partial<CustomPinPoint>) {
    setPins((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  }

  function removePin(id: number) {
    setPins((prev) => prev.filter((p) => p.id !== id));
    if (selectedPinId === id) setSelectedPinId(null);
  }

  function handleSaveDiagram() {
    if (!title.trim() || !imageDataUrl || pins.length < 2) {
      setStatusMsg(
        "Give the diagram a title, upload an image/SVG, and place at least 2 numbered pins."
      );
      return;
    }
    const cleanPins = pins.map((p, idx) => ({
      ...p,
      id: idx + 1,
      label: p.label.trim() || `Label ${idx + 1}`,
      role: p.role.trim(),
    }));
    const entry: CustomPinDiagram = {
      id: `custom-pin-${Date.now()}`,
      title: title.trim(),
      subject_slug: subjectSlug,
      topic_slug: topicSlug,
      image_data_url: imageDataUrl,
      pins: cleanPins,
      created_at: new Date().toISOString(),
    };
    const next = [entry, ...savedDiagrams];
    setSavedDiagrams(next);
    saveCustomPinDiagrams(next);
    setStatusMsg(
      `Saved "${entry.title}" (${cleanPins.length} pins)! Students can now practise it inside the Interactive Lab.`
    );
  }

  function handleDeleteDiagram(id: string) {
    const next = savedDiagrams.filter((d) => d.id !== id);
    setSavedDiagrams(next);
    saveCustomPinDiagrams(next);
  }

  return (
    <div className="space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-slate-600 dark:text-slate-400">
          Upload any blank Science or Geography diagram (SVG/PNG/JPG), click to place coordinate pins, and publish it directly into the student&apos;s Interactive Lab.
        </p>
        <button
          type="button"
          onClick={loadSampleLeafDiagram}
          className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-3 py-1.5 font-semibold text-emerald-800 hover:bg-emerald-100 dark:bg-emerald-500/20 dark:text-emerald-300 dark:hover:bg-emerald-500/30"
        >
          <Sparkles className="h-3.5 w-3.5" />
          Load Sample Leaf Diagram
        </button>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Left: Metadata & Interactive Coordinate Canvas */}
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-800/60">
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Diagram Title</span>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Heart Chambers or Coastal Stack"
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 outline-none placeholder:text-slate-400 focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-indigo-400"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Subject</span>
              <select
                value={subjectSlug}
                onChange={(e) => {
                  setSubjectSlug(
                    e.target.value as "ks3-science" | "ks3-geography"
                  );
                  setTopicSlug("all");
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-indigo-400"
              >
                <option value="ks3-science">Science</option>
                <option value="ks3-geography">Geography</option>
              </select>
            </label>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <label className="space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Attach to Topic</span>
              <select
                value={topicSlug}
                onChange={(e) => setTopicSlug(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-indigo-400"
              >
                <option value="all">All topics in subject</option>
                {subjectTopics.map((t) => (
                  <option key={t.slug} value={t.slug}>
                    Y{t.year_group} • {t.title}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex flex-col justify-end">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/svg+xml,image/png,image/jpeg,image/webp"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-indigo-200 bg-white px-3 py-1.5 font-semibold text-indigo-700 hover:bg-indigo-50 dark:border-indigo-500/30 dark:bg-slate-900 dark:text-indigo-300 dark:hover:bg-indigo-950/50"
              >
                <ImagePlus className="h-3.5 w-3.5" />
                Upload SVG / Image
              </button>
            </div>
          </div>

          {/* Clickable Coordinate Placement Canvas */}
          <div className="space-y-1.5">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {imageDataUrl
                ? "Click anywhere on the diagram below to drop a numbered coordinate pin:"
                : "Upload a diagram or click \"Load Sample Leaf Diagram\" to begin placing pins."}
            </p>
            <div
              onClick={handleCanvasClick}
              className={`relative overflow-hidden rounded-xl border-2 border-dashed bg-white dark:bg-slate-950 ${
                imageDataUrl
                  ? "cursor-crosshair border-emerald-300 dark:border-emerald-500/50"
                  : "flex min-h-[180px] items-center justify-center border-slate-200 dark:border-slate-700"
              }`}
            >
              {imageDataUrl ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={imageDataUrl}
                    alt={title || "Uploaded diagram"}
                    className="block max-h-64 w-full select-none object-contain"
                    draggable={false}
                  />
                  {pins.map((pin, idx) => {
                    const isSelected = selectedPinId === pin.id;
                    return (
                      <button
                        key={pin.id}
                        type="button"
                        onClick={(ev) => {
                          ev.stopPropagation();
                          setSelectedPinId(pin.id);
                        }}
                        style={{
                          left: `${pin.xPct}%`,
                          top: `${pin.yPct}%`,
                        }}
                        title={`${pin.label} (${pin.xPct}%, ${pin.yPct}%)`}
                        className={`absolute flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white text-[11px] font-extrabold text-white shadow-sm transition ${
                          isSelected
                            ? "scale-110 bg-indigo-600 ring-2 ring-indigo-300"
                            : "bg-emerald-600 hover:bg-emerald-700"
                        }`}
                      >
                        {idx + 1}
                      </button>
                    );
                  })}
                </>
              ) : (
                <div className="p-6 text-center text-slate-400 dark:text-slate-500">
                  <MapPin className="mx-auto mb-1.5 h-6 w-6" />
                  <p>No diagram uploaded yet</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right: Pin Coordinates & Labels Table */}
        <div className="flex flex-col justify-between space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-800/60">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-800 dark:text-slate-100">
                Placed Coordinate Pins ({pins.length})
              </span>
              {pins.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setPins([]);
                    setSelectedPinId(null);
                  }}
                  className="text-[11px] font-semibold text-rose-600 hover:underline dark:text-rose-400"
                >
                  Clear All Pins
                </button>
              )}
            </div>

            {pins.length === 0 ? (
              <p className="rounded-lg border border-slate-200 bg-white p-4 text-center text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
                Click on your uploaded diagram to add pins (minimum 2).
              </p>
            ) : (
              <div className="max-h-60 space-y-2 overflow-y-auto pr-1">
                {pins.map((pin, idx) => (
                  <div
                    key={pin.id}
                    onClick={() => setSelectedPinId(pin.id)}
                    className={`space-y-1.5 rounded-lg border bg-white p-2.5 transition dark:bg-slate-900 ${
                      selectedPinId === pin.id
                        ? "border-indigo-400 ring-1 ring-indigo-200 dark:border-indigo-400 dark:ring-indigo-500/30"
                        : "border-slate-200 dark:border-slate-700"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-bold text-slate-900 dark:text-slate-100">
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-indigo-600 text-[10px] text-white">
                          {idx + 1}
                        </span>
                        <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                          ({pin.xPct}%, {pin.yPct}%)
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={(ev) => {
                          ev.stopPropagation();
                          removePin(pin.id);
                        }}
                        className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:text-slate-500 dark:hover:bg-rose-500/15 dark:hover:text-rose-400"
                        aria-label="Remove pin"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="grid gap-1.5 sm:grid-cols-2">
                      <input
                        type="text"
                        value={pin.label}
                        onChange={(e) => updatePin(pin.id, { label: e.target.value })}
                        placeholder="Label (e.g. Chloroplast)"
                        className="rounded border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-900 outline-none placeholder:text-slate-400 focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-indigo-400"
                      />
                      <input
                        type="text"
                        value={pin.role}
                        onChange={(e) => updatePin(pin.id, { role: e.target.value })}
                        placeholder="Optional role / hint"
                        className="rounded border border-slate-200 bg-white px-2 py-1 text-xs text-slate-900 outline-none placeholder:text-slate-400 focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-indigo-400"
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2 border-t border-slate-200 pt-3 dark:border-slate-700">
            <button
              type="button"
              onClick={handleSaveDiagram}
              className="w-full rounded-xl bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-700"
            >
              Save Custom Pin &amp; Label Diagram
            </button>
            {statusMsg && (
              <p className="inline-flex items-center gap-1.5 font-medium text-emerald-800 dark:text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                <span>{statusMsg}</span>
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Saved Custom Diagrams Library */}
      {savedDiagrams.length > 0 && (
        <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-800/60">
          <h4 className="font-bold text-slate-900 dark:text-slate-100">
            Saved Household Diagrams ({savedDiagrams.length})
          </h4>
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {savedDiagrams.map((d) => (
              <div
                key={d.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white p-2.5 dark:border-slate-700 dark:bg-slate-900"
              >
                <div className="min-w-0">
                  <p className="truncate font-bold text-slate-900 dark:text-slate-100">{d.title}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {d.subject_slug === "ks3-science" ? "Science" : "Geography"} •{" "}
                    {d.pins.length} pins
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteDiagram(d.id)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:text-slate-500 dark:hover:bg-rose-500/15 dark:hover:text-rose-400"
                  aria-label="Delete custom diagram"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
