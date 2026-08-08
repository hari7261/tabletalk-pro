"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Heart, Receipt, ShoppingBag, UtensilsCrossed, User } from "lucide-react";
import React, { ReactNode, useState, useRef, useCallback, useEffect } from "react";

import { useCart } from "@/lib/cart-store";
import { inr } from "@/lib/menu-data";

interface DockApp {
  id: string;
  name: string;
  href: string;
  icon: any;
}

const apps: DockApp[] = [
  { id: "menu", name: "Menu", href: "/menu", icon: UtensilsCrossed },
  { id: "track", name: "Track", href: "/track", icon: Receipt },
  { id: "profile", name: "Profile", href: "/profile", icon: User },
  { id: "cart", name: "Cart", href: "/cart", icon: ShoppingBag },
];

export function CustomerShell({ children }: { children: ReactNode }) {
  const { count, total } = useCart();
  const pathname = usePathname();
  const router = useRouter();

  const [mouseX, setMouseX] = useState<number | null>(null);
  const [config, setConfig] = useState({ baseIconSize: 52, maxScale: 1.5, effectWidth: 200 });
  const { baseIconSize, maxScale, effectWidth } = config;
  
  const minScale = 1.0;
  const baseSpacing = 8;
  const padding = 10;

  const [currentScales, setCurrentScales] = useState<number[]>(apps.map(() => 1));
  const [currentPositions, setCurrentPositions] = useState<number[]>([]);
  const dockRef = useRef<HTMLDivElement>(null);
  const iconRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const animationFrameRef = useRef<number | undefined>(undefined);
  const lastMouseMoveTime = useRef<number>(0);

  // Responsive size calculations
  const getResponsiveConfig = useCallback(() => {
    if (typeof window === 'undefined') {
      return { baseIconSize: 52, maxScale: 1.5, effectWidth: 200 };
    }

    const smallerDimension = Math.min(window.innerWidth, window.innerHeight);
    
    if (smallerDimension < 480) {
      return {
        baseIconSize: 44,
        maxScale: 1.35,
        effectWidth: smallerDimension * 0.5
      };
    } else if (smallerDimension < 768) {
      return {
        baseIconSize: 50,
        maxScale: 1.45,
        effectWidth: smallerDimension * 0.4
      };
    } else {
      return {
        baseIconSize: 56,
        maxScale: 1.6,
        effectWidth: 240
      };
    }
  }, []);

  // Update configuration on window resize
  useEffect(() => {
    setConfig(getResponsiveConfig());
    const handleResize = () => {
      setConfig(getResponsiveConfig());
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [getResponsiveConfig]);

  // Authentic macOS cosine-based magnification algorithm
  const calculateTargetMagnification = useCallback((mousePosition: number | null) => {
    if (mousePosition === null) {
      return apps.map(() => minScale);
    }

    return apps.map((_, index) => {
      const normalIconCenter = (index * (baseIconSize + baseSpacing)) + (baseIconSize / 2);
      const minX = mousePosition - (effectWidth / 2);
      const maxX = mousePosition + (effectWidth / 2);
      
      if (normalIconCenter < minX || normalIconCenter > maxX) {
        return minScale;
      }
      
      const theta = ((normalIconCenter - minX) / effectWidth) * 2 * Math.PI;
      const cappedTheta = Math.min(Math.max(theta, 0), 2 * Math.PI);
      const scaleFactor = (1 - Math.cos(cappedTheta)) / 2;
      
      return minScale + (scaleFactor * (maxScale - minScale));
    });
  }, [baseIconSize, baseSpacing, effectWidth, maxScale, minScale]);

  // Calculate positions based on current scales
  const calculatePositions = useCallback((scales: number[]) => {
    let currentX = 0;
    
    return scales.map((scale) => {
      const scaledWidth = baseIconSize * scale;
      const centerX = currentX + (scaledWidth / 2);
      currentX += scaledWidth + baseSpacing;
      return centerX;
    });
  }, [baseIconSize, baseSpacing]);

  // Initialize and update positions when configuration or scales change
  useEffect(() => {
    const initialScales = apps.map(() => minScale);
    const initialPositions = calculatePositions(initialScales);
    setCurrentScales(initialScales);
    setCurrentPositions(initialPositions);
  }, [calculatePositions, minScale, config]);

  // Animation loop using lerp for smooth transitions
  const animateToTarget = useCallback(() => {
    const targetScales = calculateTargetMagnification(mouseX);
    const targetPositions = calculatePositions(targetScales);
    const lerpFactor = mouseX !== null ? 0.2 : 0.12;

    setCurrentScales(prevScales => {
      return prevScales.map((currentScale, index) => {
        const diff = targetScales[index] - currentScale;
        return currentScale + (diff * lerpFactor);
      });
    });

    setCurrentPositions(prevPositions => {
      return prevPositions.map((currentPos, index) => {
        const diff = targetPositions[index] - currentPos;
        return currentPos + (diff * lerpFactor);
      });
    });

    const scalesNeedUpdate = currentScales.some((scale, index) => 
      Math.abs(scale - targetScales[index]) > 0.002
    );
    const positionsNeedUpdate = currentPositions.some((pos, index) => 
      Math.abs(pos - targetPositions[index]) > 0.1
    );
    
    if (scalesNeedUpdate || positionsNeedUpdate || mouseX !== null) {
      animationFrameRef.current = requestAnimationFrame(animateToTarget);
    }
  }, [mouseX, calculateTargetMagnification, calculatePositions, currentScales, currentPositions]);

  // Handle animation loop subscription
  useEffect(() => {
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
    }
    animationFrameRef.current = requestAnimationFrame(animateToTarget);

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [animateToTarget]);

  // Mouse move callback with throttle
  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    const now = performance.now();
    
    if (now - lastMouseMoveTime.current < 16) {
      return;
    }
    
    lastMouseMoveTime.current = now;
    
    if (dockRef.current) {
      const rect = dockRef.current.getBoundingClientRect();
      const calculatedPadding = Math.max(8, baseIconSize * 0.12);
      setMouseX(e.clientX - rect.left - calculatedPadding);
    }
  }, [baseIconSize]);

  const handleMouseLeave = useCallback(() => {
    setMouseX(null);
  }, []);

  const createBounceAnimation = (element: HTMLElement) => {
    const bounceHeight = Math.max(-12, -baseIconSize * 0.22);
    element.style.transition = 'transform 0.2s ease-out';
    element.style.transform = `translateY(${bounceHeight}px)`;
    
    setTimeout(() => {
      element.style.transform = 'translateY(0px)';
    }, 200);
  };

  const handleAppClick = (appId: string, index: number, href: string, e: React.MouseEvent) => {
    if (iconRefs.current[index]) {
      createBounceAnimation(iconRefs.current[index]!);
    }
  };

  // Calculate content width
  const contentWidth = currentPositions.length > 0 
    ? Math.max(...currentPositions.map((pos, index) => 
        pos + (baseIconSize * currentScales[index]) / 2
      ))
    : (apps.length * (baseIconSize + baseSpacing)) - baseSpacing;

  return (
    <div className="min-h-screen bg-background pb-32">
      {children}

      {count > 0 && pathname !== "/cart" && pathname !== "/checkout" && (
        <div className="fixed bottom-[88px] left-1/2 -translate-x-1/2 z-40 w-[calc(100%-2rem)] max-w-md px-1">
          <Link
            href="/cart"
            className="press flex items-center justify-between rounded-full bg-primary px-5 py-3 text-white shadow-[0_12px_30px_rgba(229,57,53,0.3)] hover:scale-[1.02] active:scale-[0.98] transition-all duration-300 animate-in fade-in slide-in-from-bottom-4 duration-500"
          >
            <span className="inline-flex items-center gap-2.5 text-xs font-semibold tracking-wide uppercase">
              <ShoppingBag className="size-4 animate-bounce" />
              {count} item{count > 1 ? "s" : ""} · {inr(total)}
            </span>
            <span className="text-xs font-bold uppercase tracking-wider flex items-center gap-1">
              View cart <span className="translate-x-0 group-hover:translate-x-1 transition-transform">→</span>
            </span>
          </Link>
        </div>
      )}

      {/* Floating macOS-Style Dock */}
      <div 
        ref={dockRef}
        className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 backdrop-blur-xl transition-all duration-300 ease-in-out"
        style={{
          width: `${contentWidth + padding * 2}px`,
          background: 'rgba(255, 255, 255, 0.88)',
          borderRadius: `${Math.max(20, baseIconSize * 0.45)}px`,
          boxShadow: `
            0 16px 40px rgba(0, 0, 0, 0.08),
            0 2px 8px rgba(0, 0, 0, 0.04),
            inset 0 1px 0 rgba(255, 255, 255, 0.6)
          `,
          padding: `${padding}px`
        }}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
      >
        <div 
          className="relative"
          style={{
            height: `${baseIconSize}px`,
            width: '100%'
          }}
        >
          {apps.map((app, index) => {
            const scale = currentScales[index] || 1;
            const position = currentPositions[index] || 0;
            const scaledSize = baseIconSize * scale;
            const active = pathname === app.href;
            const IconComponent = app.icon;
            
            return (
              <Link
                key={app.id}
                href={app.href}
                ref={(el) => { iconRefs.current[index] = el; }}
                className="absolute flex flex-col items-center justify-end group transition-transform duration-300"
                onClick={(e) => handleAppClick(app.id, index, app.href, e)}
                style={{
                  left: `${position - scaledSize / 2}px`,
                  bottom: '0px',
                  width: `${scaledSize}px`,
                  height: `${scaledSize}px`,
                  transformOrigin: 'bottom center',
                  zIndex: Math.round(scale * 10)
                }}
              >
                {/* Visual Circle Capsule Container */}
                <div 
                  className={`flex items-center justify-center rounded-2xl transition-colors duration-300 ${
                    active 
                      ? "bg-primary text-white" 
                      : "bg-amber-50/40 text-slate-700 hover:bg-amber-100/50"
                  }`}
                  style={{
                    width: `${scaledSize - 6}px`,
                    height: `${scaledSize - 6}px`,
                    boxShadow: active 
                      ? "0 8px 16px rgba(229, 57, 53, 0.25)" 
                      : "0 2px 4px rgba(0, 0, 0, 0.02)"
                  }}
                >
                  <IconComponent 
                    style={{
                      width: `${(scaledSize - 6) * 0.45}px`,
                      height: `${(scaledSize - 6) * 0.45}px`
                    }}
                  />
                </div>
                
                {/* Active Indicator Pulse Dot */}
                {active && (
                  <div 
                    className="absolute bg-primary rounded-full animate-pulse"
                    style={{
                      bottom: `-4px`,
                      left: '50%',
                      transform: 'translateX(-50%)',
                      width: `4px`,
                      height: `4px`,
                    }}
                  />
                )}

                {/* Tooltip Label */}
                <span className="pointer-events-none absolute -top-10 left-1/2 -translate-x-1/2 rounded-full bg-slate-900/90 dark:bg-white/90 text-white dark:text-slate-900 px-3 py-1 text-[9px] font-bold tracking-wider uppercase opacity-0 transition-opacity duration-200 group-hover:opacity-100 shadow-md">
                  {app.name}
                </span>

                {/* Cart badge */}
                {app.id === "cart" && count > 0 && (
                  <span className="absolute -top-1 -right-1 grid min-w-4 h-4 px-1 place-items-center rounded-full bg-primary text-[8px] font-black text-white border border-white shadow-md z-20">
                    {count}
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function FavoriteHint() {
  return (
    <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
      <Heart className="size-3.5" /> Tap the heart to save a dish
    </p>
  );
}