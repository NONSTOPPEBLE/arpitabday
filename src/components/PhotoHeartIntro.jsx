import { useEffect, useRef, useState } from "react";
import anime from "animejs";

export default function PhotoHeartIntro({
  memories = [],
  phrase,
  onComplete,
  mode = "intro",
}) {
  const headlineRef = useRef(null);
  const heartRef = useRef(null);
  const pathRef = useRef(null);
  const finishedRef = useRef(false);
  const [canContinue, setCanContinue] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [failedPhotos, setFailedPhotos] = useState(() => new Set());
  const [selectedPhotoIndex, setSelectedPhotoIndex] = useState(null);
  const photoDialogRef = useRef(null);
  const zoomedPhotoRef = useRef(null);
  const introPhotos = memories.filter((memory) => memory?.src).slice(0, 15);
  const headline = phrase?.trim() || "HAPPY BIRTHDAY";
  const isFinale = mode === "finale";
  const selectedPhoto =
    selectedPhotoIndex === null ? null : introPhotos[selectedPhotoIndex];

  function markPhotoFailed(source) {
    setFailedPhotos((current) => {
      if (current.has(source)) return current;
      const next = new Set(current);
      next.add(source);
      return next;
    });
    setErrorMessage("Some photos couldn’t load. You can still continue.");
  }

  useEffect(() => {
    const heart = heartRef.current;
    const path = pathRef.current;
    const tiles = Array.from(heart?.querySelectorAll(".photo-heart-tile") || []);
    if (!heart || !path || !tiles.length) {
      setCanContinue(true);
      setErrorMessage("The photo heart is unavailable. You can still continue.");
      return undefined;
    }

    let animationComplete = false;

    function layoutCards(resetAnimation) {
      const bounds = heart.getBoundingClientRect();
      const pathLength = path.getTotalLength();
      const viewBoxWidth = 300;
      const viewBoxHeight = 280;

      tiles.forEach((tile, index) => {
        const distance = (index / tiles.length) * pathLength;
        const point = path.getPointAtLength(distance);
        const tangentStep = 3;
        const before = path.getPointAtLength(
          (distance - tangentStep + pathLength) % pathLength,
        );
        const after = path.getPointAtLength(
          (distance + tangentStep) % pathLength,
        );
        const tangent =
          (Math.atan2(after.y - before.y, after.x - before.x) * 180) / Math.PI;
        const finalRotation = Math.max(-28, Math.min(28, tangent * 0.28));
        const left = (point.x / viewBoxWidth) * bounds.width;
        const top = (point.y / viewBoxHeight) * bounds.height;

        tile.style.left = `${left - tile.offsetWidth / 2}px`;
        tile.style.top = `${top - tile.offsetHeight / 2}px`;
        tile.dataset.finalRotation = String(finalRotation);

        if (resetAnimation) {
          const angle = (index / tiles.length) * Math.PI * 2;
          const startX = bounds.width / 2 + Math.cos(angle) * bounds.width * 0.12;
          const startY = bounds.height / 2 + Math.sin(angle) * bounds.height * 0.12;
          tile.dataset.originX = String(startX - left);
          tile.dataset.originY = String(startY - top);
          anime.set(tile, {
            opacity: 0,
            translateX: Number(tile.dataset.originX),
            translateY: Number(tile.dataset.originY),
            rotate: finalRotation + (index % 2 === 0 ? -18 : 18),
            scale: 0.72,
            filter: "blur(5px)",
          });
        } else {
          anime.set(tile, {
            opacity: 1,
            translateX: 0,
            translateY: 0,
            rotate: finalRotation,
            scale: 1,
            filter: "blur(0px)",
          });
        }
      });
    }

    layoutCards(true);

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const timeline = anime.timeline({
      easing: "easeOutCubic",
      complete: () => {
        animationComplete = true;
        layoutCards(false);
        setCanContinue(true);
      },
    });
    const handleResize = () => {
      if (animationComplete) layoutCards(false);
    };
    window.addEventListener("resize", handleResize);

    timeline
      .add({
        targets: headlineRef.current,
        opacity: [0, 1],
        translateY: [18, 0],
        duration: reducedMotion ? 0 : 650,
      })
      .add(
        {
          targets: tiles,
          opacity: 1,
          translateX: 0,
          translateY: 0,
          rotate: (tile) => Number(tile.dataset.finalRotation),
          scale: 1,
          filter: "blur(0px)",
          delay: reducedMotion ? 0 : anime.stagger(38, { from: "center" }),
          duration: reducedMotion ? 0 : 760,
        },
        "-=180",
      )
      .add(
        {
          targets: heart.querySelector(".photo-heart-orbit"),
          scale: [1, 1.018, 1],
          duration: reducedMotion ? 0 : 900,
          easing: "easeInOutSine",
        },
        "-=100",
      );

    return () => {
      window.removeEventListener("resize", handleResize);
      timeline.pause();
    };
  }, []);

  useEffect(() => {
    const dialog = photoDialogRef.current;
    if (isFinale || selectedPhotoIndex === null || !dialog || dialog.open) {
      return undefined;
    }

    dialog.showModal();
    return undefined;
  }, [isFinale, selectedPhotoIndex]);

  useEffect(() => {
    const image = zoomedPhotoRef.current;
    if (!image) return undefined;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    anime.remove(image);
    anime({
      targets: image,
      opacity: [0, 1],
      scale: reducedMotion.matches ? [1, 1] : [0.92, 1],
      filter: reducedMotion.matches
        ? ["blur(0px)", "blur(0px)"]
        : ["blur(8px)", "blur(0px)"],
      duration: reducedMotion.matches ? 0 : 520,
      easing: "easeOutCubic",
    });

    return () => anime.remove(image);
  }, [selectedPhotoIndex]);

  function finishIntro() {
    if (finishedRef.current) return;
    finishedRef.current = true;
    onComplete();
  }

  function closePhotoViewer() {
    photoDialogRef.current?.close();
  }

  return (
    <main
      className={`wrapped-intro ${isFinale ? "wrapped-intro--finale" : ""}`}
      aria-label={isFinale ? "Birthday heart finale" : "Birthday story introduction"}
    >
      <div className="wrapped-atmosphere" aria-hidden="true" />
      <div className="wrapped-intro-copy">
        <h1 className="wrapped-intro-heading" ref={headlineRef}>
          {headline}
        </h1>
      </div>
      <div
        className="photo-heart-positioner"
        ref={heartRef}
        aria-hidden={isFinale}
      >
        <svg
          className="photo-heart-path"
          viewBox="0 0 300 280"
          aria-hidden="true"
        >
          <path
            ref={pathRef}
            d="M150 262 C126 240 24 168 12 105 C2 53 38 18 80 18 C113 18 137 39 150 62 C163 39 187 18 220 18 C262 18 298 53 288 105 C276 168 174 240 150 262 Z"
          />
        </svg>
        <div className="photo-heart-orbit">
          {introPhotos.map((photo, index) => {
            const image = !failedPhotos.has(photo.src) && (
              <img
                src={photo.src}
                alt=""
                width={photo.width}
                height={photo.height}
                loading="eager"
                decoding="async"
                onError={() => markPhotoFailed(photo.src)}
              />
            );

            if (isFinale) {
              return (
                <figure className="photo-heart-tile" key={photo.file}>
                  {image}
                </figure>
              );
            }

            return (
              <button
                className="photo-heart-tile"
                key={photo.file}
                type="button"
                disabled={!canContinue || failedPhotos.has(photo.src)}
                aria-label={`Zoom photo ${index + 1}`}
                onClick={() => setSelectedPhotoIndex(index)}
              >
                {image}
              </button>
            );
          })}
        </div>
      </div>
      {!isFinale && selectedPhoto && (
        <dialog
          className="photo-lightbox photo-heart-viewer"
          ref={photoDialogRef}
          aria-label="Heart photo viewer"
          tabIndex={-1}
          onClose={() => setSelectedPhotoIndex(null)}
          onCancel={(event) => {
            event.preventDefault();
            closePhotoViewer();
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault();
              closePhotoViewer();
            }
          }}
          onClick={(event) => {
            if (
              !(event.target instanceof Element) ||
              !event.target.closest(".photo-lightbox-image-frame")
            ) {
              closePhotoViewer();
            }
          }}
        >
          <div className="photo-lightbox-panel">
            <figure
              className="photo-lightbox-image-frame"
              style={{ aspectRatio: `${selectedPhoto.width} / ${selectedPhoto.height}` }}
            >
              <img
                ref={zoomedPhotoRef}
                src={selectedPhoto.src}
                alt={selectedPhoto.alt}
                width={selectedPhoto.width}
                height={selectedPhoto.height}
              />
            </figure>
          </div>
        </dialog>
      )}
      <button className="wrapped-skip" type="button" onClick={finishIntro}>
        {isFinale ? "Close" : "Skip"}
      </button>
      {canContinue && (
        <button
          className="primary-button wrapped-continue"
          type="button"
          onClick={finishIntro}
        >
          {isFinale ? "Back to your story" : "Enter your story"}{" "}
          <span aria-hidden="true">↗</span>
        </button>
      )}
      {errorMessage && (
        <p className="wrapped-error" role="status">
          {errorMessage}
        </p>
      )}
    </main>
  );
}
