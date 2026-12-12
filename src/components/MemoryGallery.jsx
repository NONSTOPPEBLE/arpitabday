import { useEffect, useRef, useState } from "react";
import anime from "animejs";

export default function MemoryGallery({
  memories,
  closingWish,
  galleryCopy,
  onRestart,
}) {
  const [activePhoto, setActivePhoto] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const photoRef = useRef(null);
  const captionRef = useRef(null);
  const featuredMemories = memories.filter((memory) => memory.featured);
  const galleryMemories = memories.filter((memory) => !memory.featured);
  const activeMemory = featuredMemories[activePhoto];

  useEffect(() => {
    const tiles = Array.from(document.querySelectorAll(".memory-tile"));
    if (!tiles.length) return undefined;

    const scrollRoot = tiles[0].closest(".story-scroll");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reducedMotion) return undefined;

    if (!("IntersectionObserver" in window)) {
      anime({
        targets: tiles,
        opacity: [0, 1],
        translateY: [28, 0],
        duration: 720,
        delay: anime.stagger(65),
        easing: "easeOutCubic",
      });
      return () => anime.remove(tiles);
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const index = tiles.indexOf(entry.target);
          anime({
            targets: entry.target,
            opacity: [0, 1],
            translateY: [30, 0],
            scale: [0.97, 1],
            duration: 760,
            delay: (index % 3) * 70,
            easing: "easeOutCubic",
          });
          observer.unobserve(entry.target);
        });
      },
      { root: scrollRoot, rootMargin: "0px 0px -8% 0px", threshold: 0.12 },
    );

    tiles.forEach((tile) => observer.observe(tile));
    return () => {
      observer.disconnect();
      anime.remove(tiles);
    };
  }, []);

  useEffect(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (isPaused || reducedMotion.matches) return undefined;

    const timer = window.setInterval(() => {
      setActivePhoto((current) => (current + 1) % featuredMemories.length);
    }, 4600);
    return () => window.clearInterval(timer);
  }, [isPaused]);

  useEffect(() => {
    const image = photoRef.current;
    if (!image) return undefined;

    anime.remove(image);
    anime.remove(captionRef.current);
    anime({
      targets: image,
      opacity: [0, 1],
      scale: [1.035, 1],
      translateY: [12, 0],
      filter: ["blur(5px)", "blur(0px)"],
      duration: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? 0
        : 820,
      easing: "easeOutCubic",
    });
    anime({
      targets: captionRef.current,
      opacity: [0, 1],
      translateY: [7, 0],
      duration: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? 0
        : 640,
      easing: "easeOutQuad",
    });
    return () => {
      anime.remove(image);
      anime.remove(captionRef.current);
    };
  }, [activePhoto]);

  function movePhoto(direction) {
    setActivePhoto(
      (current) =>
        (current + direction + featuredMemories.length) % featuredMemories.length,
    );
  }

  return (
    <div className="memories-page">
      <header className="memories-heading">
        <h1>{galleryCopy.heading} <span className="gold-heart">♡</span></h1>
      </header>

      <section className="featured-memory" aria-label="Featured memories slideshow">
        <div className="caption-plaque" ref={captionRef} aria-live="polite">
          <p className="caption-first">{galleryCopy.captionFirst}</p>
          <p className="caption-second">{galleryCopy.captionSecond}</p>
        </div>

        <figure
          className="featured-photo-frame"
          style={{ aspectRatio: `${activeMemory.width} / ${activeMemory.height}` }}
        >
          <img
            ref={photoRef}
            className="featured-photo"
            src={activeMemory.src}
            alt={activeMemory.alt}
            width={activeMemory.width}
            height={activeMemory.height}
            fetchPriority="high"
          />
        </figure>

        <div className="slideshow-controls">
          <button
            className="icon-button"
            type="button"
            onClick={() => movePhoto(-1)}
            aria-label="Previous featured photo"
          >
            ←
          </button>
          <button
            className="icon-button"
            type="button"
            onClick={() => movePhoto(1)}
            aria-label="Next featured photo"
          >
            →
          </button>
          <button
            className="text-button"
            type="button"
            onClick={() => setIsPaused((paused) => !paused)}
            aria-pressed={isPaused}
          >
            {isPaused ? "Resume" : "Pause"}
          </button>
        </div>
      </section>

      <section className="memory-wall" aria-label="Additional photos">
        <div className="memory-grid">
          {galleryMemories.map((memory) => (
            <figure
              className="memory-tile"
              key={memory.file}
              style={{ aspectRatio: `${memory.width} / ${memory.height}` }}
            >
              <img
                src={memory.src}
                alt={memory.alt}
                width={memory.width}
                height={memory.height}
                loading="lazy"
                decoding="async"
              />
            </figure>
          ))}
        </div>
      </section>

      <p className="closing-wish">{closingWish}</p>
      <button className="primary-button restart-button" type="button" onClick={onRestart}>
        Watch again ♡
      </button>
    </div>
  );
}
