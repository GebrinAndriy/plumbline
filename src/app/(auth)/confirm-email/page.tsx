import Link from "next/link";
import { Suspense } from "react";
import { ConfirmEmailForm } from "./confirm-email-form";

export default function ConfirmEmailPage({ searchParams }: PageProps<"/confirm-email">) {
  return (
    <>
      <div className="flex flex-col gap-3">
        <h1 className="font-serif text-4xl font-medium tracking-tight sm:text-5xl">Confirm your email</h1>
        <p className="text-muted">One click, and your business and its page are created.</p>
      </div>
      <Suspense>
        <TokenForm searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function TokenForm({ searchParams }: Pick<PageProps<"/confirm-email">, "searchParams">) {
  const { token } = await searchParams;
  if (typeof token !== "string" || token === "") {
    return (
      <p className="text-muted">
        This link is incomplete. Open the one from the email again, or{" "}
        <Link href="/sign-up" className="font-semibold text-ink underline underline-offset-4">
          sign up again
        </Link>
        .
      </p>
    );
  }
  return <ConfirmEmailForm token={token} />;
}
