import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useInView } from '../hooks/useInView';

interface Product {
  id: number;
  category: string;
  subcategory?: string;
  name: string;
  price: string;
  oldPrice?: string;
  image: string;
  isSet?: boolean;
}

const IMG_1 =
  'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20260518_193822_8c95f5ed-b142-454f-ab87-59ad1f09e758.png&w=1280&q=85';
const IMG_2 =
  'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20260518_194048_278bf3cc-7d1f-43c1-9dc7-73d8fcd9949c.png&w=1280&q=85';
const IMG_3 =
  'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20260518_194058_d89610de-05f8-45e4-8196-0680296c565a.png&w=1280&q=85';
const IMG_4 =
  'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20260518_194112_1763cbb2-3171-4ad3-9f38-1b738b8f1bb6.png&w=1280&q=85';

const PRODUCTS: Product[] = [
  {
    id: 1,
    category: 'ILLUMINATE',
    name: 'Illuminating cleansing gel',
    price: '36,00',
    image: IMG_1,
  },
  {
    id: 2,
    category: 'UNIFY',
    subcategory: 'TIGHTEN PORES',
    name: 'Unifying serum spray',
    price: '34,00',
    image: IMG_2,
  },
  {
    id: 3,
    category: 'NATURAL GLOW',
    name: 'Super glow set',
    price: '92,00',
    oldPrice: '99,00',
    image: IMG_3,
    isSet: true,
  },
  {
    id: 4,
    category: 'PROTECT',
    subcategory: 'ILLUMINATE',
    name: 'Radiance day oil',
    price: '59,00',
    image: IMG_4,
  },
  {
    id: 5,
    category: 'HYDRATE',
    subcategory: 'NOURISH',
    name: 'Deep moisture cream',
    price: '48,00',
    image: IMG_1,
    isSet: true,
  },
  {
    id: 6,
    category: 'RENEW',
    name: 'Night repair elixir',
    price: '72,00',
    oldPrice: '79,00',
    image: IMG_2,
    isSet: true,
  },
  {
    id: 7,
    category: 'SMOOTH',
    subcategory: 'REFINE',
    name: 'Gentle exfoliating toner',
    price: '42,00',
    image: IMG_3,
    isSet: true,
  },
];

type TabKey = 'best sellers' | 'sets';

const TABS: TabKey[] = ['best sellers', 'sets'];

