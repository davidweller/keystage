"use client";

import type { DiagramSpec } from "@/lib/types";

interface Props {
  spec: DiagramSpec;
}

export function GeometryDiagram({ spec }: Props) {
  if (spec.type === "parallel_lines_transversal") {
    const { given_angle, unknown_label, relationship } = spec.params;

    // Top parallel line at y = 55, bottom parallel line at y = 145
    // Transversal runs from (220, 15) to (100, 185)
    // Intersection 1 (top): ~ (192, 55), Intersection 2 (bottom): ~ (128, 145)
    // Given angle sits on the interior right-of-transversal at top line (approx x=175..215, y=55..82)
    // Alternate (Z): interior left-of-transversal at bottom line
    // Co-interior (C): interior right-of-transversal at bottom line
    // Corresponding (F): exterior right-of-transversal at bottom line (below bottom line)

    const unknownPos =
      relationship === "alternate"
        ? { x: 102, y: 135, arcD: "M 103 145 A 24 24 0 0 1 142 125" }
        : relationship === "co_interior"
          ? { x: 158, y: 135, arcD: "M 142 125 A 24 24 0 0 1 153 145" }
          : { x: 152, y: 170, arcD: "M 153 145 A 24 24 0 0 1 114 165" };

    return (
      <div className="flex flex-col items-center rounded-xl border border-slate-200 bg-white p-4">
        <svg
          viewBox="0 0 320 200"
          className="h-44 w-full max-w-xs select-none"
          role="img"
          aria-label={`Parallel lines AB and CD cut by a transversal with given angle ${given_angle} degrees and unknown angle ${unknown_label}`}
        >
          {/* Parallel line AB */}
          <line x1="25" y1="55" x2="295" y2="55" stroke="#1e293b" strokeWidth="2.5" />
          {/* Parallel arrows on AB */}
          <polyline points="248,49 257,55 248,61" fill="none" stroke="#1e293b" strokeWidth="2" />
          <text x="14" y="60" fontSize="13" fontWeight="600" fill="#475569">A</text>
          <text x="300" y="60" fontSize="13" fontWeight="600" fill="#475569">B</text>

          {/* Parallel line CD */}
          <line x1="25" y1="145" x2="295" y2="145" stroke="#1e293b" strokeWidth="2.5" />
          {/* Parallel arrows on CD */}
          <polyline points="248,139 257,145 248,151" fill="none" stroke="#1e293b" strokeWidth="2" />
          <text x="14" y="150" fontSize="13" fontWeight="600" fill="#475569">C</text>
          <text x="300" y="150" fontSize="13" fontWeight="600" fill="#475569">D</text>

          {/* Transversal */}
          <line x1="220" y1="15" x2="100" y2="185" stroke="#4f46e5" strokeWidth="2.5" />

          {/* Given angle arc (top interior right) */}
          <path
            d="M 216 55 A 24 24 0 0 1 178 75"
            fill="none"
            stroke="#0ea5e9"
            strokeWidth="2.5"
          />
          <text
            x="206"
            y="82"
            fontSize="14"
            fontWeight="700"
            fill="#0369a1"
          >
            {given_angle}°
          </text>

          {/* Unknown angle arc */}
          <path
            d={unknownPos.arcD}
            fill="none"
            stroke="#f59e0b"
            strokeWidth="2.5"
          />
          <text
            x={unknownPos.x}
            y={unknownPos.y}
            fontSize="15"
            fontWeight="700"
            fill="#b45309"
          >
            {unknown_label}
          </text>
        </svg>
        <p className="mt-1 text-xs text-slate-400">Diagram not drawn to scale</p>
      </div>
    );
  }

  if (spec.type === "right_triangle") {
    const { base_label, height_label, hypotenuse_label } = spec.params;
    return (
      <div className="flex flex-col items-center rounded-xl border border-slate-200 bg-white p-4">
        <svg
          viewBox="0 0 300 185"
          className="h-44 w-full max-w-xs select-none"
          role="img"
          aria-label={`Right-angled triangle with base ${base_label}, height ${height_label}, and hypotenuse ${hypotenuse_label}`}
        >
          {/* Triangle */}
          <polygon
            points="65,148 245,148 65,36"
            fill="#eef2ff"
            stroke="#1e293b"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          {/* Right-angle square */}
          <polyline
            points="65,130 83,130 83,148"
            fill="none"
            stroke="#4f46e5"
            strokeWidth="2"
          />
          {/* Height label (left) */}
          <text
            x="52"
            y="98"
            textAnchor="end"
            fontSize="14"
            fontWeight="700"
            fill={height_label.includes("x") ? "#b45309" : "#0369a1"}
          >
            {height_label}
          </text>
          {/* Base label (bottom) */}
          <text
            x="155"
            y="170"
            textAnchor="middle"
            fontSize="14"
            fontWeight="700"
            fill={base_label.includes("x") ? "#b45309" : "#0369a1"}
          >
            {base_label}
          </text>
          {/* Hypotenuse label (slanted side) */}
          <text
            x="170"
            y="80"
            textAnchor="start"
            fontSize="14"
            fontWeight="700"
            fill={hypotenuse_label.includes("x") ? "#b45309" : "#0369a1"}
          >
            {hypotenuse_label}
          </text>
        </svg>
        <p className="mt-1 text-xs text-slate-400">Diagram not drawn to scale</p>
      </div>
    );
  }

  // straight_line_angles
  const { given_angle, unknown_label } = spec.params;
  return (
    <div className="flex flex-col items-center rounded-xl border border-slate-200 bg-white p-4">
      <svg
        viewBox="0 0 320 140"
        className="h-36 w-full max-w-xs select-none"
        role="img"
        aria-label={`Angles on a straight line: ${given_angle} degrees and ${unknown_label}`}
      >
        <line x1="25" y1="105" x2="295" y2="105" stroke="#1e293b" strokeWidth="2.5" />
        <line x1="160" y1="105" x2="225" y2="25" stroke="#4f46e5" strokeWidth="2.5" />
        <path d="M 192 105 A 32 32 0 0 0 180 80" fill="none" stroke="#0ea5e9" strokeWidth="2.5" />
        <text x="200" y="92" fontSize="14" fontWeight="700" fill="#0369a1">
          {given_angle}°
        </text>
        <path d="M 128 105 A 32 32 0 0 1 180 80" fill="none" stroke="#f59e0b" strokeWidth="2.5" />
        <text x="115" y="84" fontSize="15" fontWeight="700" fill="#b45309">
          {unknown_label}
        </text>
      </svg>
      <p className="mt-1 text-xs text-slate-400">Diagram not drawn to scale</p>
    </div>
  );
}
