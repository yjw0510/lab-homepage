export interface RecordEntry {
  /** Degree, position or prize. */
  name: string;
  /** Printed after the name. */
  period?: string;
  /** Institution, department, advisor: one line each. */
  lines: string[];
}

/** One part of the record of a person under its heading. */
export function RecordList({ title, entries }: { title: string; entries: RecordEntry[] }) {
  return (
    <section className="text-body text-foreground">
      <h3 className="text-entry">{title}</h3>
      <ul className="mt-2 space-y-2.5">
        {entries.map(({ name, period, lines }) => (
          <li key={name} className="leading-[1.6]">
            <span className="font-[600]">{name}</span>
            {period && (
              <>
                , <span className="whitespace-nowrap">{period}</span>
              </>
            )}
            {lines.map((line) => (
              <span key={line} className="block">
                {line}
              </span>
            ))}
          </li>
        ))}
      </ul>
    </section>
  );
}
