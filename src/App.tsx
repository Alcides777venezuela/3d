/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Monitor, Palette, Zap } from 'lucide-react';
import { FeatureCard } from './components/FeatureCard';
import { EngineTechStats } from './components/EngineTechStats';
import { InteractiveRoomCardSection } from './components/InteractiveRoomCardSection';
import { ProjectsSection } from './components/ProjectsSection';
import { TrustedSection } from './components/TrustedSection';
import { BestSellersSection } from './components/BestSellersSection';
import { CoreFeaturesSection } from './components/CoreFeaturesSection';
import { BloomSection } from './components/BloomSection';
import { BespokeArchitectureSection } from './components/BespokeArchitectureSection';
import { HeroSection } from './components/HeroSection';
import { IrisVoiceSection } from './components/IrisVoiceSection';

const FEATURES = [
  {
    title: 'Hardware',
    description:
      'My entire desktop setup is built for power. It is silent, durable, and holds my focus.',
    icon: <Monitor size={32} strokeWidth={2.5} />,
    gradient: 'linear-gradient(137deg, #FF3D77 0%, #FFB1CE 45%, #FF9D3C 100%)',
    delay: 0.1,
  },
  {
    title: 'Studio',
    description:
      'Studio is where I define every single pixel. It is the hub for each canvas I deliver.',
    icon: <Palette size={32} strokeWidth={2.5} />,
    gradient: 'linear-gradient(137deg, #FFFFFF 0%, #7DD3FC 45%, #06B6D4 100%)',
    delay: 0.2,
  },
  {
    title: 'Motion',
    description:
      'I use Motion to build lively prototypes, bridging the gap between views and code.',
    icon: <Zap size={32} strokeWidth={2.5} />,
    gradient: 'linear-gradient(137deg, #4361EE 0%, #E0AEFF 45%, #F72585 100%)',
    delay: 0.3,
  },
];

export default function App() {
  return (
    <>
      <IrisVoiceSection />
      <section
        aria-label="Core workspace features"
        className="min-h-screen bg-[#0A0A0B] flex flex-col items-center justify-center p-6 md:p-12 font-sans"
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-10 md:gap-3 lg:gap-3 w-full max-w-[936px]">
          {FEATURES.map((feature) => (
            <FeatureCard
              key={feature.title}
              title={feature.title}
              description={feature.description}
              icon={feature.icon}
              gradient={feature.gradient}
              delay={feature.delay}
            />
          ))}
        </div>
      </section>
      <EngineTechStats />
      <InteractiveRoomCardSection />
      <ProjectsSection />
      <TrustedSection />
      <BestSellersSection />
      <CoreFeaturesSection />
      <BloomSection />
      <BespokeArchitectureSection />
      <HeroSection />
    </>
  );
}
