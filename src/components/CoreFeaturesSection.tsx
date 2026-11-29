import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { cn } from '../lib/utils';

export const MIcon = ({
  name,
  size = 16,
  className = '',
}: {
  name: string;
  size?: number;
  className?: string;
}) => (
  <span
    className={cn('material-symbols-rounded select-none leading-none', className)}
    style={{
      fontSize: size,
      fontVariationSettings: `"FILL" 0, "wght" 400, "GRAD" 0, "opsz" ${size}`,
    }}
    aria-hidden="true"
  >
    {name}
  </span>
);

function FadeUp({
  children,
  delay = 0,
  className = '',
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  const prefersReduced = useReducedMotion();

  return (
    <motion.div
      initial={{ opacity: 0, y: prefersReduced ? 0 : 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.3 }}
      transition={{
        duration: 0.6,
        delay,
        ease: [0.22, 1, 0.36, 1],
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

type SpotlightRadius = 'xl' | '2xl' | '3xl' | 'full';

const RADIUS_CLASS: Record<SpotlightRadius, string> = {
  xl: 'rounded-xl',
  '2xl': 'rounded-2xl',
  '3xl': 'rounded-3xl',
  full: 'rounded-full',
};

function SpotlightBorder({
  radius,
  size,
  intensity,
  className = '',
  children,
}: {
  radius: SpotlightRadius;
  size: number;
  intensity: number;
  className?: string;
  children: ReactNode;
}) {
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleMove = (e: MouseEvent) => {
      const el = wrapRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      el.style.setProperty('--spot-x', `${e.clientX - rect.left}px`);
      el.style.setProperty('--spot-y', `${e.clientY - rect.top}px`);
    };

    window.addEventListener('mousemove', handleMove, { passive: true });
    return () => {
      window.removeEventListener('mousemove', handleMove);
    };
  }, []);

  const radiusClass = RADIUS_CLASS[radius];

  return (
    <div ref={wrapRef} className={cn('relative', radiusClass, className)}>
      <span
        aria-hidden="true"
        className={cn('pointer-events-none absolute inset-0 z-20', radiusClass)}
        style={{
          background: `radial-gradient(${size}px circle at var(--spot-x,-200px) var(--spot-y,-200px), rgba(255,255,255,${intensity}), rgba(255,255,255,0) 60%)`,
          padding: '1px',
          WebkitMask:
            'linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)',
          WebkitMaskComposite: 'xor',
          maskComposite: 'exclude',
        }}
      />
      {children}
    </div>
  );
}

const PLAY_ICON_URL =
  'https://miptxtnhvjrkpmnjgdhk.supabase.co/storage/v1/object/public/training-assets/landing/play_icon.svg';

const MODULE_COVERS = [
  'https://miptxtnhvjrkpmnjgdhk.supabase.co/storage/v1/object/public/training-assets/landing/module-cover-1.png',
  'https://miptxtnhvjrkpmnjgdhk.supabase.co/storage/v1/object/public/training-assets/landing/module-cover-2.png',
  'https://miptxtnhvjrkpmnjgdhk.supabase.co/storage/v1/object/public/training-assets/landing/module-cover-3.png',
  'https://miptxtnhvjrkpmnjgdhk.supabase.co/storage/v1/object/public/training-assets/landing/module-cover-4.png',
  'https://miptxtnhvjrkpmnjgdhk.supabase.co/storage/v1/object/public/training-assets/landing/module-cover-5.png',
  'https://miptxtnhvjrkpmnjgdhk.supabase.co/storage/v1/object/public/training-assets/landing/module-cover-6.png',
];

const tabs = [
  {
    label: 'Exclusive Tutorial',
    image:
      'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20260521_222821_06fd2e74-16a5-4e7f-90ed-14e6760e7edb.png&w=1280&q=85',
    caption: 'Step-by-step guides to master AI design tools.',
  },
  {
    label: 'Courses',
    image:
      'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20260521_222901_b133c5f0-191c-4285-a018-a68fd9c9f5ac.png&w=1280&q=85',
    caption: 'Structured learning paths to level up your skills.',
  },
  {
    label: 'Templates',
    image:
      'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20260521_225713_3226e3ad-3364-42b1-99bd-ed82005c0524.png&w=1280&q=85',
    caption: 'Production-ready designs you can customize instantly.',
  },
  {
    label: 'Animated Backgrounds',
    image:
      'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20260521_222832_223716d0-9b6c-4c48-98a6-a5e3c02e2962.png&w=1280&q=85',
    caption: 'Motion-ready visuals that bring your projects to life.',
  },
];

const NAV_ITEMS = [
  { label: 'Dashboard', icon: 'grid_view' },
  { label: 'Courses', icon: 'school' },
  { label: 'Templates', icon: 'dashboard' },
  { label: 'Tutorials', icon: 'play_circle' },
  { label: 'Backgrounds', icon: 'auto_awesome' },
  { label: 'Pricing', icon: 'sell' },
];

function TabDashboardMock({
  title,
  activeNav,
  children,
}: {
  title: string;
  activeNav: string;
  children: ReactNode;
}) {
  const outerRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const outer = outerRef.current;
    if (!outer) return;

    const update = () => {
      const w = outer.clientWidth;
      const h = outer.clientHeight;
      if (w > 0 && h > 0) {
        setScale(Math.min(w / 900, h / 562));
      }
    };

    update();
    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(update);
      observer.observe(outer);
      return () => observer.disconnect();
    }
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  return (
    <div
      ref={outerRef}
      className="relative h-full w-full overflow-hidden flex items-center justify-center"
    >
      <div
        className="flex overflow-hidden rounded-2xl bg-white/[0.04] backdrop-blur-xl shadow-2xl border border-white/10"
        style={{
          width: 900,
          height: 562,
          flexShrink: 0,
          transform: `scale(${scale})`,
          transformOrigin: 'center center',
        }}
      >
        {/* Sidebar */}
        <aside className="w-[210px] flex flex-col gap-1 p-3 flex-shrink-0">
          <div className="mb-3 flex items-center justify-between px-2 py-2">
            <div className="flex items-center gap-2">
              <div
                className="flex h-6 w-6 items-center justify-center rounded-md"
                style={{
                  background:
                    'linear-gradient(135deg, rgb(158,103,250), rgb(254,106,187) 50%, rgb(255,156,101))',
                }}
              >
                <MIcon name="rocket_launch" size={14} className="text-white" />
              </div>
              <span className="text-[13px] font-semibold text-white">
                UI Rocket
              </span>
            </div>
            <MIcon name="search" size={14} className="text-white/40" />
          </div>

          <nav className="flex flex-col gap-0.5" aria-label={`${title} navigation`}>
            {NAV_ITEMS.map((item) => {
              const isCurrent = item.label === activeNav;
              return (
                <div
                  key={item.label}
                  className={cn(
                    'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[12px] transition-colors',
                    isCurrent
                      ? 'bg-white/[0.08] text-white'
                      : 'text-white/55 hover:text-white/80',
                  )}
                >
                  <MIcon name={item.icon} size={14} />
                  <span>{item.label}</span>
                </div>
              );
            })}
          </nav>
        </aside>

        {/* Main column */}
        <div className="flex min-w-0 flex-1 flex-col p-3">
          <div className="flex h-full w-full flex-col overflow-hidden rounded-2xl bg-black/20">
            <div className="flex items-center justify-between px-4 py-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[rgb(59,130,246)] text-white">
                  <MIcon name="add" size={16} />
                </div>
                <span className="text-base font-semibold text-white">
                  {title}
                </span>
              </div>

              <div className="flex items-center gap-2.5">
                <MIcon
                  name="notifications"
                  size={16}
                  className="text-white/60"
                />
                <span className="rounded-full bg-[rgb(59,130,246)] px-2.5 py-1 text-[11px] font-medium text-white">
                  Invite
                </span>
                <div
                  className="h-7 w-7 rounded-full bg-cover bg-center ring-1 ring-white/10"
                  style={{
                    backgroundImage: 'url("https://i.pravatar.cc/64?img=12")',
                  }}
                />
              </div>
            </div>

            <div className="flex-1 overflow-hidden px-4 pb-4">{children}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

const COURSE_ITEMS = [
  { title: 'AI Interface Systems', lessons: '14 lessons · 48 min', cover: MODULE_COVERS[0] },
  { title: 'Prompt-to-UI Workflows', lessons: '11 lessons · 36 min', cover: MODULE_COVERS[1] },
  { title: 'Spatial Design Tokens', lessons: '9 lessons · 29 min', cover: MODULE_COVERS[2] },
  { title: 'Interactive Prototyping', lessons: '16 lessons · 54 min', cover: MODULE_COVERS[3] },
  { title: 'Motion Choreography', lessons: '12 lessons · 41 min', cover: MODULE_COVERS[4] },
  { title: 'Production Handoff', lessons: '8 lessons · 24 min', cover: MODULE_COVERS[5] },
];

function CoursesTabContent() {
  return (
    <div className="grid grid-cols-3 grid-rows-2 gap-3 h-full">
      {COURSE_ITEMS.map((course) => (
        <div
          key={course.title}
          className="bg-white/[0.04] border border-white/10 rounded-xl p-2.5 flex flex-col justify-between overflow-hidden"
        >
          <div className="aspect-video w-full overflow-hidden rounded-lg bg-black/40 mb-2">
            <img
              src={course.cover}
              alt={course.title}
              className="w-full h-full object-cover"
            />
          </div>
          <div>
            <h4 className="text-white text-[13px] font-medium truncate">
              {course.title}
            </h4>
            <p className="text-white/50 text-[10px] mt-0.5">{course.lessons}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

const TEMPLATE_ITEMS = [
  { title: 'SaaS Analytics Hub', tag: 'Premium', cover: MODULE_COVERS[0] },
  { title: 'Neural Copilot Canvas', tag: 'Premium', cover: MODULE_COVERS[1] },
  { title: 'Creator Studio Deck', tag: 'Premium', cover: MODULE_COVERS[2] },
  { title: 'Commerce Product Grid', tag: 'Premium', cover: MODULE_COVERS[3] },
  { title: 'Design System Kit', tag: 'Premium', cover: MODULE_COVERS[4] },
  { title: 'Launch Waitlist Page', tag: 'Premium', cover: MODULE_COVERS[5] },
];

function TemplatesTabContent() {
  return (
    <div className="grid grid-cols-3 grid-rows-2 gap-3 h-full">
      {TEMPLATE_ITEMS.map((tpl) => (
        <div
          key={tpl.title}
          className="bg-white/[0.04] border border-white/10 rounded-xl p-2.5 flex flex-col justify-between overflow-hidden"
        >
          <div className="rounded-lg overflow-hidden border border-white/10 bg-black/40 mb-2">
            <div className="flex items-center gap-1 px-2 py-1 border-b border-white/10 bg-white/[0.03]">
              <span className="h-1.5 w-1.5 rounded-full bg-white/30" />
              <span className="h-1.5 w-1.5 rounded-full bg-white/20" />
              <span className="h-1.5 w-1.5 rounded-full bg-white/15" />
            </div>
            <div className="aspect-video w-full overflow-hidden">
              <img
                src={tpl.cover}
                alt={tpl.title}
                className="w-full h-full object-cover"
              />
            </div>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-white text-[13px] font-medium truncate">
              {tpl.title}
            </span>
            <span className="bg-white/10 text-white/80 text-[10px] rounded-full px-2 py-0.5 flex-shrink-0">
              {tpl.tag}
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}

const BG_VIDEOS = [
  {
    src: 'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260521_014404_bg1.mp4',
    poster: tabs[0].image,
    label: 'Aurora Mesh 01',
  },
  {
    src: 'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260521_014404_bg2.mp4',
    poster: tabs[1].image,
    label: 'Prism Silk 02',
  },
  {
    src: 'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260521_014404_bg3.mp4',
    poster: tabs[2].image,
    label: 'Obsidian Wave 03',
  },
  {
    src: 'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260521_014404_bg4.mp4',
    poster: tabs[3].image,
    label: 'Violet Mist 04',
  },
  {
    src: 'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260521_014404_bg5.mp4',
    poster: tabs[0].image,
    label: 'Cobalt Pulse 05',
  },
  {
    src: 'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260521_014404_bg6.mp4',
    poster: tabs[3].image,
    label: 'Nebula Grain 06',
  },
];

function BackgroundVideoTile({
  src,
  poster,
  label,
}: {
  src: string;
  poster: string;
  label: string;
}) {
  const [failed, setFailed] = useState(false);

  return (
    <div className="relative bg-white/[0.04] border border-white/10 rounded-xl overflow-hidden">
      {failed ? (
        <img
          src={poster}
          alt={label}
          className="w-full h-full object-cover"
        />
      ) : (
        <video
          src={src}
          poster={poster}
          autoPlay
          muted
          loop
          playsInline
          onError={() => setFailed(true)}
          className="w-full h-full object-cover"
        />
      )}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-black/70 to-transparent" />
      <span className="pointer-events-none absolute left-2.5 bottom-2 text-[11px] font-medium text-white/90">
        {label}
      </span>
      <img
        src={PLAY_ICON_URL}
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute right-2.5 bottom-2 h-6 w-6"
      />
    </div>
  );
}

function BackgroundsTabContent() {
  return (
    <div className="grid grid-cols-3 grid-rows-2 gap-3 h-full">
      {BG_VIDEOS.map((item) => (
        <BackgroundVideoTile
          key={item.label}
          src={item.src}
          poster={item.poster}
          label={item.label}
        />
      ))}
    </div>
  );
}

const TUTORIAL_ROWS = [
  {
    thumb: tabs[1].image,
    title: 'Automating Hero Lighting With Custom Shaders',
    meta: '9 min · Intermediate',
  },
  {
    thumb: tabs[2].image,
    title: 'Building Tokenized Dark UI Component Libraries',
    meta: '15 min · Pro',
  },
  {
    thumb: tabs[3].image,
    title: 'Exporting Seamless 60fps Background Loops',
    meta: '8 min · All Levels',
  },
];

function ExclusiveTutorialTabContent() {
  return (
    <div className="flex gap-3 h-full">
      {/* Left 60% featured */}
      <div className="w-[60%] bg-white/[0.04] border border-white/10 rounded-xl p-3 flex flex-col justify-between">
        <div className="relative flex-1 w-full overflow-hidden rounded-lg bg-black/40 mb-3">
          <img
            src={tabs[0].image}
            alt="Mastering AI Layout Generation"
            className="w-full h-full object-cover"
          />
          <img
            src={PLAY_ICON_URL}
            alt=""
            aria-hidden="true"
            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-11 w-11 drop-shadow-lg"
          />
        </div>
        <div>
          <h4 className="text-white text-[13px] font-medium">
            Mastering AI Layout & Visual Direction
          </h4>
          <p className="text-white/60 text-[11px] mt-1">12 min · Pro</p>
        </div>
      </div>

      {/* Right 40% 3 stacked rows */}
      <div className="w-[40%] flex flex-col gap-3">
        {TUTORIAL_ROWS.map((row) => (
          <div
            key={row.title}
            className="flex-1 bg-white/[0.04] border border-white/10 rounded-xl p-2.5 flex items-center gap-3"
          >
            <div className="relative w-[64px] h-[40px] flex-shrink-0 overflow-hidden rounded-md bg-black/40">
              <img
                src={row.thumb}
                alt={row.title}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="min-w-0">
              <h5 className="text-white text-[13px] font-medium leading-snug line-clamp-2">
                {row.title}
              </h5>
              <p className="text-white/60 text-[11px] mt-0.5">{row.meta}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function CoreFeaturesSection() {
  const [active, setActive] = useState(0);
  const pausedRef = useRef(false);

  useEffect(() => {
    const id = window.setInterval(() => {
      if (!pausedRef.current) {
        setActive((prev) => (prev + 1) % tabs.length);
      }
    }, 5000);
    return () => window.clearInterval(id);
  }, []);

  const select = useCallback((i: number) => {
    pausedRef.current = true;
    setActive(i);
  }, []);

  const go = useCallback((dir: number) => {
    pausedRef.current = true;
    setActive((prev) => (prev + dir + tabs.length) % tabs.length);
  }, []);

  const mockPanels = [
    {
      label: 'Exclusive Tutorial',
      title: 'Exclusive Tutorials',
      activeNav: 'Tutorials',
      content: <ExclusiveTutorialTabContent />,
    },
    {
      label: 'Courses',
      title: 'Courses',
      activeNav: 'Courses',
      content: <CoursesTabContent />,
    },
    {
      label: 'Templates',
      title: 'Templates',
      activeNav: 'Templates',
      content: <TemplatesTabContent />,
    },
    {
      label: 'Animated Backgrounds',
      title: 'Animated Backgrounds',
      activeNav: 'Backgrounds',
      content: <BackgroundsTabContent />,
    },
  ];

  return (
    <section
      aria-label="Core Features"
      className="relative z-10 w-full bg-background text-foreground font-inter antialiased py-12 sm:py-16"
    >
      <div className="mx-auto max-w-[1180px] px-4 sm:px-6">
        {/* Header row */}
        <div className="mb-14 flex flex-col gap-10 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <FadeUp delay={0} className="mb-4">
              <span className="inline-flex items-center gap-2 rounded-full bg-landing-surface border border-white/10 px-3 py-1 text-xs text-foreground/80 backdrop-blur">
                <span className="h-1.5 w-1.5 rounded-full bg-foreground/70" />
                <span>Core Features</span>
              </span>
            </FadeUp>

            <FadeUp delay={0.1}>
              <h2 className="text-3xl sm:text-4xl font-normal tracking-[-0.02em] leading-[1.05] text-foreground">
                One platform to run your
                <br className="hidden sm:block" />
                <span className="text-foreground/55">
                  {' '}
                  entire AI design journey.
                </span>
              </h2>
            </FadeUp>
          </div>

          <FadeUp delay={0.2} className="max-w-sm md:pt-2">
            <p className="text-sm sm:text-base leading-relaxed text-foreground/65">
              UI Rocket brings your lessons, templates, tools, and community into
              one space — so you stop switching between tabs and start shipping
              real AI-powered work.
            </p>
          </FadeUp>
        </div>

        {/* Tab pills (desktop only) */}
        <SpotlightBorder
          radius="full"
          size={360}
          intensity={0.5}
          className="mx-auto mb-6 hidden w-full p-1 sm:block"
        >
          <div className="relative z-10 grid grid-cols-2 sm:grid-cols-4 gap-1 rounded-full p-1">
            {tabs.map((tab, idx) => {
              const isActive = active === idx;
              return (
                <button
                  key={tab.label}
                  type="button"
                  onClick={() => select(idx)}
                  className={cn(
                    'rounded-full px-4 py-2.5 text-sm transition-colors duration-300 cursor-pointer',
                    isActive
                      ? 'bg-white/[0.06] text-foreground border border-white/15'
                      : 'text-foreground/55 hover:text-foreground/80 border border-transparent',
                  )}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </SpotlightBorder>

        {/* Image stage */}
        <SpotlightBorder
          radius="2xl"
          size={600}
          intensity={0.5}
          className="relative mx-auto w-full p-2 sm:p-3"
        >
          <div
            className="relative overflow-hidden rounded-2xl border border-white/10"
            style={{ backgroundColor: '#0e0e0e' }}
          >
            <div className="relative aspect-[16/10] w-full">
              {tabs.map((tab, idx) => (
                <img
                  key={tab.label}
                  src={tab.image}
                  alt={tab.label}
                  loading="eager"
                  decoding="async"
                  className={cn(
                    'absolute inset-0 h-full w-full object-cover transition-opacity duration-400',
                    active === idx ? 'opacity-100' : 'opacity-0',
                  )}
                />
              ))}

              {mockPanels.map((panel, idx) => (
                <div
                  key={panel.label}
                  className={cn(
                    'absolute inset-1 flex items-center justify-center p-[3%] sm:p-[4%] transition-opacity duration-300',
                    active === idx
                      ? 'opacity-100'
                      : 'opacity-0 pointer-events-none',
                  )}
                >
                  <TabDashboardMock
                    title={panel.title}
                    activeNav={panel.activeNav}
                  >
                    {panel.content}
                  </TabDashboardMock>
                </div>
              ))}
            </div>
          </div>
        </SpotlightBorder>

        {/* Arrow / caption bar */}
        <SpotlightBorder
          radius="full"
          size={360}
          intensity={0.5}
          className="mx-auto mt-6 w-full p-1"
        >
          <div className="relative z-10 flex items-center justify-between gap-4 rounded-full px-3 py-2">
            <button
              type="button"
              onClick={() => go(-1)}
              aria-label="Previous feature tab"
              className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-foreground/80 transition-colors hover:bg-white/[0.08] hover:text-foreground cursor-pointer"
            >
              <MIcon name="arrow_back" size={16} />
            </button>

            <div className="min-h-[1.5rem] flex-1 overflow-hidden text-center">
              <AnimatePresence mode="wait">
                <motion.p
                  key={tabs[active].label}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.25 }}
                  className="px-2 text-sm text-foreground/75"
                >
                  <span className="sm:hidden font-medium text-foreground">
                    {tabs[active].label}
                  </span>
                  <span className="hidden sm:inline">
                    {tabs[active].caption}
                  </span>
                </motion.p>
              </AnimatePresence>
            </div>

            <button
              type="button"
              onClick={() => go(1)}
              aria-label="Next feature tab"
              className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-foreground/80 transition-colors hover:bg-white/[0.08] hover:text-foreground cursor-pointer"
            >
              <MIcon name="arrow_forward" size={16} />
            </button>
          </div>
        </SpotlightBorder>
      </div>
    </section>
  );
}
