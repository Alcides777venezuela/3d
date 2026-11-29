import { useCallback, useEffect, useRef, useState } from 'react';

const DAY_PHOTO_SRC =
  'https://res.cloudinary.com/dgupuutfn/image/upload/v1780913983/room2_pihyox.png';
const NIGHT_PHOTO_SRC =
  'https://res.cloudinary.com/dgupuutfn/image/upload/v1780913982/room2_night_qc4qeq.png';
const NIGHT_VIDEO_SRC =
  'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260609_072414_1e4448ec-537f-4f94-b56b-19e00c1550e8.mp4';

export function InteractiveRoomCardSection() {
  const [isNight, setIsNight] = useState(false);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const artboardRef = useRef<HTMLDivElement | null>(null);
  const photoRef = useRef<HTMLImageElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hasMountedRef = useRef(false);
  const swapTokenRef = useRef(0);

  const updateScale = useCallback(() => {
    const card = cardRef.current;
    const artboard = artboardRef.current;
    if (!card || !artboard) return;

    const scale = Math.min(card.clientWidth / 660, card.clientHeight / 836);
    if (Number.isFinite(scale) && scale > 0) {
      artboard.style.setProperty('--direct-scale', String(scale));
    }
  }, []);

  useEffect(() => {
    updateScale();
    window.addEventListener('load', updateScale);
    window.addEventListener('resize', updateScale);

    const card = cardRef.current;
    let observer: ResizeObserver | null = null;
    if (card && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(updateScale);
      observer.observe(card);
    }

    return () => {
      window.removeEventListener('load', updateScale);
      window.removeEventListener('resize', updateScale);
      observer?.disconnect();
    };
  }, [updateScale]);

  useEffect(() => {
    document.body.classList.toggle('is-night', isNight);

    const photo = photoRef.current;
    const video = videoRef.current;

    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }

    if (video) {
      if (isNight) {
        video.play().catch(() => {});
      } else {
        video.pause();
      }
    }

    if (!photo) return;

    const token = ++swapTokenRef.current;
    const nextSrc = isNight
      ? photo.dataset.nightSrc || NIGHT_PHOTO_SRC
      : DAY_PHOTO_SRC;

    photo.style.opacity = '0';

    const revealIfCurrent = () => {
      if (swapTokenRef.current !== token) return;
      requestAnimationFrame(() => {
        if (swapTokenRef.current === token && photoRef.current) {
          photoRef.current.style.opacity = '1';
        }
      });
    };

    const handleLoad = () => {
      photo.removeEventListener('load', handleLoad);
      revealIfCurrent();
    };

    if (photo.getAttribute('src') === nextSrc && photo.complete && photo.naturalWidth > 0) {
      revealIfCurrent();
      return;
    }

    photo.addEventListener('load', handleLoad);
    photo.src = nextSrc;

    if (photo.complete && photo.naturalWidth > 0) {
      photo.removeEventListener('load', handleLoad);
      revealIfCurrent();
    }

    return () => {
      photo.removeEventListener('load', handleLoad);
    };
  }, [isNight]);

  useEffect(() => {
    return () => {
      document.body.classList.remove('is-night');
    };
  }, []);

  const toggleMode = () => setIsNight((prev) => !prev);

  return (
    <section
      className="room-showcase"
      aria-label="Interactive architectural studio card"
    >
      <div className="room-showcase__inner">
        <div className="room-showcase__header">
          <div>
            <p className="room-showcase__eyebrow">Spatial Studio Canvas</p>
            <h2 className="room-showcase__title">
              Daylight still to evening motion
            </h2>
          </div>

          <button
            type="button"
            className="room-showcase__toggle"
            onClick={toggleMode}
            aria-pressed={isNight}
          >
            <span className="material-icons" aria-hidden="true">
              {isNight ? 'dark_mode' : 'light_mode'}
            </span>
            <span>{isNight ? 'Dark mode · Video' : 'Light mode · Still'}</span>
          </button>
        </div>

        <div className="cards">
          <div className="card-frame">
            <div
              ref={cardRef}
              className="direct-card"
              role="button"
              tabIndex={0}
              aria-pressed={isNight}
              aria-label={
                isNight
                  ? 'Switch room preview to light mode still photo'
                  : 'Switch room preview to dark mode looping video'
              }
              onClick={toggleMode}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  toggleMode();
                }
              }}
            >
              <div
                ref={artboardRef}
                id="directCardTwoArtboard"
                className="direct-card__artboard"
              >
                <img
                  ref={photoRef}
                  className="direct-card__photo"
                  src={DAY_PHOTO_SRC}
                  data-night-src={NIGHT_PHOTO_SRC}
                  alt="Living room interior"
                />
                <video
                  ref={videoRef}
                  className="direct2-video"
                  src={NIGHT_VIDEO_SRC}
                  muted
                  loop
                  playsInline
                  preload="auto"
                />
                <div className="direct2-grade" aria-hidden="true" />
                <div className="direct-footer">
                  <div className="direct-footer__head">
                    <div
                      className="direct-footer__icon"
                      style={{
                        background: '#3fae6b',
                        color: '#fff',
                        boxShadow: '0 10px 24px -10px rgba(63,174,107,.6)',
                      }}
                    >
                      <span className="material-icons" aria-hidden="true">
                        construction
                      </span>
                    </div>
                    <div className="direct-footer__title">
                      Build the room in real time
                    </div>
                  </div>
                  <p className="direct-footer__desc">
                    Move pieces, explore finishes, and align with your studio on
                    one shared canvas.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
