import React from "react";
import { motion, useReducedMotion } from "framer-motion";

interface NyayaLogoProps {
  size?: number;
  animateIntro?: boolean;
}

export const NyayaLogo: React.FC<NyayaLogoProps> = ({ size = 44, animateIntro = false }) => {
  const prefersReduced = useReducedMotion();
  const shouldAnimate = animateIntro && !prefersReduced;
  const spokes = Array.from({ length: 24 }, (_, i) => i * 15);

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="NYAYA AI Justice Wheel, Balanced Scales and Open Book Logo"
    >
      {/* 24-Spoke Generic Justice & Dharma Wheel */}
      <motion.circle
        cx="60"
        cy="34"
        r="18"
        stroke="#D4A017"
        strokeWidth="2.5"
        initial={shouldAnimate ? { scale: 0.7, opacity: 0 } : undefined}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.7 }}
      />
      <circle cx="60" cy="34" r="3.2" fill="#D4A017" />
      {spokes.map((deg, idx) => {
        const rad = (deg * Math.PI) / 180;
        const x2 = 60 + 17 * Math.cos(rad);
        const y2 = 34 + 17 * Math.sin(rad);
        return (
          <motion.line
            key={deg}
            x1="60"
            y1="34"
            x2={x2}
            y2={y2}
            stroke="#D4A017"
            strokeWidth="1.2"
            strokeLinecap="round"
            initial={shouldAnimate ? { opacity: 0 } : false}
            animate={{ opacity: 0.9 }}
            transition={{ delay: shouldAnimate ? 0.03 * idx : 0, duration: 0.25 }}
          />
        );
      })}

      {/* Balanced Scales */}
      <motion.g
        initial={shouldAnimate ? { rotate: -6, opacity: 0 } : false}
        animate={{ rotate: 0, opacity: 1 }}
        transition={{ delay: shouldAnimate ? 0.8 : 0, duration: 0.6, type: "spring" }}
        style={{ originX: "60px", originY: "56px" }}
      >
        <line x1="60" y1="52" x2="60" y2="82" stroke="#D4A017" strokeWidth="2.5" />
        <line x1="26" y1="58" x2="94" y2="58" stroke="#D4A017" strokeWidth="2.5" strokeLinecap="round" />
        {/* Left Pan */}
        <path d="M26 58 L18 76 L34 76 Z" stroke="#e5b83b" strokeWidth="1.5" fill="none" />
        <path d="M16 76 Q26 83 36 76" stroke="#D4A017" strokeWidth="2.4" fill="none" strokeLinecap="round" />
        {/* Right Pan */}
        <path d="M94 58 L86 76 L102 76 Z" stroke="#e5b83b" strokeWidth="1.5" fill="none" />
        <path d="M84 76 Q94 83 104 76" stroke="#D4A017" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      </motion.g>

      {/* Open Constitution Book */}
      <motion.g
        initial={shouldAnimate ? { scaleX: 0.2, opacity: 0 } : false}
        animate={{ scaleX: 1, opacity: 1 }}
        transition={{ delay: shouldAnimate ? 1.4 : 0, duration: 0.5 }}
        style={{ originX: "60px", originY: "96px" }}
      >
        <path
          d="M20 92 Q40 85 60 93 Q80 85 100 92 L100 106 Q80 99 60 107 Q40 99 20 106 Z"
          fill="#0F2444"
          stroke="#D4A017"
          strokeWidth="2.2"
        />
        <line x1="60" y1="93" x2="60" y2="107" stroke="#D4A017" strokeWidth="1.8" />
      </motion.g>
    </svg>
  );
};

interface IntroOverlayProps {
  onFinish: () => void;
}

export const IntroOverlay: React.FC<IntroOverlayProps> = ({ onFinish }) => {
  const prefersReduced = useReducedMotion();

  React.useEffect(() => {
    const timer = setTimeout(onFinish, prefersReduced ? 400 : 2800);
    return () => clearTimeout(timer);
  }, [onFinish, prefersReduced]);

  return (
    <motion.div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#08152b] text-white px-4"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.4 }}
    >
      <NyayaLogo size={132} animateIntro />
      <motion.h1
        className="mt-4 font-serif text-3xl font-bold tracking-wide text-[#D4A017]"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4 }}
      >
        NYAYA AI
      </motion.h1>
      <motion.p
        className="mt-1 text-sm text-slate-300 text-center max-w-md"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.7 }}
      >
        AI that cites its sources. Lawyers who make the call.
      </motion.p>
      <button
        type="button"
        onClick={onFinish}
        className="mt-6 rounded-full border border-slate-600 px-4 py-1.5 text-xs text-slate-300 hover:border-[#D4A017] hover:text-white transition"
      >
        Skip Intro →
      </button>
    </motion.div>
  );
};
