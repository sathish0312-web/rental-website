import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";

type CustomerHighlight = {
  title: string;
  description: string;
};

export function CustomerAuthLayout({
  eyebrow,
  storyTitle,
  storyDescription,
  highlights,
  journeyTitle,
  steps,
  visualLabel,
  children,
}: {
  eyebrow: string;
  storyTitle: string;
  storyDescription: string;
  highlights: CustomerHighlight[];
  journeyTitle: string;
  steps: string[];
  visualLabel: string;
  children: ReactNode;
}) {
  return (
    <main className="customer-auth page-shell customer-page-enter">
      <section className="customer-auth__story">
        <div className="customer-auth__story-glow" aria-hidden="true" />
        <p className="customer-auth__eyebrow">{eyebrow}</p>
        <h1 className="customer-auth__story-title">{storyTitle}</h1>
        <p className="customer-auth__story-description">{storyDescription}</p>

        <ul className="customer-auth__highlights customer-stagger">
          {highlights.map((highlight, index) => (
            <li className="customer-auth__highlight" key={highlight.title}>
              <span className="customer-auth__highlight-mark" aria-hidden="true">
                {index === 0 ? "✓" : index === 1 ? "↗" : "◷"}
              </span>
              <span>
                <strong>{highlight.title}</strong>
                <small>{highlight.description}</small>
              </span>
            </li>
          ))}
        </ul>

        <div className="customer-auth__visual" aria-hidden="true">
          <div className="customer-auth__visual-orbit customer-auth__visual-orbit--one" />
          <div className="customer-auth__visual-orbit customer-auth__visual-orbit--two" />
          <div className="customer-auth__visual-items">
            {["🚘", "📷", "🛠️", "🪔"].map((item, index) => (
              <span
                className={`customer-auth__visual-item customer-auth__visual-item--${index + 1}`}
                key={item}
              >
                {item}
              </span>
            ))}
          </div>
          <div className="customer-auth__visual-label">
            <span className="customer-auth__visual-check">✓</span>
            <span>{visualLabel}</span>
            <span className="customer-auth__visual-arrow">↗</span>
          </div>
        </div>

        <div className="customer-auth__journey">
          <p>{journeyTitle}</p>
          <ol>
            {steps.map((step, index) => (
              <li key={step}>
                <span>{String(index + 1).padStart(2, "0")}</span>
                {step}
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="customer-auth__panel">
        <Link href="/" className="customer-auth__brand">
          Rent Bee
        </Link>
        {children}
      </section>
    </main>
  );
}
