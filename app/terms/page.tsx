import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, ContactBlock } from "@/components/shared/legal-page";

export const metadata: Metadata = {
  title: "Terms of Use | OYNTCDA",
  description: "Terms for using the OYNTCDA Partnership Portal.",
};

export default function TermsOfUsePage() {
  return (
    <LegalPage
      title="Terms of Use"
      lastUpdated="16 December 2026"
      intro={
        <p>
          These terms apply to everyone who uses this portal, which is run by the Oyo State New Towns and Cities
          Development Authority (&quot;OYNTCDA&quot;). By creating an account or using the portal, you agree to
          them.
        </p>
      }
    >
      <section>
        <h2>1. What the portal is for</h2>
        <p>
          The portal publishes development projects and lets businesses register as partners, submit
          Expressions of Interest and proposals, and sign agreements with OYNTCDA. Publishing a project or
          receiving a submission does not oblige OYNTCDA to award any contract.
        </p>
      </section>

      <section>
        <h2>2. Your account</h2>
        <ul>
          <li>You must give accurate, complete and current information, and keep it up to date.</li>
          <li>You must be authorised to act for the business you register.</li>
          <li>
            Keep your password private. You are responsible for everything done through your account. Tell us
            straight away if you suspect unauthorised use.
          </li>
          <li>We may suspend or close accounts that break these terms.</li>
        </ul>
      </section>

      <section>
        <h2>3. Submissions and documents</h2>
        <ul>
          <li>
            Everything you submit, including uploaded documents, must be genuine, accurate and yours to share.
            False or misleading submissions may be rejected and may lead to disqualification.
          </li>
          <li>
            You allow OYNTCDA to store, review and share your submissions with authorised staff and advisers to
            evaluate them and manage the resulting partnership.
          </li>
          <li>Do not upload files that contain viruses or other harmful code.</li>
        </ul>
      </section>

      <section>
        <h2>4. Electronic signatures</h2>
        <p>
          Agreements signed on the portal are signed electronically. By signing, you confirm that you are
          authorised to sign and that you intend to be bound by the document.
        </p>
      </section>

      <section>
        <h2>5. Acceptable use</h2>
        <p>You must not:</p>
        <ul>
          <li>Try to access accounts, data or parts of the portal you are not authorised to use.</li>
          <li>Interfere with the portal&apos;s operation or security, or overload it.</li>
          <li>Use the portal for any unlawful purpose.</li>
        </ul>
      </section>

      <section>
        <h2>6. Project information</h2>
        <p>
          We try to keep project information accurate, but details may change. The official terms of any
          project are those in the final documents issued by OYNTCDA.
        </p>
      </section>

      <section>
        <h2>7. Availability and liability</h2>
        <p>
          We aim to keep the portal available but cannot guarantee it will always be uninterrupted or
          error-free, and we may update or suspend it for maintenance. To the extent the law allows, OYNTCDA is
          not liable for losses arising from use of, or inability to use, the portal.
        </p>
      </section>

      <section>
        <h2>8. Privacy</h2>
        <p>
          Our <Link href="/privacy">Privacy Policy</Link> explains how we handle your information.
        </p>
      </section>

      <section>
        <h2>9. Changes and governing law</h2>
        <p>
          We may change these terms; the date at the top shows the latest version. These terms are governed by
          the laws of the Federal Republic of Nigeria and Oyo State.
        </p>
      </section>

      <section>
        <h2>10. Contact us</h2>
        <ContactBlock />
      </section>
    </LegalPage>
  );
}
