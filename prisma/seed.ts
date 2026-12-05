import "dotenv/config";
import bcrypt from "bcryptjs";
import { extractKeywordsHeuristic } from "../src/lib/ats/keywords";
import { analyzeCvText } from "../src/lib/cv/analyze";
import { scoreJobMatch } from "../src/lib/cv/job-match";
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
  await prisma.cvFile.deleteMany({ where: { userId: user.id } });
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

const MAYA_CV = `Maya Chen
demo@harbor.dev · Brooklyn, NY

Summary
Product designer who builds design systems, prototypes in Figma, and partners with research and engineering on editor tools.

Experience
Product Designer, Northwind — New York, NY
2021 – Present
• Designed a design system in Figma used by 4 product squads.
• Led user research and prototyping for the editor with engineers and PMs.
• Responsible for various design tasks across the marketing site.
• Improved accessibility of core flows after an audit with the content team.

Visual Designer, Lumen — New York, NY
2018 – 2021
• Shipped visual design for marketing pages and a small product surface.

Education
BFA Graphic Design, Rhode Island School of Design
2014 – 2018

Skills
Figma, design systems, prototyping, user research, accessibility, visual design
| Tool | Level |
| Figma | Daily |
`;

async function seedMayaMatch(userId: string) {
  const analysis = analyzeCvText(MAYA_CV, { hasTable: true });
  const cv = await prisma.cvFile.create({
    data: {
      userId,
      name: "Maya Chen CV",
      originalFilename: "maya-chen-cv.pdf",
      mimeType: "application/pdf",
      sizeBytes: Buffer.byteLength(MAYA_CV),
      extractedText: analysis.text,
      sections: analysis.sections,
      issues: analysis.issues,
      overallScore: analysis.overallScore,
      overallDetails: analysis.overallDetails,
    },
  });
  const scored = [
    { company: "Notion", role: "Product Designer", jobDescription: NOTION_JD },
    { company: "Vercel", role: "Design Engineer", jobDescription: VERCEL_JD },
  ];
  for (const item of scored) {
    const keywords = extractKeywordsHeuristic(item.jobDescription);
    const details = scoreJobMatch({
      text: analysis.text,
      experienceText: analysis.sections.experience.text,
      keywords,
      targetRole: item.role,
      overallScore: analysis.overallScore,
      keywordSource: "heuristic",
      jobDescription: item.jobDescription,
    });
    await prisma.application.updateMany({
      where: { userId, company: item.company, role: item.role },
      data: {
        jobDescription: item.jobDescription,
        cvFileId: cv.id,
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
