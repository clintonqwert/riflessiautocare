"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { buttonClasses } from "@/components/ui/button";
import { PRIMARY_CTA, SECONDARY_CTA } from "@/lib/content/navigation";

/**
 * Mobile-only persistent booking bar: book, or look at the prices first.
 *
 * It stands in for the homepage hero's own two buttons on phones, so that the
 * first screen has room for the car.
 *
 * The body carries matching bottom padding on small screens (layout.tsx) so
 * content and footer are never hidden behind it.
 *
 * It hides on the page it points at. On a phone the bar is a permanent strip
 * across the bottom of the booking form itself, and every tap on it is a
 * no-op navigation to the current route — it costs the form its most valuable
 * screen space to offer the visitor something they are already doing. For the
 * same reason the pricing button goes on the pricing page, and booking takes
 * the whole row.
 */
export function StickyBookBar() {
  const pathname = usePathname();
  if (pathname === PRIMARY_CTA.href) return null;

  return (
    <nav aria-label="Quick booking" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/85 px-[20px] pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-md md:hidden sideways:pt-2 sideways:pb-[max(0.5rem,env(safe-area-inset-bottom))]">
      <div className="flex gap-[10px]">
        <Link
          href={PRIMARY_CTA.href}
          className={buttonClasses({ size: "compact", className: "flex-auto" })}
        >
          {PRIMARY_CTA.label}
        </Link>
        {pathname !== SECONDARY_CTA.href && (
          <Link
            href={SECONDARY_CTA.href}
            className={buttonClasses({
              variant: "secondary",
              size: "compact",
              className: "flex-auto",
            })}
          >
            {SECONDARY_CTA.label}
          </Link>
        )}
      </div>
    </nav>
  );
}
