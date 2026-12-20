import { faqs } from "@/lib/faq";
import { ChevronRightIcon } from "lucide-react";
import Link from "next/link";

export function Faq() {
  return (
    <section aria-labelledby="faq-title" className="mx-auto w-full max-w-3xl">
      <h2 id="faq-title" className="text-3xl font-semibold tracking-tight text-balance md:text-4xl">
        Questions
      </h2>
      <div className="mt-8 flex flex-col gap-3">
        {faqs.map(({ q, a, link }) => {
          const [before, after] = link ? a.split(link.text) : [a];
          return (
            <details key={q} className="fold group rounded-xl border border-fd-border bg-fd-card">
              <summary className="flex cursor-pointer list-none items-center gap-3 rounded-xl px-4 py-3 font-medium focus-visible:outline-2 focus-visible:outline-fd-ring [&::-webkit-details-marker]:hidden">
                <ChevronRightIcon aria-hidden className="size-4 shrink-0 text-fd-muted-foreground transition-transform duration-200 group-open:rotate-90 motion-reduce:transition-none" />
                {q}
              </summary>
              <p className="px-4 pb-4 pl-11 text-sm text-pretty text-fd-muted-foreground">
                {before}
                {link ? (
                  <Link href={link.href} className="text-fd-foreground underline underline-offset-4">
                    {link.text}
                  </Link>
                ) : null}
                {after}
              </p>
            </details>
          );
        })}
      </div>
    </section>
  );
}
