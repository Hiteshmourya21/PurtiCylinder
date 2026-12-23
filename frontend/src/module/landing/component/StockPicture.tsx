import { STOCK } from "../constant/landing";
import { Cylinder } from "./Cylinder";

type Translate = (source: string, params?: Record<string, string | number>) => string;

/** Made-up stock of one godown: each size with its full and empty cylinders. */
export function StockPicture({ t }: { t: Translate }) {
  return (
    <div aria-hidden className="grid grid-cols-4 gap-2 sm:gap-5">
      {STOCK.map(({ size, full, empty }) => (
        <div key={size} className="flex flex-col">
          <Cylinder size={size} className="h-32 w-full sm:h-52" />
          <p className="mt-2 text-center text-sm font-semibold sm:text-base">{size} kg</p>
          <div className="mt-2 flex h-2.5 overflow-hidden rounded-full bg-white/20">
            <div className="bg-[#2fb27c]" style={{ width: `${(full / (full + empty)) * 100}%` }} />
          </div>
          <p className="mt-2 text-xs leading-relaxed tabular-nums sm:text-sm">
            <span className="block">{t("{{count}} full", { count: full })}</span>
            <span className="block text-sidebar-foreground/75">{t("{{count}} empty", { count: empty })}</span>
          </p>
        </div>
      ))}
    </div>
  );
}
