import { APP_NAME, FOOTER, TAGLINE } from "../lib/copy";
import { date } from "../lib/format";
import { DatabaseIcon } from "./Icons";

/** BlurText-style one-time entrance for the app name (the page's one hero animation). */
function BlurText({ text }: { text: string }) {
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {text.split(" ").map((w, i) => (
          <span key={i} className="animate-blur-in inline-block" style={{ animationDelay: `${i * 60}ms` }}>
            {w}
            {i < text.split(" ").length - 1 ? " " : ""}
          </span>
        ))}
      </span>
    </>
  );
}

export function Header({ asOf }: { asOf: string | null }) {
  const updated = asOf ? date(asOf) : "—";
  return (
    <header className="py-10 text-center sm:py-12 sm:text-left">
      <h1 className="text-title font-bold text-ink sm:text-display">
        <BlurText text={APP_NAME} />
      </h1>
      <p className="mx-auto mt-2 max-w-[56ch] text-callout text-ink-2 sm:mx-0">{TAGLINE}</p>
      <p className="mt-3 inline-flex items-center gap-1.5 text-caption text-ink-2">
        <DatabaseIcon className="size-3.5" />
        <span>
          Data:{" "}
          <a
            href="https://www.usaspending.gov"
            target="_blank"
            rel="noopener noreferrer"
            className="text-accent-text underline-offset-2 hover:underline max-sm:inline-flex max-sm:min-h-11 max-sm:items-center dark:text-ink dark:underline dark:decoration-accent-text"
          >
            USAspending.gov<span className="sr-only"> (opens in new tab)</span>
          </a>
          {asOf && updated !== "—" ? ` · updated ${updated}` : " · contracts only"}
        </span>
      </p>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="mt-12 space-y-1 border-t border-divider py-10 text-center text-caption text-ink-2 sm:text-left">
      <p>{FOOTER}</p>
      <p>
        Source:{" "}
        <a
          href="https://www.usaspending.gov"
          target="_blank"
          rel="noopener noreferrer"
          className="text-accent-text underline-offset-2 hover:underline max-sm:inline-flex max-sm:min-h-11 max-sm:items-center"
        >
          USAspending.gov<span className="sr-only"> (opens in new tab)</span>
        </a>
      </p>
    </footer>
  );
}
