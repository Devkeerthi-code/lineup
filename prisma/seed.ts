// Seeds clearly labelled DEMO events (isDemo = true, "Demo" in every name).
//
//   npm run db:seed                      -> shared demo login from DEMO_EMAIL / DEMO_PASSWORD in .env
//   npm run db:seed -- you@college.edu   -> adds demo events to an existing or new account (no password)
//
// The demo login's credentials live only in .env, never in the repo.
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { demoEvents } from "../src/lib/demo-events";
import { nameKey } from "../src/lib/events/duplicates";
import { hashPassword } from "../src/lib/password";


const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });

async function main() {
  const demoEmail = process.env.DEMO_EMAIL?.trim().toLowerCase();
  const email = (process.argv[2] ?? demoEmail ?? "").trim().toLowerCase();
  if (!email) throw new Error("Pass an email (npm run db:seed -- you@college.edu) or set DEMO_EMAIL and DEMO_PASSWORD in .env.");
  const isDemoAccount = email === demoEmail;
  if (isDemoAccount && (process.env.DEMO_PASSWORD ?? "").length < 12) {
    throw new Error("DEMO_PASSWORD must be at least 12 characters.");
  }

  const demoLogin = isDemoAccount
    ? { name: "Demo Student", passwordHash: await hashPassword(process.env.DEMO_PASSWORD!), emailReminders: false }
    : {};
  const user = await prisma.user.upsert({
    where: { email },
    create: { email, ...demoLogin },
    update: demoLogin,
  });

  const removed = await prisma.event.deleteMany({ where: { ownerId: user.id, isDemo: true } });
  for (const { status, data } of demoEvents()) {
    const { deadlines, ...columns } = data;
    await prisma.event.create({
      data: { ...columns, nameKey: nameKey(data.name), status, isDemo: true, ownerId: user.id, deadlines: { create: deadlines } },
    });
  }

  console.log(`Seeded ${demoEvents().length} DEMO events for ${email} (replaced ${removed.count}).`);
  if (isDemoAccount) console.log("Sign in on the Password tab with DEMO_EMAIL and DEMO_PASSWORD from .env.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
