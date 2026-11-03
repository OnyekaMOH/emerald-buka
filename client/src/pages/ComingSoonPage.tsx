import { Hammer } from "lucide-react";
import { Link } from "react-router";
import { Container } from "../components/layout/Container";
import { Badge } from "../components/ui/Badge";
import { buttonStyles } from "../components/ui/button-styles";

export function ComingSoonPage({ title, step }: { title: string; step: string }) {
  return (
    <Container className="grid min-h-[60vh] place-items-center py-16">
      <div className="max-w-md space-y-4 text-center">
        <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-primary/10 text-primary">
          <Hammer className="size-6" aria-hidden="true" />
        </span>
        <Badge tone="accent">{step}</Badge>
        <h1 className="text-3xl font-extrabold">{title}</h1>
        <p className="text-muted-foreground">This page is built in an upcoming step.</p>
        <Link to="/" className={buttonStyles({ variant: "secondary" })}>
          Back to home
        </Link>
      </div>
    </Container>
  );
}
