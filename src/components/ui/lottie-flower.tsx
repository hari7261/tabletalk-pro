"use client";

import React, { useEffect, useState } from "react";
import { Lottie } from "lottie-react";
import flowerAnimationData from "@/lib/animations/lotus-flower.json";
import bottomLotusAnimationData from "@/lib/animations/bottom-lotus.json";

/**
 * Animated Botanical 5-Petal Lotus Crown Flower powered by LottieFiles animation data
 */
export function LottieFlower({ className = "w-11 h-7" }: { className?: string }) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    // Instant SSR / Print fallback to prevent layout shift or blank flash
    return (
      <svg viewBox="-55 -62 110 68" className={className} fill="#A37B3E">
        <path d="M 0,-58 C 8.5,-42 9.5,-18 0,-2 C -9.5,-18 -8.5,-42 0,-58 Z" />
        <g transform="rotate(-26)">
          <path d="M 0,-53 C 8,-38 9,-16 0,-2 C -9,-16 -8,-38 0,-53 Z" />
        </g>
        <g transform="rotate(26)">
          <path d="M 0,-53 C 8,-38 9,-16 0,-2 C -9,-16 -8,-38 0,-53 Z" />
        </g>
        <g transform="rotate(-52)">
          <path d="M 0,-44 C 7.5,-30 8.5,-14 0,-2 C -8.5,-14 -7.5,-30 0,-44 Z" />
        </g>
        <g transform="rotate(52)">
          <path d="M 0,-44 C 7.5,-30 8.5,-14 0,-2 C -8.5,-14 -7.5,-30 0,-44 Z" />
        </g>
        <circle cx="0" cy="1.5" r="2.2" />
      </svg>
    );
  }

  return (
    <div className={`inline-flex items-center justify-center overflow-visible ${className}`}>
      <Lottie
        src={flowerAnimationData}
        autoplay
        loop
        className="w-full h-full"
      />
    </div>
  );
}

/**
 * Animated Royal Blooming Lotus Watermark for the receipt bottom powered by LottieFiles animation data
 */
export function LottieBottomLotus({ className = "w-full h-full" }: { className?: string }) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <svg viewBox="0 0 360 160" className={className} fill="none" stroke="#9C7942">
        <line x1="15" y1="158" x2="345" y2="158" strokeWidth="1.2" />
        {[-75, -60, -45, -30, -15, 0, 15, 30, 45, 60, 75].map((deg, i) => (
          <g key={i} transform={`translate(180, 158) rotate(${deg})`}>
            <path
              d="M 0,-146 C 17,-122 19,-80 0,-38 C -19,-80 -17,-122 0,-146 Z"
              strokeWidth="1.15"
              fill="#9C7942"
              fillOpacity="0.06"
            />
          </g>
        ))}
        <circle cx="180" cy="158" r="4" fill="#9C7942" stroke="none" />
      </svg>
    );
  }

  return (
    <div className={`overflow-visible pointer-events-none select-none ${className}`}>
      <Lottie
        src={bottomLotusAnimationData}
        autoplay
        loop
        className="w-full h-full"
      />
    </div>
  );
}