export function BestSellersSection() {
  const [activeTab, setActiveTab] = useState<TabKey>('best sellers');
  const [scrollProgress, setScrollProgress] = useState(0);
  const carouselRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef({
    isDown: false,
    startX: 0,
    scrollLeft: 0,
  });

  const { ref: sectionRef, isVisible } = useInView<HTMLDivElement>(0.1);

  const visibleProducts = useMemo(() => {
    if (activeTab === 'best sellers') {
      return PRODUCTS;
    }
    return [PRODUCTS[2], PRODUCTS[5], PRODUCTS[4], PRODUCTS[6], PRODUCTS[0]];
  }, [activeTab]);

  const updateScrollProgress = useCallback(() => {
    const el = carouselRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    if (maxScroll <= 0) {
      setScrollProgress(0);
      return;
    }
    const next = Math.min(1, Math.max(0, el.scrollLeft / maxScroll));
    setScrollProgress(next);
  }, []);

  useEffect(() => {
    const el = carouselRef.current;
    if (!el) return;

    const handleWheel = (e: WheelEvent) => {
      if (e.deltaY === 0) return;
      const maxScroll = el.scrollWidth - el.clientWidth;
      if (maxScroll <= 0) return;

      const scrollingDown = e.deltaY > 0;
      const canScrollRight = el.scrollLeft < maxScroll - 1;
      const canScrollLeft = el.scrollLeft > 1;

      if ((scrollingDown && canScrollRight) || (!scrollingDown && canScrollLeft)) {
        e.preventDefault();
        el.scrollLeft += e.deltaY;
        updateScrollProgress();
      }
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    window.addEventListener('resize', updateScrollProgress);

    return () => {
      el.removeEventListener('wheel', handleWheel);
      window.removeEventListener('resize', updateScrollProgress);
    };
  }, [updateScrollProgress]);

  useEffect(() => {
    const el = carouselRef.current;
    if (!el) return;
    el.scrollLeft = 0;
    requestAnimationFrame(updateScrollProgress);
  }, [activeTab, updateScrollProgress]);

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = carouselRef.current;
    if (!el) return;
    dragStateRef.current = {
      isDown: true,
      startX: e.pageX - el.offsetLeft,
      scrollLeft: el.scrollLeft,
    };
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = carouselRef.current;
    if (!el || !dragStateRef.current.isDown) return;
    e.preventDefault();
    const x = e.pageX - el.offsetLeft;
    const walk = (x - dragStateRef.current.startX) * 1.25;
    el.scrollLeft = dragStateRef.current.scrollLeft - walk;
    updateScrollProgress();
  };

  const endDrag = () => {
    dragStateRef.current.isDown = false;
  };

  const thumbTranslatePercent = scrollProgress * (70 / 0.3);

  return (
    <section
      aria-label="Best sellers product carousel"
      className="relative z-10 w-full min-h-screen bg-[#F9F4F0] text-black flex flex-col justify-center px-4 sm:px-6 lg:px-10 py-12 sm:py-16"
    >
      <div ref={sectionRef} className="w-full">
        {/* Tab Header */}
        <div
          className={`flex items-center gap-4 sm:gap-6 mb-8 sm:mb-12 transition-all duration-800 ease-out ${
            isVisible
              ? 'opacity-100 translate-y-0'
              : 'opacity-0 translate-y-6'
          }`}
        >
          {TABS.map((tab) => {
            const isActive = activeTab === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className="group flex items-center gap-3 sm:gap-4 cursor-pointer bg-transparent border-0 p-0 text-left"
              >
                {isActive && (
                  <span
                    className="w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-[#1a1a1a] animate-scale-in flex-shrink-0"
                    aria-hidden="true"
                  />
                )}
                <span
                  className={`text-2xl sm:text-4xl md:text-5xl font-medium transition-colors duration-300 ${
                    isActive
                      ? 'text-[#1a1a1a]'
                      : 'text-gray-400 group-hover:text-gray-600'
                  }`}
                >
                  {tab}
                </span>
              </button>
            );
          })}
        </div>

        {/* Product Carousel */}
        <div
          ref={carouselRef}
          onScroll={updateScrollProgress}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={endDrag}
          onMouseLeave={endDrag}
          className="flex overflow-x-auto scrollbar-hide cursor-grab active:cursor-grabbing select-none"
          style={{
            scrollbarWidth: 'none',
            msOverflowStyle: 'none',
          }}
        >
          {visibleProducts.map((product, index) => (
            <article
              key={`${activeTab}-${product.id}`}
              className={`group flex-shrink-0 w-[260px] sm:w-[280px] md:w-[300px] lg:w-[calc(25%-1px)] border border-gray-200 -ml-[1px] first:ml-0 pt-4 pb-6 transition-all duration-500 ease-out ${
                isVisible
                  ? 'opacity-100 translate-y-0'
                  : 'opacity-0 translate-y-8'
              }`}
              style={{
                transitionDelay: `${200 + index * 80}ms`,
              }}
            >
              {/* Category label area */}
              <div className="px-4 h-12">
                <p className="text-xs font-medium tracking-wider uppercase text-black">
                  {product.category}
                </p>
                {product.subcategory && (
                  <p className="text-xs text-gray-500 uppercase mt-0.5">
                    {product.subcategory}
                  </p>
                )}
              </div>

              {/* Product image */}
              <div className="mx-4 aspect-[3/4] rounded-lg overflow-hidden bg-[#F9F4F0]">
                <img
                  src={product.image}
                  alt={product.name}
                  draggable={false}
                  loading="lazy"
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
              </div>

              {/* Product info */}
              <div className="mt-4 text-center px-4">
                <h3 className="text-sm text-gray-800 group-hover:text-[#1a1a1a] transition-colors duration-300">
                  {product.name}
                </h3>
                <div className="flex items-center justify-center gap-2 mt-1">
                  <span className="text-sm">{product.price}</span>
                  {product.oldPrice && (
                    <span className="text-sm text-gray-400 line-through">
                      {product.oldPrice}
                    </span>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>

        {/* Scroll Progress Bar */}
        <div className="mt-8 sm:mt-10 mx-auto max-w-[280px] w-full">
          <div className="h-[2px] bg-gray-300 rounded-full relative overflow-hidden">
            <div
              className="absolute top-0 left-0 h-full bg-[#1a1a1a] rounded-full transition-transform duration-150 ease-out"
              style={{
                width: '30%',
                transform: `translateX(${thumbTranslatePercent}%)`,
              }}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
