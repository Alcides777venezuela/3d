import type { CSSProperties, ElementType, ReactNode } from 'react';
import { motion } from 'motion/react';

type HtmlTag = keyof HTMLElementTagNameMap;

const motionTagCache = new Map<HtmlTag, ElementType>();

function getMotionComponent(tag: HtmlTag): ElementType {
  let cached = motionTagCache.get(tag);
  if (!cached) {
    cached = motion.create(tag);
    motionTagCache.set(tag, cached);
  }
  return cached;
}

export interface FadeInProps {
  children: ReactNode;
  delay?: number;
  duration?: number;
  x?: number;
  y?: number;
  className?: string;
  style?: CSSProperties;
  as?: HtmlTag;
}

export function FadeIn({
  children,
  delay = 0,
  duration = 0.7,
  x = 0,
  y = 30,
  className,
  style,
  as = 'div',
}: FadeInProps) {
  const MotionComponent = getMotionComponent(as);

  return (
    <MotionComponent
      variants={{
        hidden: { opacity: 0, x, y },
        visible: { opacity: 1, x: 0, y: 0 },
      }}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, margin: '50px', amount: 0 }}
      transition={{
        duration,
        delay,
        ease: [0.25, 0.1, 0.25, 1],
      }}
      className={className}
      style={style}
    >
      {children}
    </MotionComponent>
  );
}
