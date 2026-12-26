/** The title of a content page. Its content follows at once. */
export function PageHeader({ title }: { title: string }) {
  return <h1 className="text-page text-foreground">{title}</h1>;
}
