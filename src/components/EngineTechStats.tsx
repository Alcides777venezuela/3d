import { useEffect, useRef, useState, type CSSProperties } from 'react';

type TabKey = 'cities' | 'materials' | 'fuels' | 'hydrogen';

interface StatBarItem {
  label: string;
  value: number;
  target: number;
  rangeStart: number;
  rangeEnd: number;
  unit: string;
  note: string;
  trace: [number, number, number, number, number, number];
}

interface StatsDataset {
  title: string;
  summary: string;
  bars: StatBarItem[];
}

const TABS: Array<{ key: TabKey; label: string }> = [
  { key: 'cities', label: 'Cities & Infrastructure' },
  { key: 'materials', label: 'Materials & Manufacturing' },
  { key: 'fuels', label: 'Fuels & Upstream' },
  { key: 'hydrogen', label: 'H2 Hydrogen' },
];

const DATASETS: Record<TabKey, StatsDataset> = {
  cities: {
    title: 'Cities & Infrastructure',
    summary:
      'Distributed aerospace infrastructure needs engines that can test, relight, and recover across dense launch corridors and remote operating bases.',
    bars: [
      {
        label: 'Mobile integration bays',
        value: 82,
        target: 88,
        rangeStart: 58,
        rangeEnd: 91,
        unit: '%',
        note: 'deployment coverage',
        trace: [28, 42, 57, 63, 74, 82],
      },
      {
        label: 'Airport-adjacent service cells',
        value: 68,
        target: 74,
        rangeStart: 44,
        rangeEnd: 79,
        unit: '%',
        note: 'qualified workflows',
        trace: [18, 36, 41, 55, 61, 68],
      },
      {
        label: 'Remote launch support',
        value: 54,
        target: 63,
        rangeStart: 30,
        rangeEnd: 70,
        unit: '%',
        note: 'field readiness',
        trace: [14, 24, 39, 43, 48, 54],
      },
      {
        label: 'Thermal recovery loops',
        value: 76,
        target: 81,
        rangeStart: 50,
        rangeEnd: 84,
        unit: '%',
        note: 'heat reuse potential',
        trace: [26, 38, 49, 66, 72, 76],
      },
    ],
  },
  materials: {
    title: 'Materials & Manufacturing',
    summary:
      'EngineTech combines high-temperature alloys, additive tooling, and inspection data to compress the path from design lock to certified hardware.',
    bars: [
      {
        label: 'Nickel superalloy margin',
        value: 91,
        target: 94,
        rangeStart: 68,
        rangeEnd: 96,
        unit: '%',
        note: 'thermal headroom',
        trace: [44, 61, 70, 79, 86, 91],
      },
      {
        label: 'Additive chamber tooling',
        value: 72,
        target: 80,
        rangeStart: 48,
        rangeEnd: 86,
        unit: '%',
        note: 'lead-time reduction',
        trace: [19, 34, 48, 53, 67, 72],
      },
      {
        label: 'Sub-micron inspection yield',
        value: 96,
        target: 97,
        rangeStart: 82,
        rangeEnd: 99,
        unit: '%',
        note: 'accepted components',
        trace: [71, 77, 84, 89, 94, 96],
      },
      {
        label: 'Reusable test article cycles',
        value: 84,
        target: 88,
        rangeStart: 62,
        rangeEnd: 91,
        unit: '%',
        note: 'qualification depth',
        trace: [36, 52, 64, 71, 79, 84],
      },
    ],
  },
  fuels: {
    title: 'Fuels & Upstream',
    summary:
      'Fuel-path analysis links propellant availability, storage constraints, and injector behavior before a program commits to flight architecture.',
    bars: [
      {
        label: 'Methane supply compatibility',
        value: 78,
        target: 83,
        rangeStart: 52,
        rangeEnd: 88,
        unit: '%',
        note: 'regional availability',
        trace: [22, 31, 46, 58, 69, 78],
      },
      {
        label: 'Kerosene retrofit readiness',
        value: 64,
        target: 70,
        rangeStart: 40,
        rangeEnd: 74,
        unit: '%',
        note: 'legacy platforms',
        trace: [28, 35, 39, 52, 57, 64],
      },
      {
        label: 'Cryogenic storage stability',
        value: 88,
        target: 92,
        rangeStart: 66,
        rangeEnd: 95,
        unit: '%',
        note: 'validated envelopes',
        trace: [45, 56, 68, 74, 83, 88],
      },
      {
        label: 'Injector response confidence',
        value: 92,
        target: 94,
        rangeStart: 70,
        rangeEnd: 97,
        unit: '%',
        note: 'hot-fire data',
        trace: [48, 62, 73, 85, 89, 92],
      },
    ],
  },
  hydrogen: {
    title: 'H2 Hydrogen',
    summary:
      'Hydrogen programs require tight coordination between tankage, feed systems, ignition stability, and ultra-low-temperature operations.',
    bars: [
      {
        label: 'Hydrogen-ready turbopumps',
        value: 86,
        target: 90,
        rangeStart: 62,
        rangeEnd: 93,
        unit: '%',
        note: 'design maturity',
        trace: [30, 46, 60, 71, 79, 86],
      },
      {
        label: 'LH2 feedline conditioning',
        value: 74,
        target: 82,
        rangeStart: 47,
        rangeEnd: 86,
        unit: '%',
        note: 'ground systems',
        trace: [18, 29, 44, 58, 66, 74],
      },
      {
        label: 'Ignition stability range',
        value: 93,
        target: 95,
        rangeStart: 72,
        rangeEnd: 98,
        unit: '%',
        note: 'transient control',
        trace: [54, 68, 75, 84, 90, 93],
      },
      {
        label: 'Zero-carbon flight pathway',
        value: 81,
        target: 87,
        rangeStart: 56,
        rangeEnd: 90,
        unit: '%',
        note: 'program fit',
        trace: [24, 39, 55, 68, 76, 81],
      },
    ],
  },
};

