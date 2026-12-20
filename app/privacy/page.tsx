import type { Metadata } from "next";
import Link from "next/link";
import LegalLayout from "@/components/site/LegalLayout";
import { CONTACT_EMAIL, LEGAL_ENTITY, LEGAL_UPDATED } from "@/lib/site";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How Orbit handles your data.",
};

export default function PrivacyPage() {
  return (
    <LegalLayout title="Privacy Policy" updated={LEGAL_UPDATED}>
      <p className="rounded-xl border border-line bg-paper-raised p-3 text-xs text-ink-faint">
        This is a general, plain-language template provided for convenience. It is not legal advice.
        Please review and adapt it before relying on it for your business.
      </p>

      <p>
        This policy explains what {LEGAL_ENTITY} (&ldquo;Orbit&rdquo;) collects and how we use it. We aim to
        collect as little as possible.
      </p>

      <h2>1. What we collect</h2>
      <ul>
        <li>
          <strong>Your prompts &amp; conversations.</strong> What you type into Orbit. By default these are
          stored only in your browser on your device. If you sign in, they can also sync to our database so
          you can access them across devices.
        </li>
        <li>
          <strong>Account info (optional).</strong> If you sign in with Google, we receive your name, email,
          and profile image to identify your account.
        </li>
        <li>
          <strong>Waitlist email (optional).</strong> If you join a waitlist, we keep the email you submit.
        </li>
        <li>
          <strong>Basic usage data.</strong> Limited technical data such as your IP address (used for rate
          limiting and preventing abuse) and privacy-friendly analytics about page visits.
        </li>
      </ul>

      <h2>2. How we use it</h2>
      <ul>
        <li>to provide and operate the Service and save your conversations;</li>
        <li>to prevent abuse, enforce limits, and keep Orbit reliable and secure;</li>
        <li>to understand overall usage and improve the product;</li>
        <li>to contact you about a waitlist you joined, if applicable.</li>
      </ul>

      <h2>3. Where your prompts go</h2>
      <p>
        To generate answers and images, Orbit sends your prompts to third-party providers that run the AI
        models, perform web search, and create images, and we rely on hosting and analytics providers. These
        providers process the data needed to return a result, under their own privacy terms. We don&apos;t
        control their practices, so review their policies if that matters to you.
      </p>

      <h2>4. Storage, sync &amp; hosting</h2>
      <p>
        Conversations and generated images are stored in your browser by default. If you&apos;re signed in and
        cloud sync is enabled, conversations are also stored in our hosted database so they&apos;re available
        across your devices. The site and app are hosted on a cloud platform; data may be processed on servers
        located in other countries.
      </p>

      <h2>5. Cookies</h2>
      <p>
        If you sign in, we use a secure session cookie to keep you logged in. We use only minimal, privacy-
        friendly analytics and do not use advertising trackers.
      </p>

      <h2>6. Sharing</h2>
      <p>
        We do <strong>not</strong> sell your personal data. We share data only with the service providers
        described above that are needed to run Orbit, and where required by law.
      </p>

      <h2>7. Keeping &amp; deleting your data</h2>
      <ul>
        <li>You can delete any conversation in the app at any time; deleting also removes its synced copy.</li>
        <li>Conversations and images kept only in your browser are cleared when you clear your browser data.</li>
        <li>
          To delete your account data, contact us{CONTACT_EMAIL ? <> at <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a></> : null} and we&apos;ll remove it.
        </li>
      </ul>

      <h2>8. Security</h2>
      <p>
        We take reasonable measures to protect your data — for example, provider API keys stay on our servers
        and are never exposed to your browser. No method of transmission or storage is 100% secure, so we
        can&apos;t guarantee absolute security.
      </p>

      <h2>9. Children</h2>
      <p>
        Orbit isn&apos;t directed to children under 13, and we don&apos;t knowingly collect their data. If you
        believe a child has provided us data, contact us and we&apos;ll remove it.
      </p>

      <h2>10. Changes</h2>
      <p>
        We may update this policy; we&apos;ll change the date above and highlight significant changes where
        practical.
      </p>

      <h2>11. Contact</h2>
      <p>
        {CONTACT_EMAIL ? (
          <>
            Questions about privacy? Email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
          </>
        ) : (
          <>Questions about privacy? A contact email will be published here soon.</>
        )}{" "}
        See also our <Link href="/terms">Terms of Service</Link>.
      </p>
    </LegalLayout>
  );
}
