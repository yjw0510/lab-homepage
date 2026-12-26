/** A date without a time is midnight UTC, so it is also printed in UTC. In the zone of the machine it
 *  would fall on the day before anywhere west of Greenwich. */
export function formatDate(dateString: string, lang?: string): string {
  return new Date(dateString).toLocaleDateString(
    lang === "ko" ? "ko-KR" : "en-US",
    {
      year: "numeric",
      month: "long",
      day: "numeric",
      timeZone: "UTC",
    }
  );
}

export function cn(...classes: (string | undefined | false)[]): string {
  return classes.filter(Boolean).join(" ");
}

/** Periods in data/ are written with en dashes, which visible copy does not use. */
export function plainDashes(s: string): string {
  return s.replace(/[\u2013\u2014]/g, "-");
}
