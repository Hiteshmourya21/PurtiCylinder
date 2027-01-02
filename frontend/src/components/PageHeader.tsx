import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { HowToUse } from "@/components/HowToUse";
import type { Tutorial } from "@/constant/tutorials";
import { cn } from "@/lib/utils";

export function PageHeader({
  title,
  description,
  actions,
  inline = false,
  back,
  help,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  // A section heading inside a page, without the full-width band.
  inline?: boolean;
  // The list this page belongs to.
  back?: { href: string; label: string };
  // Shows a How to use button beside the title.
  help?: Tutorial;
}) {
  const Heading = inline ? "h2" : "h1";
  return (
    <div
      className={cn(
        "flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between",
        // Cancels the padding of AppShell's <main>, so it must match it.
        !inline && "-mx-4 -mt-4 border-b bg-card px-4 py-4 sm:-mx-6 sm:-mt-6 sm:px-6 sm:py-5",
      )}
    >
      <div className="min-w-0 max-sm:w-full">
        {back && (
          <Link
            href={back.href}
            className="tap inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> {back.label}
          </Link>
        )}
        <div className="flex items-center justify-between gap-2 sm:justify-start">
          <Heading className="min-w-0 text-xl font-bold tracking-tight sm:text-2xl">{title}</Heading>
          {help && <HowToUse tutorial={help} />}
        </div>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