const AXIS_TICKS = ['0', '10', '20', '30', '40', '50', '60', '70', '80', '90', '100'];

export function EngineTechStats() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const swapTimerRef = useRef<number>(0);
  const rafRef = useRef<number>(0);

  const [activeTab, setActiveTab] = useState<TabKey>('cities');
  const [renderedTab, setRenderedTab] = useState<TabKey>('cities');
  const [renderCycle, setRenderCycle] = useState(0);
  const [isSummaryVisible, setIsSummaryVisible] = useState(false);
  const [isChartReady, setIsChartReady] = useState(false);

  // Trigger entrance animations when the EngineTech Stats section enters the viewport
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;

    let frame = 0;
    const triggerVisible = () => {
      frame = window.requestAnimationFrame(() => {
        setIsSummaryVisible(true);
        setIsChartReady(true);
      });
    };

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          triggerVisible();
          observer.disconnect();
        }
      },
      { threshold: 0.12 }
    );
    observer.observe(el);

    return () => {
      observer.disconnect();
      window.cancelAnimationFrame(frame);
      window.clearTimeout(swapTimerRef.current);
      window.cancelAnimationFrame(rafRef.current);
    };
  }, []);

  function handleTabClick(nextTab: TabKey) {
    if (nextTab === activeTab) return;

    window.clearTimeout(swapTimerRef.current);
    window.cancelAnimationFrame(rafRef.current);

    setActiveTab(nextTab);
    setIsSummaryVisible(false);
    setIsChartReady(false);

    swapTimerRef.current = window.setTimeout(() => {
      setRenderedTab(nextTab);
      setRenderCycle((c) => c + 1);
      rafRef.current = window.requestAnimationFrame(() => {
        rafRef.current = window.requestAnimationFrame(() => {
          setIsSummaryVisible(true);
          setIsChartReady(true);
        });
      });
    }, 140);
  }

  const dataset = DATASETS[renderedTab];

  return (
    <section
      ref={sectionRef}
      className="stats"
      aria-label="EngineTech propulsion statistics"
    >
      <header className="stats__header">
        <div className="stats__title-wrap">
          <h2>Unmatched propulsion data across every flight-critical layer.</h2>
        </div>
        <p className={`stats__summary${isSummaryVisible ? ' is-visible' : ''}`}>
          {dataset.summary}
        </p>
      </header>

      <div className="stats__tabs" role="tablist" aria-label="EngineTech telemetry categories">
        {TABS.map((tab) => {
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              data-stats-tab={tab.key}
              aria-selected={isActive ? 'true' : 'false'}
              className={`statstab${isActive ? ' is-active' : ''}`}
              onClick={() => handleTabClick(tab.key)}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div
        className={`statschart${isChartReady ? ' is-ready' : ''}`}
        aria-live="polite"
        data-stats-chart=""
      >
        <div className="statschart-head">
          <span className="statschart-head-title">{dataset.title}</span>
          <span className="statschart-head-sub">Operating envelope</span>
        </div>

        <div className="statsbars" key={`${renderedTab}-${renderCycle}`}>
          {dataset.bars.map((bar, rowIdx) => {
            const rowStyle = {
              '--bar-value': `${bar.value}%`,
              '--range-start': `${bar.rangeStart}%`,
              '--range-width': `${Math.max(0, bar.rangeEnd - bar.rangeStart)}%`,
              '--bar-delay': `${rowIdx * 90}ms`,
            } as CSSProperties;

            return (
              <div className="stats__bar-row" key={bar.label} style={rowStyle}>
                <div className="statsbar-label">
                  <strong>{bar.label}</strong>
                  <span>{bar.note}</span>
                </div>

                <div
                  className="statstrack"
                  role="img"
                  aria-label={`${bar.label}: ${bar.value}${bar.unit}, operating envelope ${bar.rangeStart}% to ${bar.rangeEnd}%, target ${bar.target}${bar.unit}`}
                >
                  <div className="statsrange" />
                  <div className="statsbar" />
                  <span className="statsvalue">
                    {bar.value}
                    {bar.unit}
                  </span>
                  <div className="statstrace" aria-hidden="true">
                    {bar.trace.map((xPos, ptIdx) => {
                      const variantClass =
                        ptIdx % 3 === 1
                          ? ' statsspark--1'
                          : ptIdx % 3 === 2
                            ? ' statsspark--2'
                            : '';
                      const sparkStyle = {
                        '--point-x': `${xPos}%`,
                        '--point-y': ptIdx % 2 === 0 ? '34%' : '62%',
                        '--point-delay': `${ptIdx * 70}ms`,
                      } as CSSProperties;

                      return (
                        <span
                          key={ptIdx}
                          className={`statsspark${variantClass}`}
                          style={sparkStyle}
                        />
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="statsaxis" aria-hidden="true">
          <span className="statsaxis-spacer" />
          <div className="statsaxis-ticks">
            {AXIS_TICKS.map((tick) => (
              <span key={tick}>{tick}</span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
