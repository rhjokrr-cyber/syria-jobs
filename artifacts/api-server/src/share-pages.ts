import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { eq } from "drizzle-orm";
import { Router, type IRouter, type Request, type Response } from "express";
import {
  db,
  districtsTable,
  jobsTable,
  jobSeekersTable,
  provincesTable,
} from "@workspace/db";

const router: IRouter = Router();
const webAppPath = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../wazaef-syria",
);
const appShellPath = path.resolve(
  webAppPath,
  process.env.NODE_ENV === "development" ? "index.html" : "dist/public/index.html",
);
let appShellPromise: Promise<string> | undefined;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function regexEscape(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function upsertMeta(
  html: string,
  attribute: "name" | "property",
  key: string,
  value: string,
): string {
  const matcher = new RegExp(
    `<meta\\b(?=[^>]*\\b${attribute}\\s*=\\s*["']${regexEscape(key)}["'])[^>]*>`,
    "i",
  );
  const tag = `<meta ${attribute}="${key}" content="${escapeHtml(value)}" />`;
  return matcher.test(html)
    ? html.replace(matcher, tag)
    : html.replace(/<\/head>/i, `  ${tag}\n</head>`);
}

function setShareMetadata(
  shell: string,
  title: string,
  description: string,
  url: string,
): string {
  let html = shell.replace(
    /<title>[\s\S]*?<\/title>/i,
    `<title>${escapeHtml(title)}</title>`,
  );
  html = upsertMeta(html, "name", "description", description);
  html = upsertMeta(html, "property", "og:title", title);
  html = upsertMeta(html, "property", "og:description", description);
  html = upsertMeta(html, "property", "og:type", "website");
  html = upsertMeta(html, "property", "og:url", url);
  html = upsertMeta(html, "property", "og:site_name", "وظائف سوريا");
  html = upsertMeta(html, "name", "twitter:card", "summary");
  html = upsertMeta(html, "name", "twitter:title", title);
  return upsertMeta(html, "name", "twitter:description", description);
}

function cleanDescription(value: string, fallback: string): string {
  const text = value.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  return (text || fallback).slice(0, 240);
}

async function getAppShell(): Promise<string> {
  appShellPromise ??= readFile(appShellPath, "utf8").then((shell) => {
    if (process.env.NODE_ENV !== "development") return shell;
    return shell.replace(
      /(<script\b[^>]*type="module"[^>]*src="\/src\/main\.tsx"[^>]*><\/script>)/i,
      '<script type="module" src="/@vite/client"></script>\n    $1',
    );
  });
  return appShellPromise;
}

async function sendSharePage(
  req: Request,
  res: Response,
  title: string,
  description: string,
  statusCode = 200,
): Promise<void> {
  try {
    const shell = await getAppShell();
    const base = `${req.protocol}://${req.get("host")}`;
    const url = new URL(req.originalUrl.split("?")[0], base).toString();
    res
      .status(statusCode)
      .set("Cache-Control", "no-store")
      .type("html")
      .send(setShareMetadata(shell, title, description, url));
  } catch (error) {
    req.log?.error({ error }, "Could not load the web app shell for a share page");
    res.status(503).type("text/plain").send("صفحة المشاركة غير متاحة حالياً.");
  }
}

router.get("/job/:id", async (req, res): Promise<void> => {
  const id = Number.parseInt(req.params.id, 10);
  if (!Number.isInteger(id) || id < 1) {
    await sendSharePage(
      req,
      res,
      "وظائف سوريا",
      "منصة الوظائف والباحثين عن عمل في المحافظات السورية.",
      404,
    );
    return;
  }

  const [job] = await db
    .select({
      title: jobsTable.title,
      description: jobsTable.description,
      provinceName: provincesTable.name,
      districtName: districtsTable.name,
      expiresAt: jobsTable.expiresAt,
      isHidden: jobsTable.isHidden,
    })
    .from(jobsTable)
    .innerJoin(districtsTable, eq(jobsTable.districtId, districtsTable.id))
    .innerJoin(provincesTable, eq(districtsTable.provinceId, provincesTable.id))
    .where(eq(jobsTable.id, id));

  if (!job || job.isHidden) {
    await sendSharePage(
      req,
      res,
      "إعلان غير متاح — وظائف سوريا",
      "هذا الإعلان غير متاح حالياً.",
      404,
    );
    return;
  }

  const expired = job.expiresAt.getTime() <= Date.now();
  const title = expired
    ? `انتهى الإعلان: ${job.title} — وظائف سوريا`
    : `${job.title} — وظائف سوريا`;
  const description = expired
    ? `انتهت مدة إعلان ${job.title} في ${job.provinceName}، ${job.districtName}.`
    : cleanDescription(
        `${job.description} ${job.provinceName}، ${job.districtName}`,
        `فرصة عمل في ${job.provinceName}، ${job.districtName}.`,
      );
  await sendSharePage(req, res, title, description);
});

router.get("/seeker/:id", async (req, res): Promise<void> => {
  const id = Number.parseInt(req.params.id, 10);
  if (!Number.isInteger(id) || id < 1) {
    await sendSharePage(
      req,
      res,
      "وظائف سوريا",
      "منصة الوظائف والباحثين عن عمل في المحافظات السورية.",
      404,
    );
    return;
  }

  const [seeker] = await db
    .select({
      name: jobSeekersTable.name,
      profession: jobSeekersTable.profession,
      bio: jobSeekersTable.bio,
      provinceName: provincesTable.name,
      districtName: districtsTable.name,
      expiresAt: jobSeekersTable.expiresAt,
      isHidden: jobSeekersTable.isHidden,
    })
    .from(jobSeekersTable)
    .innerJoin(
      districtsTable,
      eq(jobSeekersTable.districtId, districtsTable.id),
    )
    .innerJoin(provincesTable, eq(districtsTable.provinceId, provincesTable.id))
    .where(eq(jobSeekersTable.id, id));

  if (!seeker || seeker.isHidden) {
    await sendSharePage(
      req,
      res,
      "ملف غير متاح — وظائف سوريا",
      "هذا الملف غير متاح حالياً.",
      404,
    );
    return;
  }

  const expired = seeker.expiresAt.getTime() <= Date.now();
  const title = expired
    ? `انتهى ملف ${seeker.name} — وظائف سوريا`
    : `${seeker.name}، ${seeker.profession} — وظائف سوريا`;
  const description = expired
    ? `انتهت مدة ملف ${seeker.name} للباحث عن عمل.`
    : cleanDescription(
        `${seeker.profession}. ${seeker.bio} ${seeker.provinceName}، ${seeker.districtName}`,
        `${seeker.profession} في ${seeker.provinceName}، ${seeker.districtName}.`,
      );
  await sendSharePage(req, res, title, description);
});

export default router;
