import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import argon2 from "argon2";
import {
  ADDON_TEMPLATES,
  PLACEHOLDER_CATEGORIES,
  PLACEHOLDER_MEALS,
  placeholderImageUrl,
} from "@buka/shared";

const prisma = new PrismaClient();

async function main() {
  const email = process.env.ADMIN_SEED_EMAIL?.toLowerCase();
  const password = process.env.ADMIN_SEED_PASSWORD;
  if (!email || !password || password.length < 12) {
    throw new Error(
      "Set ADMIN_SEED_EMAIL and an ADMIN_SEED_PASSWORD of 12+ characters in server/.env",
    );
  }

  // 1) The one admin account. argon2.hash() uses argon2id by default.
  const passwordHash = await argon2.hash(password);
  await prisma.user.upsert({
    where: { email },
    update: {},
    create: { name: "Emerald Buka Admin", email, phone: "0000000000", passwordHash, role: "ADMIN" },
  });

  // 2) Categories. upsert = "create if missing, otherwise update", so the seed is safe to re-run.
  for (const c of PLACEHOLDER_CATEGORIES) {
    await prisma.category.upsert({
      where: { slug: c.slug },
      update: { name: c.name, sortOrder: c.sortOrder },
      create: { slug: c.slug, name: c.name, sortOrder: c.sortOrder },
    });
  }

  // 3) Meals + add-ons
  for (const m of PLACEHOLDER_MEALS) {
    const category = await prisma.category.findUniqueOrThrow({ where: { slug: m.categorySlug } });
    const fields = {
      name: m.name,
      description: m.description,
      price: m.price,
      imageUrl: placeholderImageUrl(m.slug),
      isSpicy: m.isSpicy,
      isVegetarian: m.isVegetarian,
      categoryId: category.id,
    };
    const meal = await prisma.meal.upsert({
      where: { slug: m.slug },
      update: fields,
      create: { slug: m.slug, ...fields },
    });

    // Re-create add-ons so re-running the seed never duplicates them.
    await prisma.addOn.deleteMany({ where: { mealId: meal.id } });
    await prisma.addOn.createMany({
      data: (ADDON_TEMPLATES[m.categorySlug] ?? []).map((a) => ({ mealId: meal.id, ...a })),
    });
  }

  console.log("Seed complete.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
