import fs from "node:fs";
import path from "node:path";

const ROOT = path.join(process.cwd(), "src");
const SKIP_FILES = /variables\.scss$/;

const FACTOR = 1.6;

function scaleRem(content) {
  return content.replace(/(-?\d*\.?\d+)rem\b/g, (match, num) => {
    const v = parseFloat(num);
    if (Number.isNaN(v)) return match;
    const next = Math.round(v * FACTOR * 10000) / 10000;
    const text = Number.isInteger(next) ? String(next) : String(next).replace(/\.?0+$/, "");
    return `${text}rem`;
  });
}

function walk(dir) {
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    const rel = path.relative(process.cwd(), full).replace(/\\/g, "/");
    if (fs.statSync(full).isDirectory()) walk(full);
    else if (name.endsWith(".scss") && !SKIP_FILES.test(rel)) {
      const before = fs.readFileSync(full, "utf8");
      const after = scaleRem(before);
      if (before !== after) {
        fs.writeFileSync(full, after);
        console.log("updated", rel);
      }
    }
  }
}

walk(ROOT);