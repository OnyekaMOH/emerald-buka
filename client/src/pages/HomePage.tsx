import {
  Bike,
  Clock,
  CreditCard,
  ListFilter,
  MapPin,
  Moon,
  PackageCheck,
  Phone,
  Repeat,
  SlidersHorizontal,
  UtensilsCrossed,
  Award,
  LayoutDashboard,
} from 'lucide-react';
import { Link } from 'react-router';
import { Container } from '../components/layout/Container';
import { Badge } from '../components/ui/Badge';
import { buttonStyles } from '../components/ui/button-styles';
import { Card } from '../components/ui/Card';
import { ImagePlaceholder } from '../components/ui/ImagePlaceholder';
import { FeaturedMeals } from '../features/menu/FeaturedMeals';
import { MenuBoard } from '../features/menu/MenuBoard';
import { LOYALTY_NAIRA_PER_POINT, RIDER_DELIVERY_FEE_NGN, SITE } from '../lib/constants';
import { formatNaira } from '../lib/format';
import { HERO_IMAGE } from '../lib/site-images';

const STEPS = [
  {
    icon: UtensilsCrossed,
    title: 'Choose',
    text: 'Browse the menu by category and filter by what you crave.',
  },
  { icon: SlidersHorizontal, title: 'Customise', text: 'Pick your sides, extras and add-ons.' },
  {
    icon: CreditCard,
    title: 'Pay',
    text: 'Choose free pickup or rider delivery, then pay at checkout.',
  },
  {
    icon: PackageCheck,
    title: 'Track',
    text: 'Follow your order as the restaurant updates its status.',
  },
];

const FEATURES = [
  { icon: ListFilter, title: 'Smart filters', text: 'Find exactly what you feel like eating.' },
  {
    icon: Repeat,
    title: 'Reorder in a tap',
    text: 'Repeat a previous order without starting over.',
  },
  {
    icon: Award,
    title: 'Loyalty points',
    text: `Earn 1 point for every ${formatNaira(LOYALTY_NAIRA_PER_POINT)} you spend.`,
  },
  {
    icon: Bike,
    title: 'Pickup or rider',
    text: `Pickup is free. Rider delivery is a flat ${formatNaira(RIDER_DELIVERY_FEE_NGN)}.`,
  },
  {
    icon: LayoutDashboard,
    title: 'Owner dashboard',
    text: 'The restaurant manages meals and order statuses.',
  },
  { icon: Moon, title: 'Light and dark', text: 'Comfortable on every device, day or night.' },
];

// The restaurant details come from SITE (client/src/lib/constants.ts): change them in ONE place.
const VISIT_DETAILS = [
  { icon: MapPin, label: 'Address', value: SITE.address },
  { icon: Clock, label: 'Opening hours', value: SITE.hours },
  { icon: Phone, label: 'Phone', value: SITE.phone },
];

