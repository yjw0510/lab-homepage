/** One line where it fits, and broken only where it is wider than the column, as with enlarged text.
 *  The underline of a link does not reach into an inline block, so the block takes a copy of it. */
export const FITTED = "inline-block max-w-full [text-decoration:inherit]";

/**
 * Keeps hyphenated compounds (PLGA-PEG-PLGA, Fe-3wt%Si, first-principles) on one line.
 * Balanced title wrapping otherwise breaks them at the hyphen. The text itself is unchanged.
 */
export function keepCompounds(title: string) {
  return title
    // \u2013 is the en dash of "polymer\u2013particle".
    .split(/(\S*[-\u2013]\S*)/)
    .map((part, i) =>
      i % 2 === 1 ? (
        <span key={i} className={FITTED}>
          {part}
        </span>
      ) : (
        part
      ),
    );
}
