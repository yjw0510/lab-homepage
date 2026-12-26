import { siteConfig } from "../../../data/site-config";

/** The lab's name, in the masthead and on the 404 page. */
export function Wordmark() {
  return (
    <span className="type-title relative top-px text-[1.5rem] leading-none text-foreground">{siteConfig.name}</span>
  );
}
