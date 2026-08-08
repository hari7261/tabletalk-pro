"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Heart, Receipt, ShoppingBag, UtensilsCrossed, User } from "lucide-react";
import React, { ReactNode, useState, useRef, useEffect, useId } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import {
  motion,
  MotionValue,
  useMotionValue,
  useSpring,
  useTransform,
  animate,
  useMotionTemplate,
} from "motion/react";
import type { MotionProps } from "motion/react";
import { cn } from "@/lib/utils";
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

export interface AppleDockProps extends VariantProps<typeof appleDockVariants> {
  className?: string;
  iconSize?: number;
  iconMagnification?: number;
  disableMagnification?: boolean;
  iconDistance?: number;
  direction?: "top" | "middle" | "bottom";
  children: React.ReactNode;
}

const DEFAULT_SIZE = 48;
const DEFAULT_MAGNIFICATION = 64;
const DEFAULT_DISTANCE = 140;
const DEFAULT_DISABLEMAGNIFICATION = false;

// Custom warm-light borderless variant matching the user's styling requests
const appleDockVariants = cva(
  "mx-auto flex h-[62px] w-max items-center justify-center gap-3.5 rounded-full p-2 backdrop-blur-xl bg-white/90 dark:bg-white/95 shadow-[0_16px_40px_rgba(0,0,0,0.06)]",
);

const AppleDock = React.forwardRef<HTMLDivElement, AppleDockProps>(
  (
    {
      className,
      children,
      iconSize = DEFAULT_SIZE,
      iconMagnification = DEFAULT_MAGNIFICATION,
      disableMagnification = DEFAULT_DISABLEMAGNIFICATION,
      iconDistance = DEFAULT_DISTANCE,
      direction = "middle",
      ...props
    },
    ref,
  ) => {
    // Using clientX for viewport-relative matching with getBoundingClientRect
    const mouseX = useMotionValue(Infinity);

    const renderChildren = () => {
      return React.Children.map(children, (child) => {
        if (
          React.isValidElement<AppleDockIconProps>(child) &&
          child.type === AppleDockIcon
        ) {
          return React.cloneElement(child, {
            ...child.props,
            mouseX: mouseX,
            size: iconSize,
            magnification: iconMagnification,
            disableMagnification: disableMagnification,
            distance: iconDistance,
          });
        }
        return child;
      });
    };

    return (
      <motion.div
        ref={ref}
        onMouseMove={(e) => mouseX.set(e.clientX)}
        onMouseLeave={() => mouseX.set(Infinity)}
        {...props}
        className={cn(appleDockVariants({ className }), {
          "items-start": direction === "top",
          "items-center": direction === "middle",
          "items-end": direction === "bottom",
        })}
      >
        {renderChildren()}
      </motion.div>
    );
  },
);

AppleDock.displayName = "AppleDock";

export interface AppleDockIconProps extends Omit<
  MotionProps & React.HTMLAttributes<HTMLDivElement>,
  "children"
> {
  size?: number;
  magnification?: number;
  disableMagnification?: boolean;
  distance?: number;
  mouseX?: MotionValue<number>;
  className?: string;
  children?: React.ReactNode;
}

const AppleDockIcon = ({
  size = DEFAULT_SIZE,
  magnification = DEFAULT_MAGNIFICATION,
  disableMagnification,
  distance = DEFAULT_DISTANCE,
  mouseX,
  className,
  children,
  ...props
}: AppleDockIconProps) => {
  const ref = useRef<HTMLDivElement>(null);
  const padding = Math.max(6, size * 0.15);
  const defaultMouseX = useMotionValue(Infinity);

  const distanceCalc = useTransform(mouseX ?? defaultMouseX, (val: number) => {
    const bounds = ref.current?.getBoundingClientRect() ?? { x: 0, width: 0 };
    return val - bounds.x - bounds.width / 2;
  });

  const targetSize = disableMagnification ? size : magnification;

  const sizeTransform = useTransform(
    distanceCalc,
    [-distance, 0, distance],
    [size, targetSize, size],
  );

  const scaleSize = useSpring(sizeTransform, {
    mass: 0.1,
    stiffness: 150,
    damping: 12,
  });

  return (
    <motion.div
      ref={ref}
      style={{ width: scaleSize, height: scaleSize, padding }}
      className={cn(
        "flex aspect-square cursor-pointer items-center justify-center rounded-full transition-colors duration-300",
        className,
      )}
      {...props}
    >
      <div className="flex items-center justify-center w-full h-full">{children}</div>
    </motion.div>
  );
};

AppleDockIcon.displayName = "AppleDockIcon";

