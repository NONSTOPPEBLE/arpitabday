import { useEffect, useRef } from "react";
import anime from "animejs";
import MemoryGallery from "./MemoryGallery.jsx";

export default function StoryContent({
  chapter,
  birthdayContent,
  direction,
  isTransitioning,
  onNext,
  onRestart,
  onTransitionComplete,
}) {
  const contentRef = useRef(null);

  useEffect(() => {
    const element = contentRef.current;
    if (!element) return undefined;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const duration = reducedMotion ? 0 : 780;
    const timeline = anime.timeline({
      easing: "easeOutCubic",
      complete: onTransitionComplete,
    });

    anime.remove(element);
    timeline.add({
      targets: element,
      opacity: [0, 1],
      translateX: [direction * 36, 0],
      translateY: [24, 0],
      scale: [0.985, 1],
      filter: ["blur(7px)", "blur(0px)"],
      duration,
    });

    if (chapter === 3) {
      timeline
        .add(
          {
            targets: element.querySelector(".memories-heading"),
            opacity: [0, 1],
            translateY: [22, 0],
            duration: reducedMotion ? 0 : 720,
          },
          "-=610",
        )
        .add(
          {
            targets: element.querySelector(".featured-photo-frame"),
            opacity: [0, 1],
            translateY: [28, 0],
            scale: [0.97, 1],
            duration: reducedMotion ? 0 : 820,
          },
          "-=500",
        );
    } else {
      const portrait = element.querySelector(".story-portrait");
      const card = element.querySelector(".story-card");

      timeline
        .add(
          {
            targets: portrait,
            opacity: [0, 1],
            translateX: [-direction * 44, 0],
            rotateY: [-direction * 5, 0],
            scale: [0.965, 1],
            duration: reducedMotion ? 0 : 860,
          },
          "-=600",
        )
        .add(
          {
            targets: card.querySelector("h1"),
            opacity: [0, 1],
            translateY: [20, 0],
            duration: reducedMotion ? 0 : 680,
          },
          "-=620",
        )
        .add(
          {
            targets: card.querySelectorAll(
              ".story-description, .letter-scroll, .story-action",
            ),
            opacity: [0, 1],
            translateY: [16, 0],
            delay: anime.stagger(90),
            duration: reducedMotion ? 0 : 620,
          },
          "-=450",
        );
    }

    return () => timeline.pause();
  }, [chapter, onTransitionComplete]);

  if (chapter === 3) {
    return (
      <div className="story-page memories-story" ref={contentRef}>
        <MemoryGallery
          memories={birthdayContent.memories}
          closingWish={birthdayContent.closingWish}
          galleryCopy={birthdayContent.galleryCopy}
          onRestart={onRestart}
        />
      </div>
    );
  }

  const copy = birthdayContent.birthdayChapters[chapter];
  const featuredMemories = birthdayContent.memories.filter(
    (memory) => memory.featured,
  );
  const portrait = featuredMemories[[1, 0, 4][chapter]];
  return (
    <div className={`story-page story-page--${chapter + 1}`} ref={contentRef}>
      <figure
        className={`story-portrait story-portrait--${chapter + 1}`}
        style={{ aspectRatio: `${portrait.width} / ${portrait.height}` }}
      >
        <img
          src={portrait.src}
          alt={portrait.alt}
          width={portrait.width}
          height={portrait.height}
          fetchPriority="high"
        />
      </figure>
      <article className={`story-card story-card--${chapter + 1}`} aria-labelledby={`chapter-title-${chapter + 1}`}>
        <h1 id={`chapter-title-${chapter + 1}`}>{copy.title}</h1>

        {chapter === 0 && (
          <p className="story-description">{copy.description}</p>
        )}

        {chapter === 2 && (
          <article className="letter-scroll" tabIndex="0" aria-label="Scrollable birthday letter">
            <p>{birthdayContent.birthdayLetter}</p>
          </article>
        )}

        <button
          className="primary-button story-action"
          type="button"
          onClick={onNext}
          disabled={isTransitioning}
        >
          {copy.action}
        </button>
      </article>
    </div>
  );
}
