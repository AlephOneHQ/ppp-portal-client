import type { Metadata } from "next";
import { LegalPage, ContactBlock } from "@/components/shared/legal-page";

export const metadata: Metadata = {
  title: "Accessibility | OYNTCDA",
  description: "Accessibility statement for the OYNTCDA Partnership Portal.",
};

export default function AccessibilityPage() {
  return (
    <LegalPage
      title="Accessibility Statement"
      lastUpdated="16 December 2026"
      intro={
        <p>
          OYNTCDA wants everyone, including people with disabilities, to be able to use this portal to find
          projects, register as a partner and make submissions.
        </p>
      }
    >
      <section>
        <h2>1. Our goal</h2>
        <p>
          We aim to meet the Web Content Accessibility Guidelines (WCAG) 2.1 at level AA, and we work on
          accessibility as we develop the portal.
        </p>
      </section>

      <section>
        <h2>2. What you should be able to do</h2>
        <ul>
          <li>Zoom the page up to 200% without losing content.</li>
          <li>Use the portal on a phone, tablet or computer.</li>
          <li>Move through pages and forms using a keyboard.</li>
          <li>Use a screen reader on most pages and forms.</li>
          <li>Read error messages that say which form field needs attention and why.</li>
        </ul>
      </section>

      <section>
        <h2>3. Known limitations</h2>
        <ul>
          <li>
            Some uploaded documents, such as scanned PDFs submitted by partners or project files, may not be
            readable by screen readers.
          </li>
          <li>Map and plan previews may be hard to use without sight or a mouse.</li>
          <li>Some images may not yet have complete text descriptions.</li>
        </ul>
        <p>If any of these stop you from completing a task, contact us and we will help another way.</p>
      </section>

      <section>
        <h2>4. Feedback and help</h2>
        <p>
          If you have difficulty using the portal or need information in a different format, please contact
          us. Tell us the page and what you were trying to do, and we will respond as soon as we can.
        </p>
        <ContactBlock />
      </section>
    </LegalPage>
  );
}
