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
import { LOYALTY_NAIRA_PER_POINT, RIDER_DELIVERY_FEE_NGN, SITE } from '../lib/constants';
import { formatNaira } from '../lib/format';
import { HERO_IMAGE } from '../mocks/images';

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
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 size-96 rounded-full bg-primary/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-24 size-80 rounded-full bg-accent/20 blur-3xl"
        />

        <Container className="relative grid items-center gap-10 py-14 md:grid-cols-2 md:py-24">
          <div className="space-y-6">
            <Badge tone="primary">Now taking online orders</Badge>
            <h1 className="text-4xl font-extrabold leading-[1.1] sm:text-5xl lg:text-6xl">
              Fresh buka meals, <span className="text-primary">ordered in minutes.</span>
            </h1>
            <p className="max-w-lg text-lg text-muted-foreground">
              Browse, customise and pay online. Pick up for free or have a rider bring it to you.
              Earn points on every order.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link to="/menu" className={buttonStyles({ size: 'lg' })}>
                Browse the menu
              </Link>
              <Link to="/orders" className={buttonStyles({ variant: 'secondary', size: 'lg' })}>
                Track an order
              </Link>
            </div>
            <ul className="flex flex-wrap gap-2 pt-2">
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

          <div className="aspect-[4/3] w-full">
            <ImagePlaceholder
              src={HERO_IMAGE}
              alt={`${SITE.name} signature meal`}
              fixHint="Replace in client/src/mocks/images.ts (HERO_IMAGE)"
            />
          </div>
        </Container>
      </section>

      {/* Real meals from the live menu */}
      <FeaturedMeals />

      {/* How it works */}
      <section className="border-y bg-muted/40 py-16">
        <Container className="space-y-10">
          <div className="max-w-xl space-y-2">
            <h2 className="text-3xl font-extrabold">How it works</h2>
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
      <section className="py-16">
        <Container className="space-y-10">
          <div className="max-w-xl space-y-2">
            <h2 className="text-3xl font-extrabold">Made for hungry people</h2>
            <p className="text-muted-foreground">Everything you need for a smooth order.</p>
          </div>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feature) => (
              <li key={feature.title}>
                <Card className="flex h-full gap-4">
                  <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent/20 text-accent-foreground dark:text-accent">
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
      <section aria-labelledby="visit-heading" className="border-y bg-muted/40 py-16">
        <Container className="space-y-8">
          <h2 id="visit-heading" className="text-3xl font-extrabold">
            Visit us
          </h2>
          <ul className="grid gap-4 sm:grid-cols-3">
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
      <section className="py-20">
        <Container>
          <div className="rounded-3xl bg-primary px-6 py-12 text-center text-primary-foreground sm:px-12">
            <h2 className="text-3xl font-extrabold sm:text-4xl">Hungry? Start your order.</h2>
            <p className="mx-auto mt-3 max-w-md">Your next favourite meal is a few taps away.</p>
            <Link
              to="/menu"
              className="mt-6 inline-flex h-12 items-center justify-center rounded-xl bg-background px-6 font-semibold text-foreground transition-opacity hover:opacity-90"
            >
              See the menu
            </Link>
          </div>
        </Container>
      </section>
    </>
  );
}
