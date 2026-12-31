"use client";

import { useEffect, useRef, useState } from "react";

/** A blank page you can draw on. Nothing is kept. */
export function Scribble() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const last = useRef<{ x: number; y: number } | null>(null);
  const [drawn, setDrawn] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current!;
    canvas.width = canvas.clientWidth * devicePixelRatio;
    canvas.height = canvas.clientHeight * devicePixelRatio;
  }, []);

  function draw(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!last.current) return;
    const context = e.currentTarget.getContext("2d");
    const box = e.currentTarget.getBoundingClientRect();
    const here = { x: ((e.clientX - box.left) / box.width) * e.currentTarget.width, y: ((e.clientY - box.top) / box.height) * e.currentTarget.height };
    if (!context) return;
    context.lineWidth = 3.5 * devicePixelRatio;
    context.lineCap = "round";
    context.strokeStyle = "#17262b";
    context.beginPath();
    context.moveTo(last.current.x, last.current.y);
    context.lineTo(here.x, here.y);
    context.stroke();
    last.current = here;
  }

  return (
    <div className="sheet relative mx-auto w-full max-w-xl [--sheet:#fff]">
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="h-52 w-full touch-none"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          const box = e.currentTarget.getBoundingClientRect();
          last.current = { x: ((e.clientX - box.left) / box.width) * e.currentTarget.width, y: ((e.clientY - box.top) / box.height) * e.currentTarget.height };
          setDrawn(true);
          draw(e);
        }}
        onPointerMove={draw}
        onPointerUp={() => (last.current = null)}
        onPointerCancel={() => (last.current = null)}
      />
      {drawn && (
        <button
          type="button"
          onClick={() => {
            const canvas = canvasRef.current!;
            canvas.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height);
            setDrawn(false);
          }}
          className="absolute bottom-3 right-5 min-h-10 font-bold text-[#17262b] underline underline-offset-4"
        >
          Fresh sheet
        </button>
      )}
    </div>
  );
}
