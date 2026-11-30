import { useEffect, useState } from 'react';
import { ArrowUpRight, Menu, X } from 'lucide-react';

const VIDEO_URL =
  'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260710_141802_1d85412a-1df8-4993-8fc4-7400520bb1d1.mp4';

const AVATARS = [
  'https://images.pexels.com/photos/1239291/pexels-photo-1239291.jpeg?auto=compress&cs=tinysrgb&w=200',
  'https://images.pexels.com/photos/774909/pexels-photo-774909.jpeg?auto=compress&cs=tinysrgb&w=200',
];

const PERSON_IMAGE_URL =
  'https://soft-zoom-63098134.figma.site/_assets/v11/ecccf0c10f5c64505f8cb104b04c72aba0b85b0c.png?w=512';

const NAV_ITEMS = ['About', 'Results', 'Pricing', 'Reviews', 'Blog'] as const;

function SmileLabLogo() {
  return (
    <svg
      viewBox="0 0 32 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="w-[28px] h-[32px] md:w-[32px] md:h-[36px] shrink-0"
      aria-hidden="true"
    >
      <path
        d="M16 0C8.4 0 2.5 5.4 2.5 12.6C2.5 16.4 4.1 20.1 6.1 24.1C8.3 28.4 10.6 34.4 12.6 35.6C13.9 36.4 15.1 35.1 15.6 31.6C15.8 30.2 16 29.4 16 29.4C16 29.4 16.2 30.2 16.4 31.6C16.9 35.1 18.1 36.4 19.4 35.6C21.4 34.4 23.7 28.4 25.9 24.1C27.9 20.1 29.5 16.4 29.5 12.6C29.5 5.4 23.6 0 16 0Z"
        fill="#FFFFFF"
      />
      <path
        d="M10.4 11.2C11.9 13.7 13.9 14.9 16 14.9C18.1 14.9 20.1 13.7 21.6 11.2C22 10.5 22.9 10.8 22.6 11.6C21.3 15.2 18.9 17.4 16 17.4C13.1 17.4 10.7 15.2 9.4 11.6C9.1 10.8 10 10.5 10.4 11.2Z"
        fill="#5F9AD1"
      />
      <circle cx="16" cy="8.5" r="2.2" fill="#5F9AD1" />
    </svg>
  );
}

