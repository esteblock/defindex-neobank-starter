import { Suspense } from "react";
import { App } from "@/components/App";
import { Skeleton } from "@/components/ui/primitives";

function Loading() {
  return (
    <div className="mx-auto flex w-full max-w-[460px] flex-col gap-4 px-4 pt-20">
      <Skeleton className="h-6 w-40" />
      <Skeleton className="h-14 w-64" />
      <Skeleton className="h-[188px] w-full rounded-2xl" />
    </div>
  );
}

/** One page: the vault and the user come from the URL (`?vault=C...&user=G...`). */
export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <App />
    </Suspense>
  );
}
