"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

/** Slug of the paper that is being opened from the list. */
let opening: string | null = null;

export function openFromList(slug: string) {
  opening = slug;
}

/** Goes back to the list the reader came from, with its filter and scroll position. A reader who
 *  came from anywhere else gets the whole list. */
export function BackToList({ slug, href, label }: { slug: string; href: string; label: string }) {
  const router = useRouter();

  // The mark stays with this entry of the browser history, also after a reload. The same paper
  // opened from another page is another entry, and going back from there would miss the list.
  useEffect(() => {
    if (opening === slug) {
      window.history.replaceState({ ...window.history.state, fromList: true }, "");
    }
    opening = null;
  }, [slug]);

  return (
    <Link
      href={href}
      onNavigate={(event) => {
        if (!window.history.state?.fromList) return;
        event.preventDefault();
        router.back();
      }}
      className="link inline-flex min-h-12 items-center text-body text-foreground"
    >
      {label}
    </Link>
  );
}
