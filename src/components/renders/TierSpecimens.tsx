"use client";

import { SpecimenPlate } from "@/components/renders/SpecimenPlate";
import { specimensByTier, type SpecimenTier } from "@/lib/renderSpecimens";

/**
 * The two systems this tier was actually run on, as plate plus name.
 *
 * Playback is left to each plate's own visibility: a pointer-driven "active plate" made the
 * second specimen unreachable for keyboard and touch readers, and on a phone it played the
 * loop on whichever plate had scrolled off screen. Each plate carries its own transport, so
 * stopping one to read its figcaption leaves the other running.
 */
export function TierSpecimens({
  tier,
  lang,
}: {
  tier: SpecimenTier;
  lang: string;
}) {
  const specimens = specimensByTier(tier);
  const ko = lang === "ko";
  if (specimens.length === 0) return null;

  return (
    <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2">
      {specimens.map((specimen, i) => (
        <figure key={specimen.slug}>
          <SpecimenPlate
            specimen={specimen}
            play
            priority={i === 0}
            controls={{
              play: ko ? "애니메이션 재생" : "Play animation",
              pause: ko ? "애니메이션 멈춤" : "Pause animation",
            }}
            className="aspect-square w-full mix-blend-darken dark:mix-blend-lighten"
          />
          <figcaption className="mt-3 break-keep text-[17px] text-foreground">
            {ko ? specimen.name.ko : specimen.name.en}
          </figcaption>
        </figure>
      ))}
    </div>
  );
}
