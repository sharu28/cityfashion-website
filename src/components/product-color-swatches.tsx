"use client";

import { useState } from "react";

import { useProductPageState } from "@/components/product-page-state";
import { type ColorOption, groupColorOptions } from "@/lib/product-colors";

type ProductColorSwatchesProps = {
  options: ColorOption[];
};

function Swatch({ option }: { option: ColorOption }) {
  return (
    <span
      aria-hidden
      className="block h-full w-full rounded-full bg-cover bg-center"
      style={{
        backgroundColor: option.hex ?? "var(--fill)",
        backgroundImage: option.swatch ? `url(${option.swatch})` : undefined,
      }}
    />
  );
}

/**
 * Round colour swatches, for looking only. Tap one to read its name and see its photo above.
 * A buyer orders pieces, not colours, so nothing here is kept or sent with the order.
 */
export function ProductColorSwatches({ options }: ProductColorSwatchesProps) {
  const pageState = useProductPageState();
  const [shown, setShown] = useState<string | null>(null);
  const groups = groupColorOptions(options);

  function show(option: ColorOption) {
    setShown(option.name);
    if (option.image) pageState?.showPhoto(option.image);
  }

  return (
    <div>
      <p className="label text-[var(--text-soft)]">
        {options.length} {options.length === 1 ? "colour" : "colours"}
      </p>

      <p className="mt-1 min-h-5 text-sm font-medium" aria-live="polite">
        {shown ?? "Tap a colour to see it"}
      </p>

      <div className="mt-2 divide-y divide-[var(--line)]">
        {groups.map((group) => (
          <div
            key={group.name || "all"}
            className={group.name ? "grid grid-cols-[5.5rem_minmax(0,1fr)] items-center gap-2 py-1.5" : "py-1.5"}
          >
            {group.name ? <p className="text-xs leading-tight text-[var(--text-soft)]">{group.name}</p> : null}
            <ul className="flex flex-wrap gap-1.5">
              {group.options.map((option) => {
                const hasSwatch = Boolean(option.swatch || option.hex);
                return (
                  <li key={option.name}>
                    <button
                      type="button"
                      onClick={() => show(option)}
                      onPointerEnter={(event) => event.pointerType === "mouse" && setShown(option.name)}
                      onFocus={() => setShown(option.name)}
                      aria-label={`Show ${option.name}`}
                      title={option.name}
                      className={
                        hasSwatch
                          ? "flex h-10 w-10 items-center justify-center rounded-full p-[3px] ring-1 ring-[var(--line)] ring-offset-0 transition-shadow hover:ring-[var(--text-soft)]"
                          : "min-h-9 border border-[var(--line)] px-2.5 text-xs"
                      }
                    >
                      {hasSwatch ? <Swatch option={option} /> : option.name}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
