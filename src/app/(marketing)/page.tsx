import { ArrowRight, CalendarCheck, MessageSquare, ShieldCheck, UsersRound } from "lucide-react";
import Link from "next/link";

import { Brand } from "@/components/layout/brand";
import { Button } from "@/components/ui/button";

const FEATURES = [
  { icon: CalendarCheck, title: "Attendance in seconds", body: "Teachers mark a section in a few taps, even on patchy connections." },
  { icon: UsersRound, title: "Every student, complete", body: "Profiles, guardians and documents in one place, with gaps flagged." },
  { icon: MessageSquare, title: "Parents in the loop", body: "Absence alerts and announcements without juggling WhatsApp groups." },
  { icon: ShieldCheck, title: "Private by design", body: "Each school's data is isolated. Teachers and parents see only what's theirs." },
];

export default function LandingPage() {
  return (
    <div className="min-h-dvh bg-background">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 md:px-8">
        <Brand />
        <Button asChild variant="outline">
          <Link href="/login">Sign in</Link>
        </Button>
      </header>

      <main>
        <section className="mx-auto max-w-6xl px-4 pt-12 pb-16 md:px-8 md:pt-24">
          <p className="mb-4 inline-flex rounded-full border bg-accent px-3 py-1 text-xs font-medium text-accent-foreground">
            For small and mid-sized private schools in India
          </p>
          <h1 className="max-w-3xl text-4xl font-semibold tracking-tight text-balance md:text-5xl">
            Run your school from one calm place.
          </h1>
          <p className="mt-5 max-w-2xl text-lg text-pretty text-muted-foreground">
            SchoolOS brings attendance, student records, parent communication and daily follow-ups together, so
            principals see what needs attention and teachers get time back.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Button asChild size="lg" className="h-11 px-5">
              <Link href="/login">
                Try the demo <ArrowRight aria-hidden />
              </Link>
            </Button>
          </div>
        </section>

        <section aria-label="Features" className="border-t bg-muted/30">
          <div className="mx-auto grid max-w-6xl gap-6 px-4 py-14 sm:grid-cols-2 md:px-8 lg:grid-cols-4">
            {FEATURES.map(({ icon: Icon, title, body }) => (
              <div key={title}>
                <span className="mb-3 flex size-9 items-center justify-center rounded-md bg-accent text-accent-foreground">
                  <Icon className="size-4" aria-hidden />
                </span>
                <h2 className="text-sm font-semibold">{title}</h2>
                <p className="mt-1 text-sm text-muted-foreground">{body}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="mx-auto max-w-6xl px-4 py-8 text-xs text-muted-foreground md:px-8">
        SchoolOS · Prototype. All demo data is fictional.
      </footer>
    </div>
  );
}
