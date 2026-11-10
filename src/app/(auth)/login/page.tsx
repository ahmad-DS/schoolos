import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";

import { Brand } from "@/components/layout/brand";
import { Skeleton } from "@/components/ui/skeleton";
import { DemoLogins } from "@/features/auth/components/demo-logins";
import { LoginForm } from "@/features/auth/components/login-form";
import { demoConfig } from "@/lib/env";

export const metadata: Metadata = { title: "Sign in" };

// Next 16.4 dev-only instant-navigation validation crashes on this route after a
// server-action redirect ("Could not find the module ... in the React Client
// Manifest", a framework bundler bug). Opt out until fixed upstream.
export const instant = false;

export default function LoginPage() {
  return (
    <main className="flex min-h-dvh flex-col bg-muted/30">
      <header className="px-4 py-4 md:px-8">
        <Link href="/" className="inline-flex rounded-md focus-visible:ring-2 focus-visible:ring-ring">
          <Brand />
        </Link>
      </header>
      <div className="flex flex-1 items-start justify-center px-4 pb-12 md:items-center">
        <div className="grid w-full max-w-4xl gap-6 md:grid-cols-2 md:gap-10">
          <section aria-labelledby="signin-heading" className="rounded-xl border bg-card p-5 shadow-xs md:p-7">
            <h1 id="signin-heading" className="text-xl font-semibold tracking-tight">
              Sign in to SchoolOS
            </h1>
            <p className="mt-1 mb-6 text-sm text-muted-foreground">Use the account your school gave you.</p>
            <Suspense fallback={<FormSkeleton />}>
              <LoginForm />
            </Suspense>
          </section>
          <Suspense fallback={<FormSkeleton />}>
            <DemoPanel />
          </Suspense>
        </div>
      </div>
    </main>
  );
}

async function DemoPanel() {
  // Read env at request time so the demo password isn't frozen into the build.
  await connection();
  const demo = demoConfig();
  if (!demo.enabled) return null;
  return (
    <section aria-labelledby="demo-heading" className="md:pt-2">
      <h2 id="demo-heading" className="text-base font-semibold">
        Try the demo
      </h2>
      <p className="mt-1 mb-4 text-sm text-muted-foreground">
        Explore Sunrise Public School as any role. Each role sees a different app.
      </p>
      <DemoLogins password={demo.password} />
    </section>
  );
}

function FormSkeleton() {
  return (
    <div className="space-y-3">
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-10 w-full" />
    </div>
  );
}
