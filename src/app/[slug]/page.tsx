import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { EphemeralBadge } from "@/components/EphemeralBadge";
import {
  SEO_LANDING_PAGES,
  SITE_URL,
  getSeoLandingPage,
} from "@/lib/seo/landingPages";

export const dynamicParams = false;

export function generateStaticParams() {
  return SEO_LANDING_PAGES.map((page) => ({ slug: page.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const page = getSeoLandingPage(slug);

  if (!page) {
    return {};
  }

  const canonical = `${SITE_URL}/${page.slug}`;

  return {
    title: page.title,
    description: page.description,
    alternates: {
      canonical,
    },
    openGraph: {
      title: page.title,
      description: page.description,
      url: canonical,
      type: "website",
    },
  };
}

export default async function SeoLandingRoute({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const page = getSeoLandingPage(slug);

  if (!page) {
    notFound();
  }

  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: page.faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer,
      },
    })),
  };

  return (
    <div className="space-y-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />

      <section className="space-y-5">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/30 bg-accent-soft px-3 py-1 text-xs font-medium text-accent">
          {page.badge}
        </span>

        <div className="max-w-3xl space-y-4">
          <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            {page.h1}
          </h1>
          <p className="text-base leading-relaxed text-muted">{page.lead}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Link
            href={page.toolHref}
            className="inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-accent-fg transition-colors hover:bg-accent-hover"
          >
            {page.ctaLabel}
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-xl border border-border-subtle bg-surface px-5 py-2.5 text-sm font-medium text-foreground transition-colors hover:border-accent/50 hover:text-accent"
          >
            View All Tools
          </Link>
        </div>
      </section>

      <EphemeralBadge />

      <section className="rounded-2xl border border-border-subtle bg-surface p-6">
        <h2 className="text-lg font-semibold text-foreground">
          Why use VaultZero for this workflow?
        </h2>
        <ul className="mt-4 space-y-2.5 text-sm text-foreground/90">
          {page.highlights.map((item) => (
            <li key={item} className="flex items-start gap-2.5">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-foreground">
          Frequently Asked Questions
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          {page.faqs.map((faq) => (
            <div
              key={faq.question}
              className="rounded-2xl border border-border-subtle bg-surface p-5"
            >
              <h3 className="text-sm font-semibold text-foreground">
                {faq.question}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-muted">
                {faq.answer}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
