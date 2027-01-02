import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

const [from = '.local/render', ...only] = process.argv.slice(2);
const SIZES = { lg: [840, 84], sm: [560, 70] };
const names = fs.readdirSync(from).filter((name) => fs.statSync(path.join(from, name)).isDirectory() && (!only.length || only.includes(name)));

for (const name of names) {
  const files = fs.readdirSync(path.join(from, name)).filter((file) => file.endsWith('.jpg')).sort();
  let bytes = 0;
  for (const [size, [width, quality]] of Object.entries(SIZES)) {
    const folder = path.join('public/worlds', name, size);
    fs.mkdirSync(folder, { recursive: true });
    const written = await Promise.all(files.map((file, index) => sharp(path.join(from, name, file)).resize(width).webp({ quality }).toFile(path.join(folder, `${String(index).padStart(3, '0')}.webp`))));
    if (size === 'sm') bytes = written.reduce((sum, { size: weight }) => sum + weight, 0);
  }
  console.log(`${name}: ${files.length} frames, ${Math.round(bytes / 1024)} KB on a phone`);
}
