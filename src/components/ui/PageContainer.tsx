/** Page column. The gutter sits on the clamped element: on a wrapper outside it, `mx-auto` absorbs
 *  the gutter and the column measures 1152px instead of the 1088 the masthead and footer use. */
export function PageContainer({
  className = "pt-8 md:pt-10",
  children,
}: {
  /** Vertical rhythm. Replaces the page default. The space above the footer is the footer's. */
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`mx-auto max-w-6xl px-6 sm:px-8 ${className}`}>{children}</div>
  );
}
