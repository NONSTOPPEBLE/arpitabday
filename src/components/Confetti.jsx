import { useMemo } from "react";

const colors = ["#d9b36f", "#e7c994", "#b94c6c", "#8d2948", "#f0d7b0"];

export default function Confetti() {
  const pieces = useMemo(
    () =>
      Array.from({ length: 44 }, (_, index) => ({
        id: index,
        left: `${(index * 37 + 8) % 100}%`,
        delay: `${((index * 13) % 100) / 10}s`,
        duration: `${8 + ((index * 7) % 70) / 10}s`,
        color: colors[index % colors.length],
        width: index % 4 === 0 ? "3px" : "5px",
        height: index % 4 === 0 ? "8px" : "11px",
      })),
    [],
  );

  return (
    <div className="confetti-field" aria-hidden="true">
      {pieces.map((piece) => (
        <span
          className="confetti-piece"
          key={piece.id}
          style={{
            left: piece.left,
            animationDelay: piece.delay,
            animationDuration: piece.duration,
            backgroundColor: piece.color,
            width: piece.width,
            height: piece.height,
          }}
        />
      ))}
    </div>
  );
}
