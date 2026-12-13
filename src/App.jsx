import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import anime from "animejs";
import Confetti from "./components/Confetti.jsx";
import MatrixRain from "./components/MatrixRain.jsx";
import MusicControl from "./components/MusicControl.jsx";
import PasswordGate from "./components/PasswordGate.jsx";
import PhotoHeartIntro from "./components/PhotoHeartIntro.jsx";
import StoryContent from "./components/StoryContent.jsx";
import YouTubeMusic from "./components/YouTubeMusic.jsx";
import {
  getBirthdaySession,
  usesLocalPreview,
  usesSupabaseAuth,
} from "./auth/authProvider.js";

const LibraryScene = lazy(() => import("./components/LibraryScene.jsx"));
const storyStops = ["Welcome", "For you", "The letter", "Photos"];

export default function App() {
  const [unlocked, setUnlocked] = useState(false);
  const [gateDismissed, setGateDismissed] = useState(false);
  const [introComplete, setIntroComplete] = useState(false);
  const [chapter, setChapter] = useState(0);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [birthdayContent, setBirthdayContent] = useState(null);
  const [isCheckingSession, setIsCheckingSession] = useState(true);
  const [sessionError, setSessionError] = useState("");
  const [showHeartFinale, setShowHeartFinale] = useState(false);
  const gateRef = useRef(null);
  const storyRef = useRef(null);
  const storyScrollRef = useRef(null);
  const transitionLockRef = useRef(false);
  const transitionDirectionRef = useRef(1);
  const touchStartRef = useRef(null);

  useEffect(() => {
    let cancelled = false;

    getBirthdaySession()
      .then((content) => {
        if (cancelled) return;
        if (content) {
          setBirthdayContent(content);
          setUnlocked(true);
        }
      })
      .catch((error) => {
        if (!cancelled) setSessionError(error.message);
      })
      .finally(() => {
        if (!cancelled) setIsCheckingSession(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    document.title =
      unlocked && birthdayContent
        ? birthdayContent.title
        : "Private birthday surprise";
  }, [birthdayContent, unlocked]);

  useEffect(() => {
    const objectUrls =
      birthdayContent?.memories
        ?.map((memory) => memory.src)
        .filter((source) => source?.startsWith("blob:")) || [];

    return () => objectUrls.forEach((source) => URL.revokeObjectURL(source));
  }, [birthdayContent]);

  useEffect(() => {
    if (storyScrollRef.current) storyScrollRef.current.scrollTop = 0;
  }, [chapter]);

  useEffect(() => {
    if (!unlocked || !introComplete) return undefined;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timeline = anime.timeline({ easing: "easeOutQuad" });
    timeline.add({
      targets: storyRef.current,
      opacity: [0, 1],
      translateY: [18, 0],
      duration: reducedMotion ? 0 : 720,
    });

    return () => timeline.pause();
  }, [unlocked, introComplete]);

  useEffect(() => {
    if (!unlocked) return undefined;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timeline = anime({
      targets: gateRef.current,
      opacity: [1, 0],
      translateY: [0, -18],
      scale: [1, 0.985],
      filter: ["blur(0px)", "blur(7px)"],
      duration: reducedMotion ? 0 : 680,
      easing: "easeInOutQuad",
      complete: () => setGateDismissed(true),
    });

    return () => timeline.pause();
  }, [unlocked]);

  const finishStoryTransition = useCallback(() => {
    transitionLockRef.current = false;
    setIsTransitioning(false);
  }, []);

  const navigateToChapter = useCallback(
    (requestedChapter) => {
      const nextChapter = Math.max(0, Math.min(requestedChapter, 3));
      if (nextChapter === chapter || transitionLockRef.current) return;

      const direction = nextChapter > chapter ? 1 : -1;
      transitionDirectionRef.current = direction;
      const page = storyScrollRef.current?.querySelector(".story-page");
      const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      if (!page || reducedMotion) {
        setChapter(nextChapter);
        return;
      }

      transitionLockRef.current = true;
      setIsTransitioning(true);
      anime.remove(page);
      anime({
        targets: page,
        opacity: [1, 0],
        translateX: [0, -direction * 46],
        translateY: [0, -10],
        scale: [1, 0.985],
        filter: ["blur(0px)", "blur(6px)"],
        duration: 390,
        easing: "easeInQuad",
        complete: () => setChapter(nextChapter),
      });
    },
    [chapter],
  );

  const restartStory = useCallback(() => navigateToChapter(0), [navigateToChapter]);

  const enterStory = useCallback(() => {
    transitionLockRef.current = true;
    setIsTransitioning(true);
    setIntroComplete(true);
  }, []);

  const handleStoryWheel = useCallback(
    (event) => {
      if (!unlocked || !introComplete || chapter === 3) return;
      if (Math.abs(event.deltaY) < 14 || transitionLockRef.current) return;

      if (chapter === 2 && event.target instanceof Element) {
        const letter = event.target.closest(".letter-scroll");
        if (letter) {
          const atTop = letter.scrollTop <= 1;
          const atBottom =
            letter.scrollTop + letter.clientHeight >= letter.scrollHeight - 2;
          if ((event.deltaY < 0 && !atTop) || (event.deltaY > 0 && !atBottom)) {
            return;
          }
        }
      }

      if (event.cancelable) event.preventDefault();
      navigateToChapter(chapter + (event.deltaY > 0 ? 1 : -1));
    },
    [chapter, introComplete, navigateToChapter, unlocked],
  );

  function handleStoryTouchStart(event) {
    if (event.touches.length !== 1) {
      touchStartRef.current = null;
      return;
    }

    touchStartRef.current = {
      y: event.touches[0].clientY,
      target: event.target,
    };
  }

  function handleStoryTouchEnd(event) {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start || !unlocked || !introComplete || chapter === 3) return;

    const end = event.changedTouches[0]?.clientY;
    if (typeof end !== "number") return;
    const deltaY = start.y - end;
    if (Math.abs(deltaY) < 58 || transitionLockRef.current) return;

    if (chapter === 2 && start.target instanceof Element) {
      const letter = start.target.closest(".letter-scroll");
      if (letter) {
        const atTop = letter.scrollTop <= 1;
        const atBottom =
          letter.scrollTop + letter.clientHeight >= letter.scrollHeight - 2;
        if ((deltaY < 0 && !atTop) || (deltaY > 0 && !atBottom)) return;
      }
    }

    navigateToChapter(chapter + (deltaY > 0 ? 1 : -1));
  }

  useEffect(() => {
    if (!unlocked || !introComplete) return undefined;

    function onKeyDown(event) {
      if (event.target instanceof HTMLElement && ["INPUT", "TEXTAREA"].includes(event.target.tagName)) {
        return;
      }
      if (transitionLockRef.current) return;
      if (event.key === "ArrowRight" && chapter < 3) {
        navigateToChapter(chapter + 1);
      }
      if (event.key === "ArrowLeft" && chapter > 0) {
        navigateToChapter(chapter - 1);
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [chapter, introComplete, navigateToChapter, unlocked]);

  const matrixIntensity =
    unlocked && !introComplete
      ? 0.16
      : unlocked
        ? isTransitioning
          ? 0.48
          : chapter === 3
            ? 0.1
            : 0.16
        : 0;
  return (
    <div className={`app-shell ${chapter === 3 && unlocked ? "app-shell--memories" : ""}`}>
      <Suspense fallback={<div className="scene-loading" aria-hidden="true" />}>
        <LibraryScene chapter={unlocked ? chapter : 0} />
      </Suspense>
      <div className="scene-shade" aria-hidden="true" />
      <MatrixRain
        intensity={matrixIntensity}
        message={birthdayContent?.matrixPhrase || ""}
      />
      {unlocked && introComplete && <Confetti />}

      {!gateDismissed && (
        <div
          className={`gate-layer ${unlocked ? "gate-layer--leaving" : ""}`}
          ref={gateRef}
          aria-hidden={unlocked}
        >
          <PasswordGate
            initialError={sessionError}
            isCheckingSession={isCheckingSession}
            onUnlock={(content) => {
              setBirthdayContent(content);
              setSessionError("");
              setUnlocked(true);
            }}
          />
        </div>
      )}

      {unlocked && !introComplete && (
        <PhotoHeartIntro
          memories={birthdayContent?.memories || []}
          phrase={birthdayContent?.matrixPhrase}
          onComplete={enterStory}
        />
      )}

      <div
        className={`story-layer ${unlocked && introComplete ? "story-layer--active" : ""} ${isTransitioning ? "story-layer--transitioning" : ""}`}
        ref={storyRef}
        aria-hidden={!unlocked || !introComplete}
      >
        {unlocked && introComplete && (
          <>
            <div
              className="story-scroll"
              id="story"
              ref={storyScrollRef}
              onWheel={handleStoryWheel}
              onTouchStart={handleStoryTouchStart}
              onTouchEnd={handleStoryTouchEnd}
            >
              <StoryContent
                key={chapter}
                chapter={chapter}
                birthdayContent={birthdayContent}
                direction={transitionDirectionRef.current}
                isTransitioning={isTransitioning}
                onTransitionComplete={finishStoryTransition}
                onNext={() => navigateToChapter(chapter + 1)}
                onRestart={restartStory}
              />
            </div>

            <nav className="story-nav" aria-label="Birthday story">
              {storyStops.map((name, index) => (
                <button
                  className={`story-nav-link ${chapter === index ? "story-nav-link--active" : index < chapter ? "story-nav-link--complete" : ""}`}
                  key={name}
                  type="button"
                  onClick={() => navigateToChapter(index)}
                  disabled={isTransitioning}
                  aria-label={`Go to ${name.toLowerCase()}`}
                  aria-current={chapter === index ? "step" : undefined}
                >
                  <span className="sr-only">{name}</span>
                </button>
              ))}
            </nav>
          </>
        )}
      </div>
      {unlocked && usesLocalPreview() && (
        <MusicControl
          autoStart
          introVisible={!introComplete}
          onTrackEnd={() => {
            if (introComplete && chapter === 3) setShowHeartFinale(true);
          }}
        />
      )}
      {unlocked && usesSupabaseAuth() && (
        <YouTubeMusic introVisible={!introComplete} />
      )}
      {showHeartFinale && unlocked && birthdayContent && (
        <PhotoHeartIntro
          memories={birthdayContent.memories}
          phrase={birthdayContent.matrixPhrase}
          mode="finale"
          onComplete={() => setShowHeartFinale(false)}
        />
      )}
    </div>
  );
}
