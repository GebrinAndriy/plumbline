import type { ReactNode } from "react";
import { LEAD_RETENTION_MONTHS } from "@/domain/leads/lead";

export function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <h2 id={id} className="font-serif text-2xl font-medium">
        {title}
      </h2>
      {children}
    </section>
  );
}

const list = "flex list-disc flex-col gap-1.5 pl-5";

export function CustomerData() {
  return (
    <Section id="customers" title="If you sent a request to a business">
      <p>
        When you ask a business for a price on its Plumbline page, the business decides what happens with your request. It is the
        controller of your data, and Plumbline processes it on the business&apos;s behalf, only to deliver and store your request.
      </p>
      <p>What the business receives:</p>
      <ul className={list}>
        <li>your name and phone number;</li>
        <li>what you asked for: the services, sizes or hours, the options you picked and the price you were shown;</li>
        <li>your comment and your answers to the business&apos;s own questions, if you gave them;</li>
        <li>when you sent the request.</li>
      </ul>
      <p>
        The business sees your request in its dashboard and may also get it in Telegram. It can add private notes, such as when it
        called you, and change the status of the request. Nobody else sees your request, and you do not need an account to send one.
      </p>
      <p>
        To see, correct or delete what a business holds about you, contact that business: its phone and address are on its page.
        The business can delete your request for good at any time. If you cannot reach the business, write to us (see below) and we will
        pass on your request or help with it.
      </p>
    </Section>
  );
}

export function OwnerData() {
  return (
    <Section id="owners" title="If you run a business on Plumbline">
      <p>For your account, Plumbline is the controller. We keep:</p>
      <ul className={list}>
        <li>your email and your password, stored only as a scrypt hash that cannot be turned back into the password;</li>
        <li>your business page: its name and address, contact phone and address, logo, accent colour, services, prices, photos and questions;</li>
        <li>the Telegram chat you connect, if you connect one;</li>
        <li>your sign-in sessions, so you stay signed in on your devices, and the browsers you have signed in from.</li>
      </ul>
      <p>
        We use this only to run your page and dashboard, send you password reset emails you ask for, and keep the service secure. We
        do not sell it, use it for advertising or send you marketing.
      </p>
    </Section>
  );
}

export function LegalBases() {
  return (
    <Section id="bases" title="Why we are allowed to use it">
      <ul className={list}>
        <li>
          Running your account and page, and delivering requests to businesses: this is the service you or the business asked for
          (GDPR article 6(1)(b), performance of a contract).
        </li>
        <li>
          Limiting sign-in attempts and repeated requests: our legitimate interest in keeping the service and its users safe from
          abuse (article 6(1)(f)). For this we keep only scrambled (hashed) network addresses and emails, never the raw ones.
        </li>
      </ul>
    </Section>
  );
}

export function Processors() {
  return (
    <Section id="processors" title="Where it is stored and who helps us">
      <ul className={list}>
        <li>
          <strong>Neon</strong> hosts the database in Frankfurt, Germany (EU).
        </li>
        <li>
          <strong>Vercel</strong> runs the website. Our server code runs in Frankfurt. Vercel keeps short-lived technical logs of
          requests, and is a US company.
        </li>
        <li>
          <strong>Vercel Blob</strong> stores the logos and option photos that businesses upload. They are public pictures on the
          business&apos;s page.
        </li>
        <li>
          <strong>Resend</strong> sends password reset emails to business owners. It is a US company.
        </li>
        <li>
          <strong>Cloudflare Turnstile</strong> checks that a request comes from a person and not a bot. It sees technical details
          of the visitor&apos;s browser and IP address, but not what is typed in the form, and sets no tracking cookies. Cloudflare
          is a US company.
        </li>
        <li>
          <strong>Telegram</strong>, only when a business connects it: new requests and the morning list of calls are sent to the
          business&apos;s own chat, including the customer&apos;s name, phone and answers. Telegram is outside the EU. A message
          already sent stays in that chat even after the request is deleted in Plumbline.
        </li>
      </ul>
      <p>
        Where a provider handles data outside the European Economic Area, it does so under the safeguards it offers for such
        transfers, such as the EU Standard Contractual Clauses.
      </p>
    </Section>
  );
}

export function Retention() {
  return (
    <Section id="retention" title="How long we keep it">
      <ul className={list}>
        <li>
          Requests: until the business deletes them, or deletes its account, and at most {LEAD_RETENTION_MONTHS} months after the
          last activity on them (a status change, note or call-back date). Then they are deleted automatically.
        </li>
        <li>Business accounts and pages: until the owner deletes the account in Settings, which removes the business, its requests and photos.</li>
        <li>Sign-in sessions: 30 days, or until you sign out or change your password or sign-in email.</li>
        <li>Browsers you have signed in from: 180 days after the latest sign-in, or until you change your password or sign-in email.</li>
        <li>Password reset links: 30 minutes. Telegram connection codes: 10 minutes.</li>
        <li>Hashed addresses and emails used to limit attempts: within a day.</li>
      </ul>
      <p>Expired records are removed by a job that runs every night. Database backups roll over on their own within days.</p>
    </Section>
  );
}

export function Cookies() {
  return (
    <Section id="cookies" title="Cookies">
      <p>
        Plumbline sets two cookies, and only when a business owner signs in. <code>qf_session</code> keeps you signed in and is
        needed for the dashboard to work. <code>qf_device</code> remembers for 180 days that this browser has signed in, so someone
        who keeps guessing your password elsewhere cannot lock you out of it; it stays after you sign out. Both are needed for the
        service and its security, so they do not need consent. They are sent only over HTTPS and cannot be read by scripts on the
        page. There are no analytics, advertising or tracking cookies, and customers sending a request get no cookie at all.
      </p>
    </Section>
  );
}
