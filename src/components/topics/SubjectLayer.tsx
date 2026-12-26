import { Fragment, type CSSProperties } from "react";
import { withBasePath } from "@/lib/basePath";
import { AB_INITIO_LABEL } from "@/lib/topics";
import { TopicPicture } from "./TopicPicture";

/** The part of a picture that a flat layer shows: how high up it lies, and how wide the picture is drawn.
 *  A picture of one object is enlarged until the object fills the layer. */
const VIEW: Record<string, { y: number; width?: string }> = {
  "self-assembly": { y: 50 },
  depletion: { y: 66 },
  hydrogel: { y: 45 },
  percolation: { y: 40 },
  glass: { y: 45 },
  "aqueous-solution": { y: 60, width: "260%" },
  "reaction-mlff": { y: 72, width: "140%" },
  [AB_INITIO_LABEL]: { y: 23, width: "max(130%, 11rem)" },
};

const viewOf = (id: string): CSSProperties => {
  const { y, width = "100%" } = VIEW[id] ?? { y: 50 };
  return { width, objectPosition: `50% ${y}%` };
};

/** A subject of the lab: its name on the left, its picture out to the right edge. The parent is a link or
 *  a button with the class `layer`. */
export function SubjectLayer({ id, name, nameClass = "link" }: { id: string; name: string; nameClass?: string }) {
  return (
    <>
      <span className="pr-3 text-[1.0625rem] leading-[1.35] font-[600] text-foreground">
        <span className={nameClass}>
          {/* A long name may break after its hyphen, in every browser at the same place. */}
          {name.split(/(?<=-)/).map((part, i) => (
            <Fragment key={i}>
              {i > 0 && <wbr />}
              {part}
            </Fragment>
          ))}
        </span>
      </span>
      <span className="layer-picture" aria-hidden="true">
        {id === AB_INITIO_LABEL ? (
          <AbInitioPicture />
        ) : (
          <TopicPicture id={id} sizes="(min-width: 1024px) 60vw, 100vw" eager style={viewOf(id)} />
        )}
      </span>
    </>
  );
}

/** A method, not a topic. Its picture is the electron density in the overview of the methods. The ground
 *  painted in it is taken away by blending. */
function AbInitioPicture() {
  return (["light", "dark"] as const).map((mode) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      key={mode}
      src={withBasePath(`/lesson/overview/dft-${mode}-720.avif`)}
      alt=""
      loading="lazy"
      decoding="async"
      style={viewOf(AB_INITIO_LABEL)}
      className={mode === "light" ? "mix-blend-darken dark:hidden" : "mix-blend-lighten not-dark:hidden"}
    />
  ));
}
