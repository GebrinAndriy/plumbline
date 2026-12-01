import type { Metadata } from "next";
import Link from "next/link";
import { privacyContact } from "@/lib/privacy-contact";
import { SiteFooter, SiteHeader } from "../_landing/site-chrome";
import { CustomerData, Cookies, LegalBases, OwnerData, Processors, Retention, Section } from "./policy-sections";

export const metadata: Metadata = {
  title: "Privacy · Plumbline",
  description: "What personal data Plumbline keeps, why, for how long, and how to have it corrected or deleted.",
};

const UPDATED = "30 November 2026";

export default function PrivacyPage() {
  const { operator, email } = privacyContact();
  const contact = email ? (
    <a href={`mailto:${email}`} className="font-semibold text-accent underline-offset-4 hover:underline">
      {email}
    </a>
  ) : (
    "the Plumbline team"
  );

  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-3xl flex-col gap-10 px-4 py-12 leading-relaxed sm:px-8 sm:py-16">
        <div className="flex flex-col gap-3">
          <p className="text-xs font-semibold tracking-[0.13em] text-accent uppercase">Privacy</p>
          <h1 className="font-serif text-4xl font-medium tracking-tight sm:text-5xl">How Plumbline handles personal data</h1>
          <p className="text-muted">Last updated {UPDATED}</p>
        </div>

        <Section id="who" title="Who we are">
          <p>
            Plumbline gives small service businesses a page where customers get an instant price and send a request. It is run by{" "}
            {operator ?? "the Plumbline team"}, the data controller for business accounts. To ask about this policy or your data, write
            to {contact}.
          </p>
        </Section>

        <CustomerData />
        <OwnerData />
        <LegalBases />
        <Processors />
        <Retention />
        <Cookies />

        <Section id="security" title="How we protect it">
          <p>
            Every page is served over HTTPS. Passwords are stored only as hashes, sign-in cookies cannot be read by page scripts, and
            each business can only ever see its own requests. Repeated attempts to sign in or send requests are slowed down.
          </p>
        </Section>

        <Section id="rights" title="Your rights">
          <p>
            Under the GDPR you can ask to see the data held about you, to correct it, to delete it, to limit or object to how it is
            used, and to get a copy to take elsewhere. A business owner can correct their page and delete their account at any time
            in Settings. For anything else, write to {contact}. We answer within one month.
          </p>
          <p>
            If you sent a request to a business, that business decides about your request, so please contact it first; we will help
            if you cannot reach it.
          </p>
          <p>
            You can also complain to the Irish Data Protection Commission at{" "}
            <a href="https://www.dataprotection.ie" className="font-semibold text-accent underline-offset-4 hover:underline">
              dataprotection.ie
            </a>
            , or to the authority where you live.
          </p>
        </Section>

        <Section id="changes" title="Changes">
          <p>
            When this policy changes, we update it on this page and change the date at the top. Plumbline is not meant for children
            and we do not knowingly collect their data.
          </p>
          <p>
            <Link href="/" className="font-semibold text-accent underline-offset-4 hover:underline">
              ← Back to Plumbline
            </Link>
          </p>
        </Section>
      </main>
      <SiteFooter />
    </>
  );
}
