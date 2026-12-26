import { withBasePath } from "@/lib/basePath";
import { cn } from "@/lib/utils";

const WIDTHS = [640, 1200, 2400];
/** Pictures lit by a source of their own, with one version for each theme. The others are transparent
 *  and lie on both grounds. */
const THEMED = new Set(["future"]);

export const topicPicturePath = (id: string, width: number, dark: boolean) =>
  withBasePath(`/topics/${id}${THEMED.has(id) ? (dark ? "-dark" : "-light") : ""}-${width}.avif`);

/** The picture of a topic, 16:10. Its subject stays whole in the middle square. */
export function TopicPicture({ className, eager, ...rest }: PictureProps) {
  if (!THEMED.has(rest.id)) return <Picture {...rest} eager={eager} className={className} dark={false} />;
  // Lazy, so that the hidden one is not downloaded.
  return (
    <>
      <Picture {...rest} className={cn(className, "dark:hidden")} dark={false} />
      <Picture {...rest} className={cn(className, "not-dark:hidden")} dark />
    </>
  );
}

interface PictureProps {
  id: string;
  /** Rendered width, as in the `sizes` attribute. */
  sizes: string;
  alt?: string;
  eager?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

function Picture({
  id,
  sizes,
  alt = "",
  eager = false,
  className,
  style,
  dark,
}: PictureProps & { dark: boolean }) {
  const at = (width: number) => topicPicturePath(id, width, dark);
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={at(1200)}
      srcSet={WIDTHS.map((width) => `${at(width)} ${width}w`).join(", ")}
      sizes={sizes}
      width={2400}
      height={1500}
      alt={alt}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      className={className}
      style={style}
    />
  );
}
