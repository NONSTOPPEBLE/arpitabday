import { useRef, useState } from "react";

const videoId = "TUVcZfQe-Kw";
const videoUrl = `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&controls=1&playsinline=1&rel=0`;

export default function YouTubeMusic({ introVisible = false }) {
  const [isOpen, setIsOpen] = useState(false);
  const dialogRef = useRef(null);

  function openPlayer() {
    dialogRef.current?.showModal();
    setIsOpen(true);
  }

  function closePlayer() {
    dialogRef.current?.close();
  }

  return (
    <div
      className={`music-control ${introVisible ? "music-control--intro" : ""}`}
    >
      <button
        className="music-button"
        type="button"
        onClick={openPlayer}
        aria-label="Open the official YouTube music player"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-controls="music-youtube-dialog"
      >
        <span className="music-note-icon" aria-hidden="true">
          ♫
        </span>
        <span>Play music</span>
      </button>

      <dialog
        className="music-youtube-dialog"
        id="music-youtube-dialog"
        ref={dialogRef}
        aria-labelledby="music-youtube-title"
        onClose={() => setIsOpen(false)}
      >
        <div className="music-youtube-header">
          <h2 id="music-youtube-title">Dua Lipa · Levitating</h2>
          <button
            className="music-youtube-close"
            type="button"
            onClick={closePlayer}
            aria-label="Close music player"
          >
            Close
          </button>
        </div>
        {isOpen && (
          <iframe
            className="music-youtube-frame"
            src={videoUrl}
            title="Dua Lipa - Levitating Featuring DaBaby (Official Music Video)"
            allow="autoplay; encrypted-media; picture-in-picture; web-share"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          />
        )}
        <p className="music-youtube-note">
          Use the YouTube controls to play or pause. Autoplay may be blocked by
          your browser.
        </p>
        <a
          className="music-youtube-link"
          href={`https://www.youtube.com/watch?v=${videoId}`}
          target="_blank"
          rel="noreferrer"
        >
          Open the official video on YouTube ↗
        </a>
      </dialog>
    </div>
  );
}
