import { useEffect, useRef, useState } from 'react';

interface MarqueeImage {
  src: string;
  fallbackSrc: string;
}

const MARQUEE_IMAGES: MarqueeImage[] = [
  {
    src: 'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20260725_120544_94be5de4-0f4f-494c-bb78-c532290040a6.png&w=1920&q=85',
    fallbackSrc:
      'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260725_120544_94be5de4-0f4f-494c-bb78-c532290040a6.png',
  },
  {
    src: 'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20260725_120601_5c6e4705-b992-4227-9dff-9b000351c283.png&w=1920&q=85',
    fallbackSrc:
      'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260725_120601_5c6e4705-b992-4227-9dff-9b000351c283.png',
  },
  {
    src: 'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20260725_120619_7bc65416-a3d7-4e8c-9929-743f233378fe.png&w=1920&q=85',
    fallbackSrc:
      'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260725_120619_7bc65416-a3d7-4e8c-9929-743f233378fe.png',
  },
  {
    src: 'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20260725_120627_b40a97b0-c5fa-408c-a77e-dc8fa44f8584.png&w=1920&q=85',
    fallbackSrc:
      'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260725_120627_b40a97b0-c5fa-408c-a77e-dc8fa44f8584.png',
  },
  {
    src: 'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20260725_120635_515cde41-2dc6-48ce-a236-088a5bc74ca8.png&w=1920&q=85',
    fallbackSrc:
      'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260725_120635_515cde41-2dc6-48ce-a236-088a5bc74ca8.png',
  },
  {
    src: 'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20260725_120645_5a1170c6-145b-477b-abd2-f8620acccd8d.png&w=1920&q=85',
    fallbackSrc:
      'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260725_120645_5a1170c6-145b-477b-abd2-f8620acccd8d.png',
  },
];

const LOGO_PATH =
  'M 144 256 L 27.598 256 L 144 139.598 Z M 256 207.5 L 200 256 L 200 56 L 0 56 L 48 0 L 256 0 Z M 0 204.402 L 0 112 L 92.402 112 Z';

const MENU_LINKS = [
  { label: 'Work', targetId: 'bespoke-marquee' },
  { label: 'Index', targetId: 'bespoke-architecture' },
  { label: 'Events', targetId: 'bespoke-bottom' },
  { label: 'Projects', targetId: 'bespoke-marquee' },
];

function StudioLogoMark() {
  return (
    <svg
      width={28}
      height={28}
      viewBox="0 0 256 256"
      fill="#1a1a1a"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path d={LOGO_PATH} />
    </svg>
  );
}

