import { readFile } from "node:fs/promises";
import path from "node:path";

export const metadata = { title: "Scorecard methodology" };
export const dynamic = "force-static";

export default async function MethodologyPage() {
  const copy = await readFile(
    path.join(process.cwd(), "METHODOLOGY.md"),
    "utf8",
  );
  return (
    <article className="mx-auto max-w-3xl px-6 py-14 leading-7">
      {copy
        .trim()
        .split(/\n\s*\n/)
        .map((block) => {
          if (block.startsWith("# "))
            return (
              <h1 className="mb-5 font-serif text-5xl" key={block}>
                {block.slice(2)}
              </h1>
            );
          if (block.startsWith("## "))
            return (
              <h2
                id={block.slice(3).toLowerCase().replaceAll(" ", "-")}
                className="mb-3 mt-10 font-serif text-3xl"
                key={block}
              >
                {block.slice(3)}
              </h2>
            );
          return (
            <p className="mb-4" key={block}>
              {block}
            </p>
          );
        })}
    </article>
  );
}
