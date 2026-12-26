import dynamic from "next/dynamic";
import { withBasePath } from "@/lib/basePath";
import "./generated/palette.css";

type Lang = "ko" | "en";

interface Layer {
  viewBox: string;
  /** SVG markup in which {0}, {1}, … stand for the labels. */
  markup: string;
  labels: Record<Lang, string[]>;
}

interface Layout {
  render: { light: string; dark: string };
  under?: Layer;
  over: Layer;
}

export interface FigureArt {
  alt: Record<Lang, string>;
  /** Lettered for 544px. */
  wide: Layout;
  /** Lettered for 342px. */
  narrow: Layout;
}

const FILL = "absolute inset-0 h-full w-full";

function Overlay({ layer, lang }: { layer: Layer; lang: Lang }) {
  const markup = layer.markup.replace(/\{(\d+)\}/g, (_, i) => layer.labels[lang][Number(i)]);
  return <svg viewBox={layer.viewBox} className={FILL} dangerouslySetInnerHTML={{ __html: markup }} />;
}

function Plate({ layout, lang, className }: { layout: Layout; lang: Lang; className: string }) {
  const { light, dark } = layout.render;
  // Both layouts and both themes are in the markup and CSS shows one, so the right one is there
  // before hydration. A lazy image that is not displayed is not fetched.
  const render = (src: string, theme: string) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={withBasePath(src)} alt="" loading="lazy" decoding="async" className={`${FILL} ${theme}`} />
  );
  return (
    <div className={className}>
      {layout.under && <Overlay layer={layout.under} lang={lang} />}
      {render(light, light === dark ? "" : "dark:hidden")}
      {light !== dark && render(dark, "hidden dark:block")}
      <Overlay layer={layout.over} lang={lang} />
    </div>
  );
}

const drawn = ({ default: art }: { default: FigureArt }) =>
  function Drawing({ lang }: { lang: Lang }) {
    return (
      <div role="img" aria-label={art.alt[lang]}>
        {/* At 448px the smallest lettering of the wide layout is still above 9px. */}
        <Plate layout={art.wide} lang={lang} className="hidden @md:block" />
        <Plate layout={art.narrow} lang={lang} className="@md:hidden" />
      </div>
    );
  };

// The four drawings are some 900 KB of markup, so each is its own chunk and does not hold up the
// hydration of the page it is on.
const DRAWINGS = {
  dft: dynamic(() => import("./generated/dft").then(drawn)),
  mlff: dynamic(() => import("./generated/mlff").then(drawn)),
  allatom: dynamic(() => import("./generated/allatom").then(drawn)),
  meso: dynamic(() => import("./generated/meso").then(drawn)),
};

/** The figure of one length scale. It fills its column up to 544px, the width it is drawn for. */
export function ScaleFigure({ id, lang }: { id: keyof typeof DRAWINGS; lang: string }) {
  const Drawing = DRAWINGS[id];
  return (
    <div className="scale-figure @container relative aspect-[16/10] w-full max-w-[34rem]">
      <Drawing lang={lang === "en" ? "en" : "ko"} />
    </div>
  );
}
