/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Brain, Eye, Mic, ShieldCheck } from 'lucide-react';
import { IrisVoiceSection } from './components/IrisVoiceSection';

const CAPABILITIES = [
  {
    icon: Mic,
    title: 'Te escucha',
    description:
      'Habla con ella por micrófono o escríbele. Puedes interrumpirla en cualquier momento, como en una conversación de verdad.',
    gradient: 'linear-gradient(137deg, #FF3D77 0%, #FFB1CE 45%, #FF9D3C 100%)',
  },
  {
    icon: Eye,
    title: 'Ve contigo',
    description:
      'Compártele una imagen, un documento, un video corto o una foto de tu cámara y te dará su apreciación con voz.',
    gradient: 'linear-gradient(137deg, #4361EE 0%, #E0AEFF 45%, #F72585 100%)',
  },
  {
    icon: Brain,
    title: 'Te recuerda',
    description:
      'Guarda lo importante de ti —tu nombre, tus gustos, tus proyectos— para que cada conversación retome donde quedó la anterior.',
    gradient: 'linear-gradient(137deg, #FFFFFF 0%, #7DD3FC 45%, #06B6D4 100%)',
  },
];

export default function App() {
  return (
    <main className="bg-[#0A0A0B] font-sans text-white">
      {/* Iris is the protagonist: talking to her is the first screen. */}
      <IrisVoiceSection />

      <section
        aria-label="Qué puede hacer Iris"
        className="relative overflow-hidden px-6 py-16 md:px-12 md:py-20"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 85% 10%, rgb(67 97 238 / 0.14), transparent 38%), radial-gradient(circle at 10% 95%, rgb(255 61 119 / 0.12), transparent 36%)',
          }}
        />
        <div className="relative mx-auto w-full max-w-6xl">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-white/50">
            Una compañera, no una plantilla
          </p>
          <h2 className="mt-4 max-w-2xl text-3xl font-semibold tracking-tight md:text-5xl">
            Iris escucha, ve y recuerda.
          </h2>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-white/65">
            Nació primero como compañera personal: una presencia amena y cercana para
            conversar cada día. Cuando su forma de conectar esté madura, esa misma
            calidez podrá acompañar también a un negocio.
          </p>

          <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-3">
            {CAPABILITIES.map((capability) => (
              <article
                key={capability.title}
                className="rounded-3xl border border-white/10 bg-white/[0.04] p-6 backdrop-blur"
              >
                <div
                  aria-hidden="true"
                  className="flex h-12 w-12 items-center justify-center rounded-2xl"
                  style={{ background: capability.gradient }}
                >
                  <capability.icon className="h-6 w-6 text-white" />
                </div>
                <h3 className="mt-4 text-lg font-semibold">{capability.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-white/65">
                  {capability.description}
                </p>
              </article>
            ))}
          </div>

          <div className="mt-6 flex items-start gap-3 rounded-3xl border border-white/10 bg-white/[0.04] p-6 backdrop-blur">
            <ShieldCheck className="mt-0.5 h-6 w-6 shrink-0 text-fuchsia-300" aria-hidden="true" />
            <div>
              <h3 className="text-base font-semibold">Tú tienes el control</h3>
              <p className="mt-1 max-w-3xl text-sm leading-relaxed text-white/65">
                El micrófono y la cámara solo se encienden cuando tú lo decides, y la
                cámara nunca graba video continuo: Iris solo ve la foto que captures.
                Su memoria es privada y local, puedes verla y borrarla cuando quieras,
                y nunca guarda claves ni datos sensibles.
              </p>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-white/10 px-6 py-8 md:px-12">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 text-sm text-white/45">
          <p>
            <span className="font-semibold text-white/80">Iris</span> · Tu compañera de
            voz y visión
          </p>
          <a
            href="#iris-voice"
            className="font-medium text-white/70 underline-offset-4 transition hover:text-white hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fuchsia-400/70"
          >
            Hablar con Iris
          </a>
        </div>
      </footer>
    </main>
  );
}