export function HeroSection() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeNav, setActiveNav] = useState<string>('About');

  useEffect(() => {
    if (!menuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  const handleNavClick = (e: React.MouseEvent<HTMLAnchorElement>, label: string) => {
    e.preventDefault();
    setActiveNav(label);
    setMenuOpen(false);
  };

  return (
    <section
      id="smilelab-hero"
      aria-label="SmileLab Dental Clinic"
      className="smilelab-hero relative z-40 h-screen w-full overflow-hidden bg-[#5F9AD1] text-white"
    >
      {/* Background Video */}
      <video
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
        className="pointer-events-none absolute left-0 w-full top-[30%] h-[70%] md:inset-0 md:top-0 md:h-full object-cover object-[80%_center] md:object-center animate-[fadeIn_1.2s_ease-out_0.2s_both]"
      >
        <source src={VIDEO_URL} type="video/mp4" />
      </video>

      {/* Mobile Blue-to-Video Blend Overlay */}
      <div
        aria-hidden="true"
        className="md:hidden pointer-events-none absolute top-[30%] left-0 right-0 h-[128px] z-[1] bg-gradient-to-b from-[#5F9AD1] to-transparent"
      />

      {/* Header Navigation */}
      <header className="relative z-20 flex items-center justify-between px-6 md:px-8 lg:px-16 pt-6 md:pt-8 lg:pt-12 animate-[slideDown_0.7s_ease-out_0.1s_both]">
        {/* Logo (left) */}
        <a
          href="#smilelab-hero"
          onClick={(e) => handleNavClick(e, 'About')}
          className="inline-flex items-center gap-2.5 md:gap-3 shrink-0"
        >
          <SmileLabLogo />
          <span className="text-white text-xl md:text-2xl lg:text-[28px] font-medium tracking-tight whitespace-nowrap">
            SmileLab
          </span>
        </a>

        {/* Desktop Nav Links (center) */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-8 lg:gap-12"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeNav === item;
            return (
              <a
                key={item}
                href={`#smilelab-${item.toLowerCase()}`}
                onClick={(e) => handleNavClick(e, item)}
                className={`text-lg transition-colors whitespace-nowrap shrink-0 ${
                  isActive ? 'text-white font-medium' : 'text-white/60 hover:text-white'
                }`}
              >
                {item}
              </a>
            );
          })}
        </nav>

        {/* Desktop CTA Button (right) */}
        <a
          href="#smilelab-contacts"
          onClick={(e) => handleNavClick(e, 'Contacts')}
          className="group hidden md:inline-flex items-center gap-3 rounded-full bg-white px-5 py-3 transition-colors hover:bg-white/95 whitespace-nowrap shrink-0"
        >
          <span className="text-black text-lg font-medium">Contacts</span>
          <span className="flex items-center justify-center w-7 h-7 rounded-full bg-[#EBFA73] transition-transform duration-300 group-hover:scale-110">
            <ArrowUpRight className="w-4 h-4 text-[#5F9AD1]" strokeWidth={2.25} />
          </span>
        </a>

        {/* Mobile Hamburger */}
        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={menuOpen}
          className="md:hidden relative flex items-center justify-center w-10 h-10 text-white cursor-pointer"
        >
          <Menu
            className={`absolute w-6 h-6 transition-all duration-300 ${
              menuOpen ? 'opacity-0 rotate-90 scale-75' : 'opacity-100 rotate-0 scale-100'
            }`}
          />
          <X
            className={`absolute w-6 h-6 transition-all duration-300 ${
              menuOpen ? 'opacity-100 rotate-0 scale-100' : 'opacity-0 -rotate-90 scale-75'
            }`}
          />
        </button>
      </header>

      {/* Mobile Menu Overlay */}
      <div
        aria-hidden={!menuOpen}
        className={`fixed inset-0 z-50 md:hidden bg-[#5F9AD1]/95 backdrop-blur-md flex flex-col justify-between p-6 transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          menuOpen
            ? 'opacity-100 pointer-events-auto'
            : 'opacity-0 pointer-events-none'
        }`}
      >
        <button
          type="button"
          onClick={() => setMenuOpen(false)}
          aria-label="Close menu"
          className="absolute top-6 right-6 flex items-center justify-center w-10 h-10 text-white cursor-pointer"
        >
          <X className="w-6 h-6" />
        </button>

        <nav className="mt-20 flex flex-col gap-5">
          {NAV_ITEMS.map((item, i) => (
            <a
              key={item}
              href={`#smilelab-${item.toLowerCase()}`}
              onClick={(e) => handleNavClick(e, item)}
              style={{ transitionDelay: menuOpen ? `${100 + i * 60}ms` : '0ms' }}
              className={`text-3xl font-light text-white transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                menuOpen ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
              }`}
            >
              {item}
            </a>
          ))}
        </nav>

        <div className="pb-6">
          <a
            href="#smilelab-contacts"
            onClick={(e) => handleNavClick(e, 'Contacts')}
            style={{ transitionDelay: menuOpen ? '400ms' : '0ms' }}
            className={`group inline-flex items-center gap-3 rounded-full bg-white px-5 py-3 transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
              menuOpen ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
            }`}
          >
            <span className="text-black text-lg font-medium">Contacts</span>
            <span className="flex items-center justify-center w-7 h-7 rounded-full bg-[#EBFA73] transition-transform duration-300 group-hover:scale-110">
              <ArrowUpRight className="w-4 h-4 text-[#5F9AD1]" strokeWidth={2.25} />
            </span>
          </a>
        </div>
      </div>

      {/* Main Heading & Subtext */}
      <div className="relative z-10 px-6 md:px-8 lg:px-16 max-w-3xl mt-8 md:mt-6 lg:mt-10 text-center md:text-left mx-auto md:mx-0 animate-[blurIn_0.9s_ease-out_0.3s_both]">
        <h1 className="text-white text-[72px] sm:text-6xl lg:text-[90px] xl:text-[100px] font-normal leading-[0.9] md:leading-[0.85] tracking-tight">
          Restore
          <br />
          Your True
          <br />
          <span className="inline-flex items-end gap-4 lg:gap-6">
            <span>Smile</span>
            <span className="hidden md:inline-flex items-center -space-x-2 mb-[0.1em]">
              {AVATARS.map((avatarUrl, idx) => (
                <img
                  key={avatarUrl}
                  src={avatarUrl}
                  alt={`Smiling dental patient ${idx + 1}`}
                  referrerPolicy="no-referrer"
                  className="w-10 h-10 lg:w-14 lg:h-14 rounded-full border-2 border-[#5F9AD1] object-cover bg-[#5F9AD1]"
                />
              ))}
              <span className="flex items-center justify-center w-10 h-10 lg:w-14 lg:h-14 rounded-full bg-white border-2 border-[#5F9AD1] text-[#3D8CD5] text-xs lg:text-base font-medium">
                +2k
              </span>
            </span>
          </span>
        </h1>

        <p className="hidden md:block mt-5 lg:mt-6 max-w-md text-lg leading-tight">
          <span className="text-white/60">Using </span>
          <span className="text-white">advanced technology</span>
          <span className="text-white/60">
            , we deliver comprehensive treatments for a healthy,{' '}
          </span>
          <span className="text-white">confident smile.</span>
        </p>
      </div>

      {/* Bottom-Left Stat + Figure */}
      <div className="hidden md:block absolute bottom-0 left-4 lg:left-12 z-10 animate-[slideUp_0.9s_ease-out_0.8s_both]">
        <div className="relative">
          <div className="absolute top-8 lg:top-12 left-3 lg:left-4 z-20 flex flex-col items-center animate-[float_4s_ease-in-out_infinite]">
            <span className="text-[#3D8CD5] text-2xl lg:text-4xl font-bold leading-none tabular-nums">
              98%
            </span>
            <span className="text-[#3D8CD5] text-xs lg:text-sm font-medium text-center leading-tight max-w-[96px] mt-0.5">
              loyal dental patients
            </span>
          </div>
          <img
            src={PERSON_IMAGE_URL}
            alt="Smiling SmileLab patient"
            referrerPolicy="no-referrer"
            className="w-52 sm:w-64 lg:w-80 object-contain relative z-10 block select-none pointer-events-none"
          />
        </div>
      </div>
    </section>
  );
}
