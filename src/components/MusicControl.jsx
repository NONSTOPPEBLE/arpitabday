import { useEffect, useRef, useState } from "react";

const localTrackPath = "/Dua%20Lipa%20-%20Levitating%20%28Lyrics%29.mp3";

export default function MusicControl({
  onTrackEnd,
  autoStart = false,
  introVisible = false,
}) {
  const audioRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [message, setMessage] = useState("The supplied track is available locally.");
  const [hasError, setHasError] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);

  useEffect(() => {
    if (!autoStart) return undefined;

    const audio = audioRef.current;
    let cancelled = false;

    async function startTrack() {
      if (!audio) return;

      try {
        await audio.play();
        if (cancelled) {
          audio.pause();
          return;
        }

        setIsPlaying(true);
        setHasError(false);
        setAutoplayBlocked(false);
        setMessage("Your local birthday music is playing.");
      } catch (error) {
        if (cancelled) return;

        setIsPlaying(false);
        if (error.name === "NotAllowedError") {
          setAutoplayBlocked(true);
          setMessage("Your browser blocked autoplay. Tap the music button to start it.");
        } else {
          setHasError(true);
          setMessage(
            audio.error?.code === MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED
              ? "The local MP3 could not be loaded. Check the file in the project folder."
              : `Audio could not play: ${error.message}`,
          );
        }
      }
    }

    startTrack();
    return () => {
      cancelled = true;
    };
  }, [autoStart]);

  function handleTrackEnd() {
    setIsPlaying(false);
    setMessage("The birthday track has finished.");
    onTrackEnd?.();
  }

  async function toggleMusic() {
    const audio = audioRef.current;
    if (!audio) return;

    if (audio.paused) {
      try {
        await audio.play();
        setIsPlaying(true);
        setHasError(false);
        setAutoplayBlocked(false);
        setMessage("Your local birthday music is playing.");
      } catch (error) {
        setIsPlaying(false);
        if (error.name === "NotAllowedError") {
          setAutoplayBlocked(true);
          setHasError(false);
          setMessage("Your browser blocked autoplay. Tap the music button to start it.");
        } else if (audio.error?.code === MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED) {
          setAutoplayBlocked(false);
          setHasError(true);
          setMessage("The local MP3 could not be loaded. Check the file in the project folder.");
        } else {
          setAutoplayBlocked(false);
          setHasError(true);
          setMessage(`Audio could not play: ${error.message}`);
        }
      }
      return;
    }

    audio.pause();
    setIsPlaying(false);
    setHasError(false);
    setAutoplayBlocked(false);
    setMessage("Music paused.");
  }

  return (
    <div className={`music-control ${introVisible ? "music-control--intro" : ""}`}>
      <audio
        ref={audioRef}
        src={localTrackPath}
        preload="none"
        onEnded={handleTrackEnd}
      />
      <button
        className="music-button"
        type="button"
        onClick={toggleMusic}
        aria-label={isPlaying ? "Pause background music" : "Play background music"}
        aria-pressed={isPlaying}
      >
        <span className="music-note-icon" aria-hidden="true">
          {isPlaying ? "Ⅱ" : "♫"}
        </span>
        <span>{isPlaying ? "Pause music" : "Play music"}</span>
      </button>
      <p
        className={`music-hint ${hasError ? "music-hint--error" : ""} ${autoplayBlocked ? "music-hint--blocked" : ""}`}
        role="status"
      >
        {message}
      </p>
    </div>
  );
}
