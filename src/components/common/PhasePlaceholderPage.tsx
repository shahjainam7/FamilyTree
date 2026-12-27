import { ArrowLeft, CalendarClock } from "lucide-react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

interface PhasePlaceholderPageProps {
  title: string;
  phase: string;
  description: string;
  highlights: string[];
  icon: React.ReactNode;
}

export function PhasePlaceholderPage({
  title,
  phase,
  description,
  highlights,
  icon,
}: PhasePlaceholderPageProps) {
  return (
    <div className="mx-auto max-w-3xl py-6">
      <Card className="overflow-hidden border-border">
        <div className="h-1.5 bg-gradient-to-r from-forest via-sage to-gold" />
        <CardContent className="p-8 sm:p-10">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-sage-soft text-forest">
              {icon}
            </div>
            <Badge variant="gold" className="px-3 py-1">
              <CalendarClock className="h-3.5 w-3.5" />
              Scheduled for {phase}
            </Badge>
          </div>

          <h2 className="mt-5 font-serif text-2xl font-semibold text-foreground sm:text-3xl">
            {title}
          </h2>
          <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
            {description}
          </p>

          <div className="mt-6 rounded-xl border border-border bg-ivory/70 p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Planned capabilities
            </p>
            <ul className="mt-3 grid gap-2 text-sm text-foreground sm:grid-cols-2">
              {highlights.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-gold" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-7 flex flex-wrap gap-3">
            <Button asChild>
              <Link to="/">
                <ArrowLeft className="h-4 w-4" />
                Back to Dashboard
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/families">View My Families</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
