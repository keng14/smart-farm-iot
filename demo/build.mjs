// Builds the static demo (index.html at the repo root) that GitHub Pages serves.
// The real app needs a server; this demo answers /api/* in the browser with simulated data (see demo/entry.js).
//   npm run demo
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';

const here = (p) => new URL(p, import.meta.url).pathname;
const { outputFiles } = await build({
  entryPoints: [here('entry.js')], bundle: true, minify: true, format: 'iife', write: false, jsx: 'automatic', loader: { '.js': 'jsx' },
  alias: { 'next/dynamic': here('dynamic-shim.js'), 'node:crypto': here('crypto-shim.js') },
  external: ['node:sqlite'], define: { 'process.env.NODE_ENV': '"production"' },
});
const css = readFileSync(here('../app/globals.css'), 'utf8');
const js = outputFiles[0].text.replaceAll('</script', '<\\/script');
writeFileSync(here('../index.html'), `<!DOCTYPE html>
<html lang="th">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#17402a">
<title>ฟาร์มอัจฉริยะ · Smart Farm (demo)</title>
<style>
${css}
</style>
</head>
<body>
<div id="root"></div>
<script>${js}</script>
</body>
</html>
`);
console.log('index.html written');