export function HomePage() {
  return (
    <>
      {/* Hero: the words on one side, the live price board (or your own photo) on the other */}
      <section className="relative overflow-hidden border-b">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-32 size-[28rem] rounded-full bg-primary/15 blur-3xl"
        />

        <Container className="relative grid items-center gap-10 py-12 sm:py-16 lg:grid-cols-[1.05fr_1fr] lg:gap-14 lg:py-24">
          <div className="space-y-6">
            <h1 className="text-[2.5rem] font-extrabold leading-[1.05] tracking-tight sm:text-6xl xl:text-7xl">
              Fresh buka meals, ordered in minutes.
            </h1>
            <p className="max-w-lg text-lg leading-relaxed text-muted-foreground">
              Browse, customise and pay online. Pick up for free or have a rider bring it to you.
              Earn points on every order.
            </p>
            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <Link to="/menu" className={buttonStyles({ size: 'lg' })}>
                Browse the menu
              </Link>
              <Link to="/orders" className={buttonStyles({ variant: 'secondary', size: 'lg' })}>
                Track an order
              </Link>
            </div>
            <ul className="flex flex-wrap gap-2 pt-1">
              <li>
                <Badge>Pickup: free</Badge>
              </li>
              <li>
                <Badge>Rider: {formatNaira(RIDER_DELIVERY_FEE_NGN)}</Badge>
              </li>
              <li>
                <Badge tone="accent">1 point per {formatNaira(LOYALTY_NAIRA_PER_POINT)}</Badge>
              </li>
            </ul>
          </div>

          {/* Set HERO_IMAGE in client/src/lib/site-images.ts to show your own photo here instead */}
          {HERO_IMAGE ? (
            <div className="aspect-[4/3] w-full overflow-hidden rounded-3xl shadow-lift">
              <ImagePlaceholder
                src={HERO_IMAGE}
                alt={`${SITE.name} signature meal`}
                fixHint="client/src/lib/site-images.ts (HERO_IMAGE)"
                className="rounded-none"
              />
            </div>
          ) : (
            <MenuBoard />
          )}
        </Container>
      </section>

      {/* Real meals from the live menu */}
      <FeaturedMeals />

      {/* How it works */}
      <section className="border-y bg-muted/40 py-14 sm:py-20">
        <Container className="space-y-10">
          <div className="max-w-xl space-y-2">
            <h2 className="text-3xl font-extrabold sm:text-4xl">How it works</h2>
            <p className="text-muted-foreground">Four simple steps from craving to table.</p>
          </div>
          <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((step, index) => (
              <li key={step.title}>
                <Card className="h-full space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="grid size-11 place-items-center rounded-xl bg-primary/10 text-primary">
                      <step.icon className="size-5" aria-hidden="true" />
                    </span>
                    {/* Decorative: the list is already numbered for screen readers */}
                    <span
                      aria-hidden="true"
                      className="font-display text-2xl font-extrabold text-muted-foreground"
                    >
                      {index + 1}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold">{step.title}</h3>
                  <p className="text-sm text-muted-foreground">{step.text}</p>
                </Card>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      {/* Features */}
      <section className="py-14 sm:py-20">
        <Container className="space-y-10">
          <div className="max-w-xl space-y-2">
            <h2 className="text-3xl font-extrabold sm:text-4xl">Made for hungry people</h2>
            <p className="text-muted-foreground">Everything you need for a smooth order.</p>
          </div>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feature) => (
              <li key={feature.title}>
                <Card className="flex h-full gap-4">
                  <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent/20 text-accent-text">
                    <feature.icon className="size-5" aria-hidden="true" />
                  </span>
                  <div className="space-y-1">
                    <h3 className="font-bold">{feature.title}</h3>
                    <p className="text-sm text-muted-foreground">{feature.text}</p>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      {/* Visit us: shows the placeholders until you replace them in lib/constants.ts */}
      <section aria-labelledby="visit-heading" className="border-y bg-muted/40 py-14 sm:py-20">
        <Container className="space-y-8">
          <h2 id="visit-heading" className="text-3xl font-extrabold sm:text-4xl">
            Visit us
          </h2>
          <ul className="grid gap-4 md:grid-cols-3">
            {VISIT_DETAILS.map((detail) => (
              <li key={detail.label}>
                <Card className="flex h-full gap-4">
                  <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                    <detail.icon className="size-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 space-y-1">
                    <h3 className="font-bold">{detail.label}</h3>
                    <p className="break-words text-sm text-muted-foreground">{detail.value}</p>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      {/* Call to action */}
      <section className="py-14 sm:py-20">
        <Container>
          <div className="flex flex-col items-start gap-6 rounded-3xl bg-board px-6 py-10 text-board-foreground sm:px-12 sm:py-14 md:flex-row md:items-center md:justify-between">
            <div className="space-y-2">
              <h2 className="text-3xl font-extrabold sm:text-4xl">Hungry? Start your order.</h2>
              <p className="max-w-md text-board-muted">
                Your next favourite meal is a few taps away.
              </p>
            </div>
            <Link
              to="/menu"
              className="inline-flex h-12 w-full shrink-0 items-center justify-center rounded-xl bg-board-foreground px-6 font-semibold text-board transition-opacity hover:opacity-90 sm:w-auto"
            >
              See the menu
            </Link>
          </div>
        </Container>
      </section>
    </>
  );
}
