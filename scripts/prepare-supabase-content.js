import { access, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { birthdayContent } from "../server/birthdayContent.js";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const mediaDirectory = path.join(root, "private-media");
const privateDirectory = path.join(root, "private-data");
const sqlPath = path.join(privateDirectory, "supabase-content.sql");
const manifestPath = path.join(privateDirectory, "supabase-photo-manifest.txt");
const uploadedFiles = [];

const memories = await Promise.all(
  birthdayContent.memories.map(async (memory) => {
    const sourcePath = new URL(memory.src, "http://localhost").pathname;
    const prefix = "/private-media/";
    if (!sourcePath.startsWith(prefix)) {
      throw new Error(`Unexpected local photo path: ${memory.src}`);
    }

    const filename = decodeURIComponent(sourcePath.slice(prefix.length));
    if (!filename || filename.includes("/") || filename.includes("..")) {
      throw new Error(`Invalid local photo filename: ${memory.src}`);
    }

    await access(path.join(mediaDirectory, filename));
    uploadedFiles.push(filename);
    const { src, ...metadata } = memory;
    return { ...metadata, storagePath: `photos/${filename}` };
  }),
);

const content = JSON.stringify({ ...birthdayContent, memories });
let delimiter = "birthday_content";
while (content.includes(`$${delimiter}$`)) delimiter += "_";

const sql = [
  "insert into public.birthday_content (id, content)",
  `values ('main', $${delimiter}$${content}$${delimiter}$::jsonb)`,
  "on conflict (id) do update set content = excluded.content;",
  "",
].join("\n");

await mkdir(privateDirectory, { recursive: true });
await writeFile(sqlPath, sql, "utf8");
await writeFile(
  manifestPath,
  `${[...new Set(uploadedFiles)].map((filename) => `private-media/${filename}`).join("\n")}\n`,
  "utf8",
);

console.log(`Prepared ${memories.length} private photo entries.`);
console.log(`Run the generated SQL in the Supabase SQL Editor: ${sqlPath}`);
console.log(`Upload only the listed files to birthday-private/photos: ${manifestPath}`);
