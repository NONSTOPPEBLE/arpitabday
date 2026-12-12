import { useRef, useState } from "react";

const localTrackPath = "/Dua%20Lipa%20-%20Levitating%20%28Lyrics%29.mp3";

export default function MusicControl({ onTrackEnd }) {
  const audioRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [message, setMessage] = useState("The supplied track is available locally.");
  const [hasError, setHasError] = useState(false);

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
        setMessage("Your local birthday music is playing.");
      } catch (error) {
        setIsPlaying(false);
        setHasError(true);
        if (audio.error?.code === MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED) {
          setMessage("The local MP3 could not be loaded. Check the file in the project folder.");
        } else {
          setMessage(`Audio could not play: ${error.message}`);
        }
      }
      return;
    }

    audio.pause();
    setIsPlaying(false);
    setHasError(false);
    setMessage("Music paused.");
  }

  return (
    <div className="music-control">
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
      <p className={`music-hint ${hasError ? "music-hint--error" : ""}`} role="status">
        {message}
      </p>
    </div>
  );
}
