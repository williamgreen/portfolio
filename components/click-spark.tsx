"use client";

import { useEffect, useRef } from "react";

interface Spark {
  x: number;
  y: number;
  angle: number;
  startTime: number;
}

interface ClickSparkProps {
  sparkColor?: string;
  sparkOpacity?: number;
  sparkSize?: number;
  sparkRadius?: number;
  sparkCount?: number;
  duration?: number;
  extraScale?: number;
}

// Draws short radiating lines from the cursor on every click.
export default function ClickSpark({
  sparkColor = "currentColor",
  sparkOpacity = 0.3,
  sparkSize = 6,
  sparkRadius = 12,
  sparkCount = 6,
  duration = 300,
  extraScale = 1,
}: ClickSparkProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sparksRef = useRef<Spark[]>([]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Sized when a spark is about to be drawn rather than on every resize:
    // phones resize the viewport while scrolling (the address bar comes and
    // goes), and reallocating a full-screen canvas each time stutters
    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      const w = Math.round(window.innerWidth * dpr);
      const h = Math.round(window.innerHeight * dpr);
      if (canvas.width === w && canvas.height === h) return;
      canvas.width = w;
      canvas.height = h;
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const easeOut = (t: number) => t * (2 - t);
    let frame = 0;
    let color = sparkColor;

    // Only runs while there are sparks on screen. A loop that kept clearing
    // a full-screen canvas every frame made the browser upload and composite
    // that canvas 60-120 times a second, on every page, for nothing.
    const draw = (now: number) => {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      ctx.globalAlpha = sparkOpacity;

      sparksRef.current = sparksRef.current.filter((spark) => {
        const elapsed = now - spark.startTime;
        if (elapsed >= duration) return false;
        const progress = easeOut(Math.max(0, elapsed) / duration);
        const distance = progress * sparkRadius * extraScale;
        const length = sparkSize * (1 - progress);
        const x1 = spark.x + distance * Math.cos(spark.angle);
        const y1 = spark.y + distance * Math.sin(spark.angle);
        const x2 = spark.x + (distance + length) * Math.cos(spark.angle);
        const y2 = spark.y + (distance + length) * Math.sin(spark.angle);
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.5;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        return true;
      });

      frame = sparksRef.current.length ? requestAnimationFrame(draw) : 0;
      // Gone when the sparks are: even empty, a full-screen canvas is a layer
      // the size of the window over everything, blended in on every frame
      // of a scroll
      if (!frame) canvas.style.display = "none";
    };

    const onClick = (e: MouseEvent) => {
      // None at all while a dialog that wants none is on the page: the work
      // board's open card is, for a moment after it's back down, lying over
      // its card on the board as its video finishes fading, with the page
      // round it in reach again. A spark then has the browser draw its
      // full-screen canvas over that fade, on every frame of it, and frames
      // are dropped.
      if (document.querySelector('[role="dialog"][data-no-spark]')) return;
      // No sparks on interactive elements or the nav
      const target = e.target as Element | null;
      if (
        target?.closest(
          'a, button, nav, input, textarea, select, label, summary, [role="button"], [role="link"], [data-no-spark]'
        )
      )
        return;
      // Read once per click, not every frame: reading a computed style can
      // make the browser recalculate styles there and then
      if (sparkColor === "currentColor") color = getComputedStyle(canvas).color;
      const now = performance.now();
      for (let i = 0; i < sparkCount; i++) {
        sparksRef.current.push({
          x: e.clientX,
          y: e.clientY,
          angle: (2 * Math.PI * i) / sparkCount,
          startTime: now,
        });
      }
      if (!frame) {
        canvas.style.display = "block";
        resize();
        frame = requestAnimationFrame(draw);
      }
    };
    window.addEventListener("click", onClick);

    return () => {
      window.removeEventListener("click", onClick);
      cancelAnimationFrame(frame);
    };
  }, [sparkColor, sparkOpacity, sparkSize, sparkRadius, sparkCount, duration, extraScale]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="text-foreground"
      style={{
        position: "fixed",
        display: "none",
        top: 0,
        left: 0,
        width: "100vw",
        height: "100vh",
        pointerEvents: "none",
        zIndex: 9999,
      }}
    />
  );
}
