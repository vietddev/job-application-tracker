import "dotenv/config";
import bcrypt from "bcryptjs";
import { extractKeywordsHeuristic } from "../src/lib/ats/keywords";
import { scoreResume } from "../src/lib/ats/score";
import type { ResumeContent } from "../src/lib/resume/content";
import { PrismaClient, type Stage } from "../src/generated/prisma/client";

const prisma = new PrismaClient();
const DEMO_PASSWORD = "harbor-demo";

type SeedApp = {
  company: string;
  role: string;
  jobUrl?: string;
  daysAgo: number;
  salaryMin?: number;
  salaryMax?: number;
  notes?: string;
  stage: Stage;
};

function daysAgo(days: number) {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - days));
}

const maya: SeedApp[] = [
  {
    company: "Plaid",
    role: "Product Designer",
    jobUrl: "https://plaid.com/careers/",
    daysAgo: 0,
    salaryMin: 150000,
    salaryMax: 180000,
    stage: "WISHLIST",
    notes: "Portfolio asks for a 0-to-1 case study.",
  },
  {
    company: "Stripe",
    role: "Product Designer",
    jobUrl: "https://stripe.com/jobs",
    daysAgo: 2,
    salaryMin: 160000,
    salaryMax: 190000,
    stage: "WISHLIST",
  },
  {
    company: "Square",
    role: "Visual Designer",
    daysAgo: 4,
    salaryMin: 120000,
    salaryMax: 150000,
    stage: "WISHLIST",
    notes: "More brand than product. Keep as a backup.",
  },
  {
    company: "OpenAI",
    role: "Communication Designer",
    jobUrl: "https://openai.com/careers",
    daysAgo: 1,
    stage: "WISHLIST",
  },
  {
    company: "GitHub",
    role: "Product Designer",
    jobUrl: "https://github.com/about/careers",
    daysAgo: 3,
    salaryMin: 155000,
    salaryMax: 190000,
    stage: "APPLIED",
    notes: "Applied through a referral from Priya.",
  },
  {
    company: "Vercel",
    role: "Design Engineer",
    jobUrl: "https://vercel.com/careers",
    daysAgo: 6,
    salaryMin: 160000,
    salaryMax: 200000,
    stage: "APPLIED",
  },
  {
    company: "Spotify",
    role: "Product Designer",
    jobUrl: "https://www.lifeatspotify.com/jobs",
    daysAgo: 8,
    salaryMin: 150000,
    salaryMax: 180000,
    stage: "APPLIED",
  },
  {
    company: "Figma",
    role: "Product Designer",
    jobUrl: "https://www.figma.com/careers/",
    daysAgo: 12,
    salaryMin: 150000,
    salaryMax: 180000,
    stage: "APPLIED",
    notes: "Submitted the design exercise link in the form.",
  },
  {
    company: "Datadog",
    role: "UX Designer",
    daysAgo: 33,
    salaryMin: 130000,
    salaryMax: 160000,
    stage: "APPLIED",
  },
  {
    company: "Ramp",
    role: "Product Designer",
    jobUrl: "https://ramp.com/careers",
    daysAgo: 15,
    salaryMin: 170000,
    salaryMax: 200000,
    stage: "OFFER",
    notes: "Verbal offer. Waiting on the written letter and equity details.",
  },
  {
    company: "Linear",
    role: "Brand Designer",
    jobUrl: "https://linear.app/careers",
    daysAgo: 40,
    salaryMin: 140000,
    salaryMax: 170000,
    stage: "OFFER",
    notes: "Smaller scope than Ramp. Strong team, lower cash.",
  },
  {
    company: "Notion",
    role: "Product Designer",
    jobUrl: "https://www.notion.com/careers",
    daysAgo: 28,
    salaryMin: 155000,
    salaryMax: 185000,
    stage: "INTERVIEWING",
    notes: "Onsite next Tuesday. Panel with two PMs.",
  },
  {
    company: "Anthropic",
    role: "Product Designer",
    jobUrl: "https://www.anthropic.com/careers",
    daysAgo: 18,
    salaryMin: 180000,
    salaryMax: 220000,
    stage: "INTERVIEWING",
    notes: "Recruiter screen done. Hiring manager round scheduled.",
  },
  {
    company: "Duolingo",
    role: "Product Designer",
    jobUrl: "https://careers.duolingo.com/",
    daysAgo: 21,
    salaryMin: 135000,
    salaryMax: 165000,
    stage: "INTERVIEWING",
  },
  {
    company: "Airbnb",
    role: "Product Designer",
    jobUrl: "https://careers.airbnb.com/",
    daysAgo: 55,
    salaryMin: 170000,
    salaryMax: 210000,
    stage: "REJECTED",
    notes: "Rejected after the portfolio review.",
  },
  {
    company: "Shopify",
    role: "Product Designer",
    daysAgo: 70,
    salaryMin: 140000,
    salaryMax: 175000,
    stage: "REJECTED",
  },
  {
    company: "Cloudflare",
    role: "Designer",
    daysAgo: 48,
    salaryMin: 140000,
    salaryMax: 170000,
    stage: "REJECTED",
    notes: "Role was closed before the loop finished.",
  },
  {
    company: "Atlassian",
    role: "Product Designer",
    jobUrl: "https://www.atlassian.com/company/careers",
    daysAgo: 90,
    salaryMin: 145000,
    salaryMax: 175000,
    stage: "REJECTED",
  },
];

