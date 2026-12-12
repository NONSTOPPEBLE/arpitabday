import { useEffect, useRef } from "react";

const glyphs = "01ABCDEFGHIJKLMNOPQRSTUVWXYZ♡✦";

export default function MatrixRain({ intensity = 0, message = "" }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas.getContext("2d");
    const phrase = Array.from(message || "HAPPY BIRTHDAY ");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let columns = [];
    let frameId;
    let previousFrame = 0;

    function resize() {
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.floor(window.innerWidth * ratio);
      canvas.height = Math.floor(window.innerHeight * ratio);
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      columns = Array.from({ length: Math.ceil(window.innerWidth / 22) }, () =>
        Math.random() * (window.innerHeight / 20),
      );
    }

    function draw(timestamp) {
      frameId = window.requestAnimationFrame(draw);
      if (timestamp - previousFrame < 42) return;
      previousFrame = timestamp;

      context.globalCompositeOperation = "destination-out";
      context.fillStyle = "rgba(0, 0, 0, 0.12)";
      context.fillRect(0, 0, window.innerWidth, window.innerHeight);
      context.globalCompositeOperation = "source-over";
      context.font = "13px Consolas, monospace";

      columns.forEach((drop, index) => {
        const x = index * 22;
        const row = Math.floor(drop);
        const character =
          index % 7 === 0
            ? phrase[(row + index) % phrase.length]
            : glyphs[Math.floor(Math.random() * glyphs.length)];
        const bright = Math.random() > 0.94;
        context.fillStyle = bright
          ? `rgba(255, 195, 220, ${intensity})`
          : `rgba(235, 82, 150, ${intensity * 0.7})`;
        context.fillText(character, x, row * 20);
        columns[index] =
          row * 20 > window.innerHeight && Math.random() > 0.975 ? 0 : drop + 0.55;
      });
    }

    resize();
    window.addEventListener("resize", resize);
    if (!reducedMotion.matches && intensity > 0) {
      frameId = window.requestAnimationFrame(draw);
    }

    return () => {
      window.cancelAnimationFrame(frameId);
      window.removeEventListener("resize", resize);
      context.clearRect(0, 0, canvas.width, canvas.height);
    };
  }, [intensity, message]);

  return (
    <canvas
      ref={canvasRef}
      className="matrix-rain"
      aria-hidden="true"
      style={{ opacity: intensity > 0 ? 1 : 0 }}
    />
  );
}
