import { useEffect, useId, useRef, useState } from 'react';

const NAV_ITEMS = [
  { label: 'Atelier', href: '#atelier' },
  { label: 'Collections', href: '#collections' },
  { label: 'Rituals', href: '#rituals' },
  { label: 'About', href: '#about' },
  { label: 'Contact', href: '#contact' },
];

function BloomMark({
  className,
  clipId,
}: {
  className: string;
  clipId: string;
}) {
  return (
    <svg
      viewBox="0 0 49 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <g clipPath={`url(#${clipId})`}>
        <path
          d="M48.4404 17.6588C47.7017 15.3617 46.2569 13.3584 44.3131 11.9362C42.3693 10.5141 40.0265 9.74617 37.6207 9.74268H37.0462C37.1235 10.2805 37.164 10.8231 37.1676 11.3665C37.1628 14.3622 36.0924 17.2579 34.1489 19.5323C32.2054 21.8066 29.5166 23.3102 26.5664 23.7724C26.6392 24.0729 26.7121 24.3733 26.8092 24.6655C26.9904 25.2224 27.2122 25.7651 27.4728 26.2894L27.4728 26.3543C27.5942 26.5898 27.7236 26.8252 27.8612 27.0526L27.9178 27.15C28.3242 27.8128 28.796 28.433 29.3259 29.0011L29.5687 29.2609L29.9652 29.6263C30.0866 29.74 30.2161 29.8536 30.3537 29.9592L30.7098 30.2515C30.8797 30.3814 31.0577 30.5032 31.2358 30.625L31.5595 30.8523C31.8508 31.0309 32.1502 31.2095 32.4577 31.3638C33.787 32.0468 35.2378 32.4594 36.7266 32.5778C38.2154 32.6963 39.7129 32.5182 41.1329 32.0539C41.4083 31.9667 41.6785 31.8637 41.9421 31.7454C44.6033 30.6611 46.7546 28.6033 47.961 25.9882C49.1674 23.3731 49.3387 20.3958 48.4404 17.6588Z"
          fill="white"
        />
        <path
          d="M41.4966 33.1341C40.2425 33.5456 38.9316 33.7566 37.6122 33.7593C35.2977 33.7531 33.0303 33.1034 31.0617 31.8822C29.0931 30.6611 27.5005 28.9163 26.4607 26.8418C26.1937 27.0042 25.9428 27.1747 25.6515 27.3614C25.1901 27.702 24.7546 28.0765 24.3486 28.4819L24.3 28.5306C24.1058 28.7173 23.9278 28.9122 23.7497 29.1151L23.685 29.1963C23.1783 29.7906 22.7336 30.4354 22.3578 31.1206C22.3012 31.2261 22.2445 31.3235 22.196 31.4291C22.1474 31.5346 22.0341 31.7538 21.9613 31.9162C21.8885 32.0786 21.8237 32.2329 21.7671 32.3952C21.7104 32.5576 21.6538 32.6794 21.6052 32.8256C21.5567 32.9717 21.4677 33.2315 21.411 33.4345C21.3544 33.6375 21.3382 33.6699 21.3139 33.7917C21.2236 34.1255 21.1534 34.4644 21.1035 34.8066C20.8672 36.2866 20.9251 37.7989 21.2737 39.2564C21.6223 40.7139 22.2548 42.0879 23.1347 43.2992C23.2966 43.5184 23.4746 43.7376 23.6526 43.9406C25.3534 46.0837 27.7685 47.5385 30.4534 48.0372C33.1384 48.045 35.9125 48.045 38.2653 46.6547C40.6181 45.2645 42.3913 43.0685 43.2586 40.4708C44.1259 37.8732 44.029 35.0487 42.9856 32.517C42.5042 32.7574 42.0067 32.9636 41.4966 33.1341Z"
          fill="white"
        />
        <path
          d="M20.0045 34.6197C20.4175 31.9862 21.6629 29.5556 23.5571 27.686C23.3224 27.4912 23.0796 27.2882 22.8287 27.1096C21.2988 25.9892 19.5119 25.2743 17.6334 25.0311H17.3987C16.9941 24.9905 16.5894 24.958 16.1686 24.958C14.3714 24.962 12.6002 25.3895 10.9978 26.206C9.39542 27.0226 8.00658 28.2053 6.9432 29.659C6.78135 29.8863 6.63568 30.1217 6.49002 30.3572C5.03583 32.6434 4.4443 35.3759 4.82225 38.0613C5.2002 40.7467 6.52271 43.208 8.55098 45.0008C10.5793 46.7937 13.1796 47.7998 15.8825 47.8376C18.5854 47.8754 21.2127 46.9424 23.29 45.207C22.9121 44.8221 22.5632 44.4096 22.2461 43.9729C21.2738 42.6404 20.575 41.1275 20.1902 39.5219C19.8054 37.9163 19.7423 36.25 20.0045 34.6197Z"
          fill="white"
        />
        <path
          d="M6.01393 28.9525C7.76739 26.527 10.3287 24.8119 13.234 24.1178C16.1392 23.4238 19.1961 23.7967 21.8509 25.169C21.9723 24.8848 22.0856 24.6006 22.1827 24.3002C22.7183 22.6659 22.8815 20.9318 22.6602 19.2258V18.9903C22.6602 18.7955 22.5873 18.6006 22.5469 18.4139C22.5064 18.2271 22.4821 18.1054 22.4417 17.9592C22.4012 17.8131 22.3608 17.6426 22.3122 17.4802C22.2636 17.3178 22.1827 17.0905 22.118 16.8956C22.0532 16.7008 22.029 16.652 21.9804 16.5384C21.8586 16.2165 21.7181 15.902 21.5596 15.5966C20.8885 14.2565 19.9583 13.0639 18.8232 12.0881C17.6881 11.1124 16.3708 10.3731 14.948 9.91321C14.6972 9.83202 14.4544 9.76706 14.2035 9.71023C13.2994 9.47628 12.3696 9.35628 11.4359 9.35299C8.9636 9.30745 6.54433 10.0747 4.54726 11.5375C2.55019 13.0004 1.08498 15.0786 0.375205 17.4551C-0.334567 19.8315 -0.249922 22.3757 0.616224 24.6993C1.48237 27.023 3.08245 28.9986 5.17231 30.3246C5.42183 29.8488 5.70301 29.3904 6.01393 28.9525Z"
          fill="white"
        />
        <path
          d="M22.5278 15.0688C23.735 17.4435 24.1546 20.143 23.7255 22.7738C24.025 22.7738 24.3325 22.8225 24.6481 22.8225C25.2227 22.8148 25.796 22.766 26.3637 22.6764C28.9618 22.273 31.3392 20.9756 33.0885 19.0065L33.2585 18.8198C33.4041 18.6493 33.5417 18.4707 33.6793 18.2839C33.8169 18.0972 33.833 18.0891 33.9059 17.9835C33.9787 17.878 34.1406 17.6425 34.2458 17.472C34.351 17.3015 34.4076 17.2122 34.4804 17.0823C34.5533 16.9524 34.6666 16.7575 34.7475 16.587C34.8284 16.4165 34.9013 16.2785 34.9741 16.1243C35.0469 15.97 35.1117 15.8076 35.1845 15.6452C35.2573 15.4829 35.314 15.2961 35.3706 15.1175C35.4273 14.9389 35.4839 14.8008 35.5325 14.6466C35.581 14.4923 35.6377 14.2488 35.6862 14.0458C35.7348 13.8428 35.7591 13.7535 35.7833 13.6073C35.8076 13.4612 35.8643 13.1364 35.8966 12.8929C35.929 12.6493 35.8966 12.6493 35.9452 12.5194C35.9452 12.154 36.0018 11.7887 36.0018 11.4071V10.5952C35.8453 7.88465 34.727 5.31985 32.8491 3.36487C30.9712 1.40989 28.4579 0.193859 25.7639 -0.0631835C23.0699 -0.320226 20.3731 0.398699 18.1616 1.96351C15.9501 3.52831 14.37 5.83563 13.707 8.46797C14.2332 8.56239 14.7523 8.69259 15.2608 8.85768C16.8205 9.36099 18.2656 10.1689 19.5128 11.2349C20.76 12.3008 21.7847 13.6038 22.5278 15.0688Z"
          fill="white"
        />
      </g>
      <defs>
        <clipPath id={clipId}>
          <rect width="49" height="48" fill="white" />
        </clipPath>
      </defs>
    </svg>
  );
}