const sam: SeedApp[] = [
  {
    company: "Stripe",
    role: "Backend Engineer",
    jobUrl: "https://stripe.com/jobs",
    daysAgo: 5,
    salaryMin: 180000,
    salaryMax: 220000,
    stage: "APPLIED",
    notes: "Applied to the payments API team.",
  },
  {
    company: "Cloudflare",
    role: "Systems Engineer",
    jobUrl: "https://www.cloudflare.com/careers/",
    daysAgo: 16,
    salaryMin: 170000,
    salaryMax: 210000,
    stage: "INTERVIEWING",
  },
  {
    company: "Datadog",
    role: "Software Engineer",
    daysAgo: 2,
    salaryMin: 160000,
    salaryMax: 200000,
    stage: "WISHLIST",
  },
  {
    company: "Fastly",
    role: "Software Engineer",
    daysAgo: 44,
    salaryMin: 150000,
    salaryMax: 185000,
    stage: "REJECTED",
    notes: "Take-home didn't move forward.",
  },
];

async function seedUser(email: string, name: string, passwordHash: string, apps: SeedApp[]) {
  const user = await prisma.user.upsert({
    where: { email },
    update: { name, passwordHash },
    create: { email, name, passwordHash },
  });
  await prisma.application.deleteMany({ where: { userId: user.id } });
  await prisma.resume.deleteMany({ where: { userId: user.id } });
  await prisma.keywordCache.deleteMany({ where: { userId: user.id } });
  await prisma.aiUsage.deleteMany({ where: { userId: user.id } });
  await prisma.application.createMany({
    data: apps.map((app) => ({
      userId: user.id,
      company: app.company,
      role: app.role,
      jobUrl: app.jobUrl ?? null,
      dateApplied: daysAgo(app.daysAgo),
      salaryMin: app.salaryMin ?? null,
      salaryMax: app.salaryMax ?? null,
      notes: app.notes ?? "",
      stage: app.stage,
    })),
  });
  return user;
}

const NOTION_JD = `Product Designer

Notion is hiring a product designer to shape the editor and collaboration experience.

Requirements
- 5+ years of product design experience
- A portfolio of shipped product work, including 0-to-1 features
- Deep experience with design systems and prototyping in Figma
- Comfort running user research and usability testing
- A strong point of view on accessibility and visual design
- Cross-functional partnership with product managers and engineers
- Clear stakeholder communication`;

const VERCEL_JD = `Design Engineer

We are looking for a design engineer who writes production UI.

Requirements
- Strong React and TypeScript
- Next.js and CSS, including responsive layout
- Experience with design systems in code
- Frontend performance and accessibility
- Comfort pairing with product designers
- Git, testing, and code review`;

function mayaResume(): ResumeContent {
  return {
    contact: {
      fullName: "Maya Chen",
      email: "demo@harbor.dev",
      phone: "555-0148",
      location: "Brooklyn, NY",
      website: "https://mayachen.design",
    },
    summary:
      "Product designer who builds design systems, prototypes in Figma, and partners with research and engineering on editor tools.",
    experience: [
      {
        id: "exp-northwind",
        title: "Product Designer",
        company: "Northwind",
        location: "New York, NY",
        startDate: "2021",
        endDate: "Present",
        bullets: [
          {
            id: "b-system",
            text: "Designed a design system in Figma used by 4 product squads.",
          },
          {
            id: "b-research",
            text: "Led user research and prototyping for the editor with engineers and PMs.",
          },
          {
            id: "b-a11y",
            text: "Improved accessibility of core flows after an audit with the content team.",
          },
        ],
      },
      {
        id: "exp-lumen",
        title: "Visual Designer",
        company: "Lumen",
        location: "New York, NY",
        startDate: "2018",
        endDate: "2021",
        bullets: [
          {
            id: "b-visual",
            text: "Shipped visual design for marketing pages and a small product surface.",
          },
        ],
      },
    ],
    education: [
      {
        id: "ed-risd",
        school: "Rhode Island School of Design",
        degree: "BFA",
        field: "Graphic Design",
        startDate: "2014",
        endDate: "2018",
        details: "",
      },
    ],
    projects: [
      {
        id: "pr-harbor",
        name: "Search tracker",
        url: "",
        description: "A personal board for product design applications.",
        bullets: [],
      },
    ],
    skills: ["Figma", "design systems", "prototyping", "user research", "accessibility", "visual design"],
  };
}

async function seedMayaMatch(userId: string) {
  const content = mayaResume();
  const resume = await prisma.resume.create({
    data: { userId, name: "Product design", content },
  });
  const scored = [
    { company: "Notion", role: "Product Designer", jobDescription: NOTION_JD },
    { company: "Vercel", role: "Design Engineer", jobDescription: VERCEL_JD },
  ];
  for (const item of scored) {
    const keywords = extractKeywordsHeuristic(item.jobDescription);
    const details = scoreResume({
      resume: content,
      keywords,
      targetRole: item.role,
      keywordSource: "heuristic",
    });
    await prisma.application.updateMany({
      where: { userId, company: item.company, role: item.role },
      data: {
        jobDescription: item.jobDescription,
        resumeId: resume.id,
        matchScore: details.score,
        matchDetails: details,
        matchCheckedAt: new Date(),
      },
    });
  }
}

async function main() {
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);
  const mayaUser = await seedUser("demo@harbor.dev", "Maya Chen", passwordHash, maya);
  await seedMayaMatch(mayaUser.id);
  await seedUser("sam@harbor.dev", "Sam Okonkwo", passwordHash, sam);
  console.log("Seeded demo@harbor.dev and sam@harbor.dev");
  console.log(`Password for both accounts: ${DEMO_PASSWORD}`);
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
