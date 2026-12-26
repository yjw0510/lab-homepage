import { siteConfig } from "../../../data/site-config";
import type { Dictionary } from "@/app/[lang]/dictionaries";
import { CopyButton } from "@/components/ui/CopyButton";

const { building, buildingKo, address, addressKo } = siteConfig.location;

const maps = {
  ko: { name: "네이버 지도", href: `https://map.naver.com/p/search/${encodeURIComponent(addressKo)}` },
  en: { name: "Google Maps", href: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}` },
};

/** The two ways to reach the lab: the e-mail address, and the room. */
export function ContactInfo({ dict, lang }: { dict: Dictionary; lang: string }) {
  const ko = lang === "ko";
  const map = maps[ko ? "ko" : "en"];

  return (
    <>
      <div>
        {/* The address stays on one line, so on a phone its size follows the width of the window. */}
        <a href={`mailto:${siteConfig.email}`} className="text-section link inline-block max-md:text-[min(6.2vw,1.6875rem)]">
          {siteConfig.email}
        </a>
        <div className="mt-1">
          <CopyButton text={siteConfig.email} label={dict.contact.copyEmail} copiedLabel={dict.contact.copied} />
        </div>
      </div>
      <address className="not-italic">
        <h2 className="text-entry">{dict.site.fullName}</h2>
        <p className="mt-1.5">
          {ko ? `${siteConfig.universityKo} ${buildingKo}` : `${building}, ${siteConfig.university}`}
        </p>
        <p>{siteConfig.departments.map((d) => (ko ? d.nameKo : d.name)).join(", ")}</p>
        <p>{ko ? addressKo : address}</p>
        {/* For a taxi or a parcel in Korea. */}
        {!ko && (
          <p lang="ko">
            {addressKo} {siteConfig.universityKo} {buildingKo}
          </p>
        )}
        <a href={map.href} target="_blank" rel="noopener noreferrer" className="link inline-flex min-h-11 items-center">
          {map.name}
        </a>
      </address>
    </>
  );
}