export function BespokeArchitectureSection() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const trackRef = useRef<HTMLDivElement | null>(null);
  const offsetRef = useRef(0);
  const velocityRef = useRef(0);
  const isDraggingRef = useRef(false);
  const dragStartXRef = useRef(0);
  const dragStartOffsetRef = useRef(0);
  const lastPointerXRef = useRef(0);
  const lastPointerTimeRef = useRef(0);

  // Body scroll lock while drawer menu is open
  useEffect(() => {
    if (!menuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  // Continuous rAF marquee with inertial velocity decay
  useEffect(() => {
    const SPEED = 0.8;
    let rafId = 0;

    const wrapOffset = (halfWidth: number) => {
      if (halfWidth <= 0) return;
      while (offsetRef.current <= -halfWidth) {
        offsetRef.current += halfWidth;
        dragStartOffsetRef.current += halfWidth;
      }
      while (offsetRef.current > 0) {
        offsetRef.current -= halfWidth;
        dragStartOffsetRef.current -= halfWidth;
      }
    };

    const tick = () => {
      const track = trackRef.current;
      if (track) {
        const halfWidth = track.scrollWidth / 2;
        if (!isDraggingRef.current) {
          if (Math.abs(velocityRef.current) > 0.1) {
            offsetRef.current += velocityRef.current;
            velocityRef.current *= 0.95;
          } else {
            velocityRef.current = 0;
            offsetRef.current -= SPEED;
          }
        }
        wrapOffset(halfWidth);
        track.style.transform = `translate3d(${offsetRef.current}px, 0, 0)`;
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    isDraggingRef.current = true;
    setIsDragging(true);
    velocityRef.current = 0;
    dragStartXRef.current = e.clientX;
    dragStartOffsetRef.current = offsetRef.current;
    lastPointerXRef.current = e.clientX;
    lastPointerTimeRef.current = performance.now();
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    const now = performance.now();
    const dt = Math.max(now - lastPointerTimeRef.current, 1);
    const dx = e.clientX - lastPointerXRef.current;
    velocityRef.current = (dx / dt) * 16;
    lastPointerXRef.current = e.clientX;
    lastPointerTimeRef.current = now;
    offsetRef.current = dragStartOffsetRef.current + (e.clientX - dragStartXRef.current);

    const track = trackRef.current;
    if (track) {
      const halfWidth = track.scrollWidth / 2;
      if (halfWidth > 0) {
        while (offsetRef.current <= -halfWidth) {
          offsetRef.current += halfWidth;
          dragStartOffsetRef.current += halfWidth;
        }
        while (offsetRef.current > 0) {
          offsetRef.current -= halfWidth;
          dragStartOffsetRef.current -= halfWidth;
        }
      }
      track.style.transform = `translate3d(${offsetRef.current}px, 0, 0)`;
    }
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    setIsDragging(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const scrollToTarget = (e: React.MouseEvent<HTMLAnchorElement>, targetId: string) => {
    e.preventDefault();
    setMenuOpen(false);
    document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const duplicatedImages = [...MARQUEE_IMAGES, ...MARQUEE_IMAGES];

  return (
    <section
      id="bespoke-architecture"
      aria-label="Bespoke Architecture Studio"
      className="bespoke-arch-section relative z-40 min-h-screen bg-white text-neutral-900 overflow-x-clip"
    >
      {/* 1) Sticky Top Navbar scoped to this section */}
      <div className="sticky top-0 left-0 right-0 z-50 h-0 overflow-visible">
        <header className="relative flex items-center justify-between px-4 sm:px-6 md:px-10 py-4 sm:py-5">
          <a
            href="#bespoke-architecture"
            onClick={(e) => scrollToTarget(e, 'bespoke-architecture')}
            aria-label="Bespoke Architecture Studio"
            className="inline-flex items-center justify-center shrink-0"
          >
            <StudioLogoMark />
          </a>

          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="Open menu"
            aria-expanded={menuOpen}
            className="group absolute left-1/2 -translate-x-1/2 flex flex-col items-center justify-center gap-[5px] w-10 h-10 cursor-pointer"
          >
            <span className="w-6 h-[1.5px] bg-neutral-900 rounded-full group-hover:w-5 transition-all duration-300" />
            <span className="w-6 h-[1.5px] bg-neutral-900 rounded-full group-hover:w-5 transition-all duration-300" />
          </button>

          <a
            href="#bespoke-bottom"
            onClick={(e) => scrollToTarget(e, 'bespoke-bottom')}
            className="hidden sm:inline-flex items-center justify-center text-sm font-medium text-white bg-neutral-900 rounded-full px-5 py-2.5 hover:bg-neutral-800 transition-colors whitespace-nowrap shrink-0"
          >
            Book a meeting
          </a>

          <div className="w-7 sm:hidden" aria-hidden="true" />
        </header>
      </div>

      {/* Menu Overlay */}
      <div
        onClick={() => setMenuOpen(false)}
        aria-hidden={!menuOpen}
        className={`fixed inset-0 bg-black/50 backdrop-blur-sm z-[60] transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          menuOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      />

      {/* Drawer / Full-screen Menu */}
      <aside
        aria-label="Studio navigation"
        aria-hidden={!menuOpen}
        className={`fixed inset-0 sm:inset-auto sm:top-0 sm:right-0 sm:h-full sm:w-full sm:max-w-sm bg-white z-[70] flex flex-col justify-between p-6 sm:p-10 transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          menuOpen
            ? 'opacity-100 translate-y-0 sm:translate-x-0 pointer-events-auto'
            : 'opacity-0 translate-y-full sm:translate-y-0 sm:translate-x-full pointer-events-none'
        }`}
      >
        <div>
          <div className="flex items-center justify-between">
            <a
              href="#bespoke-architecture"
              onClick={(e) => scrollToTarget(e, 'bespoke-architecture')}
              aria-label="Bespoke Architecture Studio"
              className="inline-flex items-center justify-center"
            >
              <StudioLogoMark />
            </a>

            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              aria-label="Close menu"
              className="relative flex items-center justify-center w-10 h-10 rounded-full hover:bg-neutral-100 transition-colors cursor-pointer"
            >
              <span
                className={`absolute w-5 h-[1.5px] bg-neutral-900 rounded-full transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                  menuOpen ? 'rotate-45 translate-y-0' : 'rotate-0 -translate-y-[3px]'
                }`}
              />
              <span
                className={`absolute w-5 h-[1.5px] bg-neutral-900 rounded-full transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                  menuOpen ? '-rotate-45 translate-y-0' : 'rotate-0 translate-y-[3px]'
                }`}
              />
            </button>
          </div>

          <nav className="mt-12 flex flex-col">
            {MENU_LINKS.map((item, i) => (
              <a
                key={item.label}
                href={`#${item.targetId}`}
                onClick={(e) => scrollToTarget(e, item.targetId)}
                style={{ transitionDelay: menuOpen ? `${150 + i * 60}ms` : '0ms' }}
                className={`text-3xl font-medium text-neutral-900 py-3 hover:text-neutral-500 transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                  menuOpen ? 'opacity-100 translate-x-0' : 'opacity-0 translate-x-8'
                }`}
              >
                {item.label}
              </a>
            ))}
          </nav>
        </div>

        <div className="pt-12">
          <a
            href="#bespoke-bottom"
            onClick={(e) => scrollToTarget(e, 'bespoke-bottom')}
            style={{ transitionDelay: menuOpen ? '400ms' : '0ms' }}
            className={`inline-flex items-center justify-center text-sm font-medium text-white bg-neutral-900 rounded-full px-6 py-3 hover:bg-neutral-800 transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
              menuOpen ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
            }`}
          >
            Book a meeting
          </a>
        </div>
      </aside>

      {/* 2) Hero Content */}
      <div className="pt-24 sm:pt-28 pb-1 text-center px-4 sm:px-6">
        <h1 className="text-4xl sm:text-5xl md:text-7xl lg:text-[5.5rem] font-semibold tracking-tight text-neutral-900 leading-[1.05] max-w-3xl mx-auto">
          Bespoke Architecture
          <br />
          Studio
        </h1>
        <p className="mt-4 sm:mt-6 text-base sm:text-lg md:text-xl text-neutral-900 max-w-xl mx-auto leading-relaxed">
          The building you deserve has never been built before.
        </p>
      </div>

      {/* 3) Image Marquee */}
      <div id="bespoke-marquee" className="relative py-4 overflow-hidden">
        {/* Top Curved White Mask */}
        <div className="pointer-events-none z-10 absolute top-0 left-0 right-0 h-[80px] sm:h-[100px]">
          <svg
            viewBox="0 0 1440 100"
            preserveAspectRatio="none"
            className="w-full h-full"
            aria-hidden="true"
          >
            <path
              d="M0 0H1440V50C1440 50 1200 100 720 100C240 100 0 50 0 50V0Z"
              fill="#ffffff"
            />
          </svg>
        </div>

        {/* Marquee Track */}
        <div
          ref={trackRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
          style={{ willChange: 'transform', touchAction: 'pan-y' }}
          className={`flex w-max gap-3 sm:gap-4 py-4 select-none ${
            isDragging ? 'cursor-grabbing' : 'cursor-grab'
          }`}
        >
          {duplicatedImages.map((img, index) => (
            <div
              key={`${index}-${img.src}`}
              className="w-60 h-80 sm:w-80 sm:h-[32rem] flex-shrink-0 rounded-2xl overflow-hidden bg-neutral-100"
            >
              <img
                src={img.src}
                alt=""
                loading="lazy"
                draggable={false}
                referrerPolicy="no-referrer"
                onError={(e) => {
                  const target = e.currentTarget;
                  if (target.dataset.fallbackApplied) return;
                  target.dataset.fallbackApplied = 'true';
                  target.src = img.fallbackSrc;
                }}
                className="w-full h-full object-cover pointer-events-none"
              />
            </div>
          ))}
        </div>

        {/* Bottom Curved White Mask */}
        <div className="pointer-events-none z-10 absolute bottom-0 left-0 right-0 h-[80px] sm:h-[100px]">
          <svg
            viewBox="0 0 1440 100"
            preserveAspectRatio="none"
            className="w-full h-full"
            aria-hidden="true"
          >
            <path
              d="M0 100H1440V50C1440 50 1200 0 720 0C240 0 0 50 0 50V100Z"
              fill="#ffffff"
            />
          </svg>
        </div>
      </div>

      {/* 4) Bottom Section */}
      <div
        id="bespoke-bottom"
        className="text-center px-4 sm:px-6 pt-2 pb-12 sm:pb-16 max-w-2xl mx-auto"
      >
        <p className="text-base sm:text-lg md:text-xl text-neutral-900 leading-relaxed">
          We design private residences and commercial spaces from a blank page. No templates, no
          repeated floorplans, no shortcuts.
        </p>
        <div className="mt-6 sm:mt-8 flex flex-col sm:flex-row items-center justify-center gap-4 sm:gap-8">
          <a
            href="#bespoke-bottom"
            onClick={(e) => scrollToTarget(e, 'bespoke-architecture')}
            className="text-neutral-900 font-semibold underline underline-offset-4 decoration-neutral-400 hover:decoration-neutral-900 transition-colors"
          >
            Book a meeting
          </a>
          <a
            href="#bespoke-marquee"
            onClick={(e) => scrollToTarget(e, 'bespoke-marquee')}
            className="text-neutral-900 font-semibold underline underline-offset-4 decoration-neutral-400 hover:decoration-neutral-900 transition-colors"
          >
            See Projects
          </a>
        </div>
      </div>
    </section>
  );
}
