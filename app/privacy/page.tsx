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
          <strong>Your prompts &amp; conversations.</strong> What you type into Orbit and the replies you get. If
          you&apos;re signed out, we don&apos;t save your chats: they disappear when you close or reload the
          page. If you sign in, they&apos;re saved in your browser and, when cloud sync is on, in our database
          so you can open them on your other devices.
        </li>
        <li>
          <strong>Account info (optional).</strong> If you sign in with Google, we receive your name, email,
          and profile image. These are kept in your sign-in cookie. Synced chats are stored against your
          Google account ID.
        </li>
        <li>
          <strong>Personalise details (optional).</strong> The name and &ldquo;about me&rdquo; you add are saved
          in your browser, signed in or not, and sent along with each message so replies can be tailored to you.
        </li>
        <li>
          <strong>Image prompts.</strong> Your most recent image prompts and links to the images are saved in
          your browser, signed in or not.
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
        <li>to provide and operate the Service and, if you&apos;re signed in, save your conversations;</li>
        <li>to prevent abuse, enforce limits, and keep Orbit reliable and secure;</li>
        <li>to understand overall usage and improve the product;</li>
        <li>to contact you about a waitlist you joined, if applicable.</li>
      </ul>

      <h2>3. Where your prompts go</h2>
      <p>
        This applies whether or not you&apos;re signed in. To answer you, Orbit sends your message, the recent
        part of the conversation, and any Personalise details to a third-party AI model provider. You choose an
        effort level, not a provider: Orbit picks one, and may try others if the first doesn&apos;t respond. In
        Research mode, your question may also go to a web-search provider.
      </p>
      <p>
        When you create an image, your browser sends the prompt directly to a third-party image service, which
        also sees your IP address. Generated images may be open to anyone who has the link.
      </p>
      <p>
        We also rely on hosting and analytics providers. All of these providers handle data under their own
        terms. Some, especially on free tiers, may keep what you send, have people review it, or use it to
        improve their products. Please don&apos;t enter sensitive, confidential, or personal information.
      </p>

      <h2>4. Storage, sync &amp; hosting</h2>
      <p>
        Signed-out chats are not stored in your browser or our database. Signed-in chats are stored in your
        browser and, when cloud sync is on, in our hosted database. The chat sidebar shows whether your chats
        are being saved. If you sign out, chats left in that browser are cleared the next time the chat page
        opens and confirms you&apos;re signed out; synced copies stay in our database until you delete them. The site and app are hosted on a cloud platform; data may be processed on servers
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
        <li>
          Clearing your browser data removes the chats, Personalise details, image prompts, and image links kept
          in that browser. It does not remove synced chats or images held by the image service.
        </li>
        <li>
          {CONTACT_EMAIL ? (
            <>
              To delete your account data or waitlist email, contact us at{" "}
              <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> and we&apos;ll remove it.
            </>
          ) : (
            <>A contact email for deleting account data or a waitlist email will be published here soon.</>
          )}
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
