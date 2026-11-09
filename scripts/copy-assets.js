import fs from "fs";
import path from "path";

function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });

  const entries = fs.readdirSync(src, { withFileTypes: true });

  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);

    if (entry.isDirectory()) {
      copyDir(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

copyDir(
  path.join(process.cwd(), "src/infrastructure/database/migrations"),
  path.join(process.cwd(), "dist/infrastructure/database/migrations"),
);

copyDir(
  path.join(process.cwd(), "src/infrastructure/swagger"),
  path.join(process.cwd(), "dist/infrastructure/swagger"),
);

console.log("Static assets copied to dist successfully");
