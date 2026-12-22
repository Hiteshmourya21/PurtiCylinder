"use client";

import { useRef, useState, type ReactNode, type TouchEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { isInNativeShell } from "@/utils/nativeBridge";

const REFRESH_AT = 64;
const FARTHEST = 88;
// Long enough to be seen, and never endless on a weak signal.
const SHORTEST_MS = 600;
const LONGEST_MS = 10_000;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Maps move under the finger, and a list with its own scrolling has its own top. */
function movesByItself(target: Element, page: Element): boolean {
  for (let element: Element | null = target; element && element !== page; element = element.parentElement) {
    if (element.matches(".leaflet-container, input, textarea")) return true;
    if (element.scrollHeight > element.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(element).overflowY)) {
      return true;
    }
  }
  return false;
}

/**
 * Pull down at the top to load the page's data again. For the Android app only:
 * phone browsers have this built in, a WebView doesn't. The page itself is not
 * loaded again, so nothing typed is lost.
 */
export function PullToRefresh({ className, children }: { className?: string; children: ReactNode }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [isRefreshing, setIsRefreshing] = useState(false);
  const spinner = useRef<HTMLDivElement>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const pulled = useRef(0);

  function pullTo(distance: number, settle = false) {
    pulled.current = distance;
    const element = spinner.current;
    if (!element) return;
    element.style.transition = settle ? "transform 200ms, opacity 200ms" : "none";
    element.style.opacity = String(Math.min(1, distance / REFRESH_AT));
    element.style.transform = `translateY(${distance - 40}px) rotate(${distance * 3}deg)`;
  }

  function handleStart(event: TouchEvent<HTMLDivElement>) {
    start.current = null;
    const target = event.target as Element;
    if (!isInNativeShell() || isRefreshing || window.scrollY > 0 || event.touches.length > 1) return;
    // A dialog is inside this in React, but not on the page.
    if (!event.currentTarget.contains(target) || movesByItself(target, event.currentTarget)) return;
    start.current = { x: event.touches[0].clientX, y: event.touches[0].clientY };
  }

  function handleMove(event: TouchEvent) {
    if (!start.current) return;
    const down = event.touches[0].clientY - start.current.y;
    const aside = Math.abs(event.touches[0].clientX - start.current.x);
    if (window.scrollY > 0 || event.touches.length > 1 || (pulled.current === 0 && aside > Math.abs(down))) {
      start.current = null;
      pullTo(0, true);
      return;
    }
    pullTo(Math.min(FARTHEST, Math.max(0, down - 10) * 0.5));
  }

  async function handleEnd() {
    if (!start.current) return;
    start.current = null;
    if (pulled.current < REFRESH_AT) return pullTo(0, true);
    pullTo(REFRESH_AT, true);
    setIsRefreshing(true);
    await Promise.all([
      Promise.race([queryClient.refetchQueries({ type: "active" }), wait(LONGEST_MS)]),
      wait(SHORTEST_MS),
    ]);
    setIsRefreshing(false);
    pullTo(0, true);
  }

  function handleCancel() {
    start.current = null;
    pullTo(0, true);
  }

  return (
    <div
      className={className}
      onTouchStart={handleStart}
      onTouchMove={handleMove}
      onTouchEnd={handleEnd}
      onTouchCancel={handleCancel}
    >
      {children}
      <div
        ref={spinner}
        style={{ opacity: 0 }}
        className="pointer-events-none fixed top-14 left-1/2 z-20 -ml-5 grid size-10 place-items-center rounded-full border bg-card text-primary shadow-md"
      >
        <RefreshCw aria-hidden className={cn("size-5", isRefreshing && "animate-spin")} />
      </div>
      <p role="status" className="sr-only">
        {isRefreshing && t("Refreshing…")}
      </p>
    </div>
  );
}