// ─── Aceternity-style Moving Border ──────────────────────────────────────────
function MovingBorderPill({ children, className }: { children: React.ReactNode; className?: string }) {
  const pathRef = useRef<SVGRectElement>(null);
  const progress = useMotionValue<number>(0);

  useEffect(() => {
    const controls = animate(progress, 1, {
      duration: 4,
      repeat: Infinity,
      ease: "linear",
    });
    return () => controls.stop();
  }, [progress]);

  // X/Y of the glowing dot along the path perimeter
  const x = useTransform(progress, (p) => {
    const el = pathRef.current;
    if (!el) return 0;
    const len = el.getTotalLength();
    const pt = el.getPointAtLength(p * len);
    return pt.x;
  });
  const y = useTransform(progress, (p) => {
    const el = pathRef.current;
    if (!el) return 0;
    const len = el.getTotalLength();
    const pt = el.getPointAtLength(p * len);
    return pt.y;
  });
  const transform = useMotionTemplate`translateX(${x}px) translateY(${y}px) translateX(-50%) translateY(-50%)`;

  return (
    <div className={cn("relative w-full", className)}>
      {/* Static faint base border */}
      <svg
        className="absolute inset-0 w-full h-full pointer-events-none overflow-visible"
        fill="none"
      >
        {/* Base border track */}
        <rect
          x="1"
          y="1"
          width="calc(100% - 2px)"
          height="calc(100% - 2px)"
          rx="9999"
          stroke="rgba(239,68,68,0.15)"
          strokeWidth="1.5"
        />
        {/* Hidden path for measuring, same shape */}
        <rect
          ref={pathRef}
          x="1"
          y="1"
          width="calc(100% - 2px)"
          height="calc(100% - 2px)"
          rx="9999"
          stroke="transparent"
          fill="none"
        />
      </svg>

      {/* Moving glowing dot */}
      <motion.div
        style={{ transform }}
        className="absolute z-20 pointer-events-none"
      >
        <div
          style={{
            width: 24,
            height: 24,
            borderRadius: "50%",
            background:
              "radial-gradient(circle at center, rgba(239,68,68,1) 0%, rgba(239,68,68,0.4) 50%, transparent 70%)",
            filter: "blur(3px)",
          }}
        />
      </motion.div>

      {/* Card content */}
      {children}
    </div>
  );
}

export function CustomerShell({ children }: { children: ReactNode }) {
  const { count, total } = useCart();
  const pathname = usePathname();

  const [config, setConfig] = useState({ size: 48, magnification: 64 });

  // Responsive dock icon sizes
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth < 480) {
        setConfig({ size: 40, magnification: 52 });
      } else {
        setConfig({ size: 48, magnification: 64 });
      }
    };
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  return (
    <div className="min-h-screen bg-background pb-32">
      {children}

      {count > 0 && pathname !== "/cart" && pathname !== "/checkout" && (
        <div className="fixed bottom-[88px] left-1/2 -translate-x-1/2 z-40 w-[calc(100%-2rem)] max-w-md px-1">
          <MovingBorderPill>
            <Link
              href="/cart"
              className="press group flex items-center justify-between rounded-full bg-white/95 dark:bg-white/95 backdrop-blur-md p-1.5 pl-4.5 pr-1.5 text-slate-800 shadow-[0_12px_30px_rgba(0,0,0,0.06)] hover:scale-[1.02] active:scale-[0.98] transition-all duration-300 w-full animate-in fade-in slide-in-from-bottom-4 duration-500"
            >
              <div className="flex items-center gap-2.5">
                <div className="grid size-8 place-items-center rounded-full bg-primary/10">
                  <ShoppingBag className="size-4 text-primary animate-bounce" />
                </div>
                <span className="text-xs sm:text-sm font-bold text-slate-800">
                  {count} item{count > 1 ? "s" : ""} · <span className="text-primary font-extrabold">{inr(total)}</span>
                </span>
              </div>
              <div className="flex items-center gap-1 rounded-full bg-primary px-4 py-2 text-xs font-bold text-white shadow-[0_4px_12px_rgba(229,57,53,0.2)] hover:bg-primary/95 transition-all duration-300">
                <span>View cart</span>
                <span className="translate-x-0 group-hover:translate-x-0.5 transition-transform">→</span>
              </div>
            </Link>
          </MovingBorderPill>
        </div>
      )}

      {/* Floating Framer Motion Dock */}
      {pathname !== "/cart" && pathname !== "/checkout" && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50">
          <AppleDock iconSize={config.size} iconMagnification={config.magnification} iconDistance={140}>
          {apps.map((app) => {
            const active = pathname === app.href;
            const IconComponent = app.icon;

            return (
              <Link key={app.id} href={app.href} className="relative flex">
                <AppleDockIcon
                  className={cn(
                    active
                      ? "bg-primary text-white shadow-[0_8px_16px_rgba(229,57,53,0.25)] scale-105"
                      : "bg-amber-50/40 text-slate-700 hover:bg-amber-100/50"
                  )}
                  aria-label={app.name}
                >
                  <IconComponent className="w-5 h-5" />
                  
                  {/* Tooltip Label */}
                  <span className="pointer-events-none absolute -top-10 left-1/2 -translate-x-1/2 rounded-full bg-slate-900/90 dark:bg-white/90 text-white dark:text-slate-900 px-3 py-1 text-[9px] font-bold tracking-wider uppercase opacity-0 transition-opacity duration-200 group-hover:opacity-100 shadow-md">
                    {app.name}
                  </span>

                  {/* Active Indicator Pulse Dot */}
                  {active && (
                    <div
                      className="absolute bg-primary rounded-full animate-pulse"
                      style={{
                        bottom: `4px`,
                        left: '50%',
                        transform: 'translateX(-50%)',
                        width: `4px`,
                        height: `4px`,
                      }}
                    />
                  )}

                  {/* Cart badge */}
                  {app.id === "cart" && count > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 grid min-w-4 h-4 px-1 place-items-center rounded-full bg-primary text-[8px] font-black text-white border border-white shadow-md z-30">
                      {count}
                    </span>
                  )}
                </AppleDockIcon>
              </Link>
            );
          })}
        </AppleDock>
      </div>
      )}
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