type VideoKey = 'v1' | 'v2' | 'v3';

export function BloomSection() {
  const uid = useId().replace(/:/g, '');
  const [menuOpen, setMenuOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const v1Ref = useRef<HTMLVideoElement | null>(null);
  const v2Ref = useRef<HTMLVideoElement | null>(null);
  const v3Ref = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgWrapperRef = useRef<HTMLDivElement | null>(null);
  const brandHeaderRef = useRef<HTMLDivElement | null>(null);
  const navHeaderRef = useRef<HTMLElement | null>(null);
  const botanicalCardRef = useRef<HTMLDivElement | null>(null);
  const featuresContainerRef = useRef<HTMLDivElement | null>(null);
  const fCard1Ref = useRef<HTMLDivElement | null>(null);
  const fCard2Ref = useRef<HTMLDivElement | null>(null);
  const fCard3Ref = useRef<HTMLDivElement | null>(null);
  const missionContainerRef = useRef<HTMLDivElement | null>(null);
  const mPara1Ref = useRef<HTMLDivElement | null>(null);
  const mPara2Ref = useRef<HTMLDivElement | null>(null);
  const mPara3Ref = useRef<HTMLDivElement | null>(null);
  const feedbackContainerRef = useRef<HTMLDivElement | null>(null);
  const feedbackFormRef = useRef<HTMLDivElement | null>(null);
  const loadingScreenRef = useRef<HTMLDivElement | null>(null);
  const errorScreenRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    const bgWrapper = bgWrapperRef.current;
    const brandHeader = brandHeaderRef.current;
    const navHeader = navHeaderRef.current;
    const botanicalCard = botanicalCardRef.current;
    const featuresContainer = featuresContainerRef.current;
    const fCard1 = fCard1Ref.current;
    const fCard2 = fCard2Ref.current;
    const fCard3 = fCard3Ref.current;
    const missionContainer = missionContainerRef.current;
    const mPara1 = mPara1Ref.current;
    const mPara2 = mPara2Ref.current;
    const mPara3 = mPara3Ref.current;
    const feedbackContainer = feedbackContainerRef.current;
    const feedbackForm = feedbackFormRef.current;
    const loadingScreen = loadingScreenRef.current;
    const errorScreen = errorScreenRef.current;

    const videos: Record<VideoKey, HTMLVideoElement | null> = {
      v1: v1Ref.current,
      v2: v2Ref.current,
      v3: v3Ref.current,
    };

    if (!container || !canvas || !videos.v1 || !videos.v2 || !videos.v3) {
      return;
    }

    let targetProgress = 0;
    let currentProgress = 0;
    const durations: Record<VideoKey, number> = { v1: 0, v2: 0, v3: 0 };
    const metaLoaded: Record<VideoKey, boolean> = {
      v1: false,
      v2: false,
      v3: false,
    };
    const seeking: Record<VideoKey, boolean> = {
      v1: false,
      v2: false,
      v3: false,
    };
    const pendingSeek: Record<VideoKey, number> = { v1: -1, v2: -1, v3: -1 };
    const failedVideos: Record<VideoKey, boolean> = {
      v1: false,
      v2: false,
      v3: false,
    };
    let offscreen: HTMLCanvasElement | null = null;
    let rafId = 0;

    function getActiveKey(p: number): VideoKey {
      return p <= 0.333 ? 'v1' : p <= 0.666 ? 'v2' : 'v3';
    }

    function drawFrame() {
      if (!canvas) return;
      const key = getActiveKey(currentProgress);
      const video = videos[key];
      if (!video || video.readyState < 2) return;
      const dpr = window.devicePixelRatio || 1;
      const cW = canvas.width / dpr;
      const cH = canvas.height / dpr;
      if (cW === 0 || cH === 0) return;
      const vW = video.videoWidth || 1920;
      const vH = video.videoHeight || 1080;
      const vA = vW / vH;
      const cA = cW / cH;
      let dW = cW;
      let dH = cH;
      let oX = 0;
      let oY = 0;
      if (vA > cA) {
        dW = cH * vA;
        oX = (cW - dW) / 2;
      } else {
        dH = cW / vA;
        oY = (cH - dH) / 2;
      }
      if (!offscreen) offscreen = document.createElement('canvas');
      if (
        offscreen.width !== canvas.width ||
        offscreen.height !== canvas.height
      ) {
        offscreen.width = canvas.width;
        offscreen.height = canvas.height;
      }
      const oc = offscreen.getContext('2d');
      if (!oc) return;
      try {
        oc.setTransform(dpr, 0, 0, dpr, 0, 0);
        oc.clearRect(0, 0, cW, cH);
        oc.drawImage(video, oX, oY, dW, dH);
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.drawImage(offscreen, 0, 0);
      } catch {
        // Ignore transient decode errors
      }
    }

    function handleResize() {
      if (!canvas) return;
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = window.devicePixelRatio || 1;
      const w = parent.clientWidth;
      const h = parent.clientHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      if (offscreen) {
        offscreen.width = canvas.width;
        offscreen.height = canvas.height;
      }
      drawFrame();
    }

    function safeSeek(key: VideoKey, targetTime: number) {
      const video = videos[key];
      if (!video) return;
      const dur = durations[key] || video.duration || 10;
      const clamped = Math.max(0, Math.min(targetTime, dur - 0.05));
      if (Math.abs(video.currentTime - clamped) < 0.01) return;
      if (seeking[key]) {
        pendingSeek[key] = clamped;
        return;
      }
      seeking[key] = true;
      pendingSeek[key] = -1;
      video.currentTime = clamped;
    }

    const cleanupFns: Array<() => void> = [];

    function checkAllReady() {
      if (metaLoaded.v1 && metaLoaded.v2 && metaLoaded.v3) {
        const timer = window.setTimeout(() => {
          loadingScreen?.classList.add('hidden');
          handleResize();
        }, 100);
        cleanupFns.push(() => window.clearTimeout(timer));
      }
    }

    (['v1', 'v2', 'v3'] as VideoKey[]).forEach((key) => {
      const el = videos[key];
      if (!el) return;

      const onSeeked = () => {
        seeking[key] = false;
        if (key === getActiveKey(currentProgress)) drawFrame();
        if (pendingSeek[key] >= 0) {
          const nextT = pendingSeek[key];
          pendingSeek[key] = -1;
          safeSeek(key, nextT);
        }
      };

      const onMeta = () => {
        const d = el.duration;
        if (d && !Number.isNaN(d) && d > 0 && d !== Infinity) {
          durations[key] = d;
          metaLoaded[key] = true;
          checkAllReady();
        }
      };

      const onCanPlay = () => {
        onMeta();
        if (key === getActiveKey(currentProgress)) drawFrame();
      };

      const onError = () => {
        failedVideos[key] = true;
        if (failedVideos.v1 && failedVideos.v2 && failedVideos.v3) {
          errorScreen?.classList.add('show');
        }
      };

      el.addEventListener('seeked', onSeeked);
      el.addEventListener('loadedmetadata', onMeta);
      el.addEventListener('durationchange', onMeta);
      el.addEventListener('loadeddata', onCanPlay);
      el.addEventListener('canplay', onCanPlay);
      el.addEventListener('error', onError);

      if (el.readyState >= 1) onMeta();

      cleanupFns.push(() => {
        el.removeEventListener('seeked', onSeeked);
        el.removeEventListener('loadedmetadata', onMeta);
        el.removeEventListener('durationchange', onMeta);
        el.removeEventListener('loadeddata', onCanPlay);
        el.removeEventListener('canplay', onCanPlay);
        el.removeEventListener('error', onError);
      });
    });

    const fallbackTimer = window.setTimeout(() => {
      (['v1', 'v2', 'v3'] as VideoKey[]).forEach((key) => {
        if (!metaLoaded[key]) {
          durations[key] = videos[key]?.duration || 10;
          metaLoaded[key] = true;
        }
      });
      checkAllReady();
    }, 5000);

    handleResize();

    const onMouseMove = (e: MouseEvent) => {
      if (!bgWrapper) return;
      const x =
        (e.clientX - window.innerWidth / 2) / (window.innerWidth / 2);
      const y =
        (e.clientY - window.innerHeight / 2) / (window.innerHeight / 2);
      bgWrapper.style.transform = `translate3d(${x * -24}px,${y * -24}px,0)`;
    };

    const updateTargetProgress = () => {
      if (!container) return;
      const rect = container.getBoundingClientRect();
      const maxScroll = container.offsetHeight - window.innerHeight;
      targetProgress =
        maxScroll > 0
          ? Math.max(0, Math.min(1, -rect.top / maxScroll))
          : 0;
    };

    updateTargetProgress();

    window.addEventListener('resize', handleResize);
    window.addEventListener('mousemove', onMouseMove, { passive: true });
    window.addEventListener('scroll', updateTargetProgress, { passive: true });

    function setVisible(el: HTMLElement | null, v: boolean) {
      if (!el) return;
      el.style.visibility = v ? 'visible' : 'hidden';
      el.style.pointerEvents = v ? 'auto' : 'none';
    }

    function applyStyle(
      el: HTMLElement | null,
      op: number,
      tx: number,
      ty: number,
      bl: number,
    ) {
      if (!el) return;
      el.style.opacity = String(op);
      el.style.transform = `translate3d(${tx}px,${ty}px,0)`;
      el.style.filter = `blur(${bl}px)`;
    }

    function animCard(
      el: HTMLElement | null,
      p: number,
      enterStart: number,
      enterDur: number,
      exitStart: number,
      exitDur: number,
      tx: number,
      ty: number,
    ) {
      if (!el) return;
      let op = 0;
      let bl = 16;
      let x = tx;
      let y = ty;
      if (p >= enterStart && p <= 0.333) {
        const r = Math.min(1, Math.max(0, (p - enterStart) / enterDur));
        op = r;
        bl = (1 - r) * 16;
        x = (1 - r) * tx;
        y = (1 - r) * ty;
      } else if (p > 0.333 && p <= exitStart + exitDur) {
        const r = Math.min(1, Math.max(0, (p - exitStart) / exitDur));
        op = 1 - r;
        bl = r * 16;
        x = r * tx;
        y = r * ty;
      }
      applyStyle(el, op, x, y, bl);
    }

    function animPara(
      el: HTMLElement | null,
      p: number,
      inS: number,
      inE: number,
      holdE: number,
      outE: number,
    ) {
      if (!el) return;
      let op = 0;
      let bl = 20;
      let y = 120;
      if (p >= inS && p < inE) {
        const r = (p - inS) / (inE - inS);
        op = r;
        bl = (1 - r) * 20;
        y = (1 - r) * 120;
      } else if (p >= inE && p <= holdE) {
        op = 1;
        bl = 0;
        y = 0;
      } else if (p > holdE && p <= outE) {
        const r = (p - holdE) / (outE - holdE);
        op = 1 - r;
        bl = r * 20;
        y = r * -120;
      } else if (p > outE) {
        op = 0;
        bl = 20;
        y = -120;
      }
      applyStyle(el, op, 0, y, bl);
    }

    function tick() {
      currentProgress += (targetProgress - currentProgress) * 0.08;
      const p = currentProgress;

      const activeKey = getActiveKey(p);
      const pLocal =
        activeKey === 'v1'
          ? Math.max(0, Math.min(1, p * 3))
          : activeKey === 'v2'
            ? Math.max(0, Math.min(1, (p - 0.333) * 3))
            : Math.max(0, Math.min(1, (p - 0.666) * 3));
      safeSeek(activeKey, pLocal * (durations[activeKey] || 10));

      // Botanical Card
      let f = Math.min(1, Math.max(0, p / 0.15));
      applyStyle(botanicalCard, 1 - f, f * -35, f * 35, f * 16);
      if (botanicalCard) {
        botanicalCard.style.pointerEvents = f > 0.95 ? 'none' : 'auto';
      }

      // Nav Header
      f = Math.min(1, Math.max(0, (p - 0.03) / 0.15));
      applyStyle(navHeader, 1 - f, 0, f * -35, f * 14);
      if (navHeader) {
        navHeader.style.pointerEvents = f > 0.95 ? 'none' : 'auto';
      }

      // Brand Header
      f = Math.min(1, Math.max(0, (p - 0.06) / 0.15));
      applyStyle(brandHeader, 1 - f, f * -25, f * -35, f * 12);
      if (brandHeader) {
        brandHeader.style.pointerEvents = f > 0.95 ? 'none' : 'auto';
      }

      // Feature cards
      const show = p > 0.13 && p < 0.55;
      setVisible(featuresContainer, show);
      animCard(fCard1, p, 0.15, 0.15, 0.333, 0.12, -35, 35);
      animCard(fCard2, p, 0.18, 0.13, 0.333, 0.15, 0, 35);
      animCard(fCard3, p, 0.21, 0.11, 0.333, 0.18, 35, 35);

      // Mission paragraphs
      setVisible(missionContainer, p > 0.44);
      animPara(mPara1, p, 0.44, 0.47, 0.59, 0.62);
      animPara(mPara2, p, 0.62, 0.65, 0.77, 0.8);
      animPara(mPara3, p, 0.8, 0.83, 0.95, 0.98);

      // Feedback form
      setVisible(feedbackContainer, p > 0.93);
      if (p > 0.93) {
        let opF = 0;
        let blF = 20;
        let yF = 120;
        if (p >= 0.94 && p < 0.97) {
          const r = (p - 0.94) / 0.03;
          opF = r;
          blF = (1 - r) * 20;
          yF = (1 - r) * 120;
        } else if (p >= 0.97) {
          opF = 1;
          blF = 0;
          yF = 0;
        }
        applyStyle(feedbackForm, opF, 0, yF, blF);
      }

      rafId = window.requestAnimationFrame(tick);
    }

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(fallbackTimer);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('scroll', updateTargetProgress);
      cleanupFns.forEach((fn) => fn());
    };
  }, []);

  const handleCtaClick = () => {
    const container = containerRef.current;
    if (!container) return;
    const containerTop =
      container.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({
      top: containerTop + window.innerHeight * 0.9,
      behavior: 'smooth',
    });
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (email.trim()) {
      setSubmitted(true);
    }
  };

  return (
    <section
      aria-label="Bloom cyber-botanical systems experience"
      className="bloom-section"
    >
      <div className="bloom-scroll-container" ref={containerRef}>
        <div className="bloom-sticky-viewport">
          {/* Brand header */}
          <div className="premium-brand-header" ref={brandHeaderRef}>
            <BloomMark
              className="premium-brand-logo-svg"
              clipId={`cb-${uid}`}
            />
            <span className="premium-brand-text">Bloom</span>
          </div>

          {/* Navigation */}
          <header className="premium-header-nav" ref={navHeaderRef}>
            <nav className="premium-nav-desktop" aria-label="Bloom navigation">
              <ul className="premium-nav-list">
                {NAV_ITEMS.map((item) => (
                  <li key={item.label} className="premium-nav-item">
                    <a
                      href={item.href}
                      onClick={(e) => e.preventDefault()}
                      className="premium-nav-link"
                    >
                      {item.label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
            <button
              type="button"
              className="premium-hamburger"
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              onClick={() => setMenuOpen((prev) => !prev)}
            >
              <span
                className={`premium-hamburger-line ${menuOpen ? 'top-open' : ''}`}
              />
              <span
                className={`premium-hamburger-line ${menuOpen ? 'mid-open' : ''}`}
              />
              <span
                className={`premium-hamburger-line ${menuOpen ? 'bot-open' : ''}`}
              />
            </button>
          </header>

          {/* Mobile menu */}
          <div className={`premium-mobile-menu ${menuOpen ? 'open' : ''}`}>
            <nav aria-label="Bloom mobile navigation">
              <ul className="premium-mobile-menu-list">
                {NAV_ITEMS.map((item) => (
                  <li key={item.label}>
                    <a
                      href={item.href}
                      className="premium-mobile-menu-link mobile-link"
                      onClick={(e) => {
                        e.preventDefault();
                        setMenuOpen(false);
                      }}
                    >
                      {item.label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          </div>

          {/* Botanical card */}
          <div className="premium-botanical-card" ref={botanicalCardRef}>
            <h2 className="premium-card-title">
              Merging <span className="italic">Silicon</span> With Organic{' '}
              <span className="italic">Life.</span>
            </h2>
            <p className="premium-card-subtext">
              Developing Next-Generation Cyber-Botanical Systems Designed To
              Heal Ecosystems And Advance Human Tech.
            </p>
            <button
              type="button"
              className="premium-action-circle"
              aria-label="Explore systems"
              onClick={handleCtaClick}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 40 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M29.5 4.5L37 12m0 0l-7.5 7.5M37 12H3"
                />
              </svg>
            </button>
          </div>

          {/* Feature cards */}
          <div
            className="premium-features-container"
            ref={featuresContainerRef}
            style={{ visibility: 'hidden' }}
          >
            <div
              className="premium-feature-card"
              ref={fCard1Ref}
              style={{ opacity: 0 }}
            >
              <div className="premium-feature-icon-wrapper">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                >
                  <circle cx="12" cy="12" r="9" />
                </svg>
              </div>
              <h3 className="premium-feature-title">Neural Synthesis</h3>
              <p className="premium-feature-desc">
                Hybrid bio-computing linking mycelium networks with logical
                silicon cores.
              </p>
            </div>

            <div
              className="premium-feature-card"
              ref={fCard2Ref}
              style={{ opacity: 0 }}
            >
              <div className="premium-feature-icon-wrapper">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M12 3v18m9-9H3m14.5-4.5l-11 11m11 0l-11-11"
                  />
                </svg>
              </div>
              <h3 className="premium-feature-title">Ecosystem Remediation</h3>
              <p className="premium-feature-desc">
                Self-replicating biomechanical flora actively restoring and
                cleansing heavily toxic soil bases.
              </p>
            </div>

            <div
              className="premium-feature-card"
              ref={fCard3Ref}
              style={{ opacity: 0 }}
            >
              <div className="premium-feature-icon-wrapper">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M16 3L7 12h12l-6 9"
                  />
                </svg>
              </div>
              <h3 className="premium-feature-title">Kinetic Transduction</h3>
              <p className="premium-feature-desc">
                Converting natural photosynthesis cycles into electrical energy
                for local grids.
              </p>
            </div>
          </div>

          {/* Mission text */}
          <div
            className="mission-container"
            ref={missionContainerRef}
            style={{ visibility: 'hidden' }}
          >
            <div className="mission-inner">
              <div
                className="mission-para"
                ref={mPara1Ref}
                style={{ opacity: 0 }}
              >
                To gracefully cultivate a newly balanced{' '}
                <span className="mission-pill">ecosystem</span> we dissolve all
                boundaries between technology and nature.
              </div>
              <div
                className="mission-para"
                ref={mPara2Ref}
                style={{ opacity: 0 }}
              >
                By rewriting the biological code of our{' '}
                <span className="mission-pill">planet</span> we employ
                specialized photosynthesis to heal broken landscapes.
              </div>
              <div
                className="mission-para"
                ref={mPara3Ref}
                style={{ opacity: 0 }}
              >
                We believe that growing through botanical{' '}
                <span className="mission-pill">symbiosis</span> is the ultimate
                pathway to power the future of humanity.
              </div>
            </div>
          </div>

          {/* Feedback form */}
          <div
            className="feedback-container"
            ref={feedbackContainerRef}
            style={{ visibility: 'hidden' }}
          >
            <div
              className="feedback-form-card"
              ref={feedbackFormRef}
              style={{ opacity: 0 }}
            >
              <BloomMark className="fb-logo" clipId={`cf-${uid}`} />
              <h3 className="fb-title">Cultivate alignment</h3>
              <p className="fb-sub">
                Subscribe to biological updates &amp; cybernetic releases.
              </p>
              <form className="fb-form" onSubmit={handleSubmit}>
                <input
                  type="email"
                  required
                  placeholder="name@ecosystem.com"
                  className="fb-input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={submitted}
                />
                <button
                  type="submit"
                  className={`fb-btn ${submitted ? 'submitted' : ''}`}
                  disabled={submitted}
                >
                  {submitted ? 'SUBMITTED' : 'CONNECT'}
                </button>
              </form>
              <p className={`fb-success ${submitted ? 'show' : ''}`}>
                Welcome to the digital flora. Check your inbox soon.
              </p>
            </div>
          </div>

          {/* Video background */}
          <div className="bg-wrapper" ref={bgWrapperRef}>
            <video
              ref={v1Ref}
              src="https://pub-86dc5b5484314368ac5436a674b0d919.r2.dev/cloudinarry%20to%20cloudflare/202606101700_hglz7q.mp4"
              preload="auto"
              muted
              playsInline
            />
            <video
              ref={v2Ref}
              src="https://pub-86dc5b5484314368ac5436a674b0d919.r2.dev/cloudinarry%20to%20cloudflare/202606101702_sd50y0.mp4"
              preload="auto"
              muted
              playsInline
            />
            <video
              ref={v3Ref}
              src="https://pub-86dc5b5484314368ac5436a674b0d919.r2.dev/cloudinarry%20to%20cloudflare/202606101703_jmidj2.mp4"
              preload="auto"
              muted
              playsInline
            />
            <canvas ref={canvasRef} />
          </div>

          {/* Loading */}
          <div className="loading-screen" ref={loadingScreenRef}>
            <svg
              className="loading-spinner"
              viewBox="0 0 64 64"
              style={{ transform: 'rotate(-90deg)' }}
            >
              <circle
                cx="32"
                cy="32"
                r="28"
                stroke="#1f2937"
                strokeWidth="2"
                fill="transparent"
              />
              <circle
                cx="32"
                cy="32"
                r="28"
                stroke="#fff"
                strokeWidth="3"
                fill="transparent"
                strokeDasharray="176"
                strokeDashoffset="132"
                strokeLinecap="round"
              />
            </svg>
            <p className="loading-text">Loading experience</p>
          </div>

          {/* Error */}
          <div className="error-screen" ref={errorScreenRef}>
            <div className="error-card">
              <p className="error-title">Video Load Error</p>
              <p className="error-msg">
                Unable to load video resources. Please check your connection and
                try reloading.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
