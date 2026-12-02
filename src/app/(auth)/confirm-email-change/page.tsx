import Link from "next/link";
import { Suspense } from "react";
import { ConfirmEmailChangeForm } from "./confirm-email-change-form";

export default function ConfirmEmailChangePage({ searchParams }: PageProps<"/confirm-email-change">) {
  return (
    <>
      <div className="flex flex-col gap-3">
        <h1 className="font-serif text-4xl font-medium tracking-tight sm:text-5xl">Confirm your new email</h1>
        <p className="text-muted">After this you sign in with this address, and every other device is signed out.</p>
      </div>
      <Suspense>
        <TokenForm searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function TokenForm({ searchParams }: Pick<PageProps<"/confirm-email-change">, "searchParams">) {
  const { token } = await searchParams;
  if (typeof token !== "string" || token === "") {
    return (
      <p className="text-muted">
        This link is incomplete. Open the one from the email again, or change the email in{" "}
        <Link href="/dashboard/settings" className="font-semibold text-ink underline underline-offset-4">
          Settings
        </Link>{" "}
        once more.
      </p>
    );
  }
  return <ConfirmEmailChangeForm token={token} />;
}
