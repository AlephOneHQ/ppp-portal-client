import type { Metadata } from "next";
import { LegalPage, ContactBlock } from "@/components/shared/legal-page";

export const metadata: Metadata = {
  title: "Privacy Policy | OYNTCDA",
  description: "How the OYNTCDA Partnership Portal collects, uses and protects your information.",
};

export default function PrivacyPolicyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      lastUpdated="16 December 2026"
      intro={
        <p>
          This policy explains how the Oyo State New Towns and Cities Development Authority (&quot;OYNTCDA&quot;,
          &quot;we&quot;, &quot;us&quot;) collects, uses and protects personal information on this portal. The
          portal lets businesses register as partners, express interest in development projects, submit
          proposals and sign agreements with OYNTCDA.
        </p>
      }
    >
      <section>
        <h2>1. Information we collect</h2>
        <p>When you register or use the portal, we may collect:</p>
        <ul>
          <li>Account details: your email address and password (stored only in encrypted form).</li>
          <li>
            Business details: business name, country of incorporation, CAC registration number, business type
            and business address.
          </li>
          <li>Contact details: the contact person&apos;s name and phone number.</li>
          <li>
            Submissions: Expressions of Interest, proposals and the documents you upload with them, such as
            interest letters, company profiles, client references, bank statements, proof of funds,
            consortium agreements and plans.
          </li>
          <li>Agreements: details and signatures you provide when signing documents on the portal.</li>
          <li>
            Technical information: sign-in records (time, IP address and browser type) and cookies needed to
            keep you signed in.
          </li>
        </ul>
      </section>

      <section>
        <h2>2. How we use your information</h2>
        <ul>
          <li>To create and secure your account and sign you in.</li>
          <li>To review and process Expressions of Interest, proposals and agreements.</li>
          <li>To contact you about your submissions, by email, SMS or phone.</li>
          <li>To protect the portal against misuse, including limiting repeated failed sign-in attempts.</li>
          <li>To keep the records OYNTCDA needs for audit, accountability and legal obligations.</li>
        </ul>
        <p>We do not sell your information or use it for advertising.</p>
      </section>

      <section>
        <h2>3. Who we share it with</h2>
        <ul>
          <li>Authorised OYNTCDA staff who evaluate submissions and manage partnerships.</li>
          <li>
            Service providers that run the portal for us, such as hosting, file storage, email and SMS
            delivery. They may only use your information to provide those services.
          </li>
          <li>Government bodies, regulators or courts where the law requires us to.</li>
        </ul>
      </section>

      <section>
        <h2>4. Cookies</h2>
        <p>
          We use essential cookies to keep you signed in and to sign you out after a period of inactivity. We do
          not use advertising or tracking cookies. If you block cookies, you will not be able to sign in.
        </p>
      </section>

      <section>
        <h2>5. How long we keep it</h2>
        <p>
          We keep account and submission records for as long as your account is active and afterwards for as
          long as needed for public records, audit and legal purposes. Information we no longer need is deleted
          or anonymised.
        </p>
      </section>

      <section>
        <h2>6. Security</h2>
        <p>
          Information is sent over encrypted connections, passwords are stored in hashed form, and access to
          submissions is limited to authorised staff. No system is completely secure, so please keep your
          password private and tell us straight away if you think your account has been misused.
        </p>
      </section>

      <section>
        <h2>7. Your rights</h2>
        <p>
          Under the Nigeria Data Protection Act 2023 you can ask to access the personal information we hold
          about you, correct it, or have it deleted where we are not required to keep it. You can also object to
          or ask us to restrict certain uses, and you can complain to the Nigeria Data Protection Commission.
          To make a request, contact us using the details below.
        </p>
      </section>

      <section>
        <h2>8. Changes to this policy</h2>
        <p>
          We may update this policy from time to time. The date at the top shows when it was last changed.
        </p>
      </section>

      <section>
        <h2>9. Contact us</h2>
        <ContactBlock />
      </section>
    </LegalPage>
  );
}
