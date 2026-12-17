const esbuild = require('esbuild');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');

async function build() {
  await esbuild.build({
    entryPoints: [path.join(root, 'src', 'index.jsx')],
    bundle: true,
    format: 'esm',
    target: ['es2022'],
    outfile: path.join(root, 'public', 'admin.js'),
    external: [
      'https://www.gstatic.com/*',
      './firebase-config.js'
    ],
    alias: {
      react: 'preact/compat',
      'react-dom': 'preact/compat',
      'react-dom/client': 'preact/compat',
    },
    define: {
      'process.env.NODE_ENV': '"production"'
    },
    banner: {
      js: 'if(typeof queueMicrotask==="undefined"){const qm=(fn)=>Promise.resolve().then(fn);try{window.queueMicrotask=qm;}catch{}try{globalThis.queueMicrotask=qm;}catch{}}'
    },
    minify: true,
    treeShaking: true,
    legalComments: 'eof',
  });

  await esbuild.build({
    entryPoints: [path.join(root, 'src', 'styles', 'app.css')],
    bundle: true,
    outfile: path.join(root, 'public', 'admin.css'),
  });
  await esbuild.build({
    entryPoints: [path.join(root, 'src', 'styles', 'app.css')],
    bundle: true,
    minify: true,
    outfile: path.join(root, 'dist', 'admin.css'),
  });
  fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
  for (const name of ['connect.html', 'connect.js', 'connect.css']) {
    fs.copyFileSync(path.join(root, 'public', name), path.join(root, 'dist', name));
  }
  for (const name of ['index.html', 'admin.js', 'model.js', 'firebase-config.js', 'google-signin.html', 'google-signin.js', 'google-signin.css', 'google-callback.html', 'tv.html', 'tv.js', 'tv.css', 'manifest.webmanifest', 'sw.js', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'meflix-logo.png']) {
    fs.copyFileSync(path.join(root, 'public', name), path.join(root, 'dist', name));
  }
  console.log('Admin React assets built successfully in public/ and dist/');

  // Bundle serverless API handler for Vercel to eliminate runtime ESM require conflicts (jwks-rsa / jose)
  await esbuild.build({
    entryPoints: [path.join(root, 'lib', 'admin-handler-entry.cjs')],
    bundle: true,
    platform: 'node',
    target: ['node20'],
    format: 'cjs',
    outfile: path.join(root, 'api', 'admin', '[action].js'),
    external: ['@google-cloud/firestore'],
    minify: true,
  });
  console.log('Serverless admin handler bundled successfully in api/admin/[action].js');
  await esbuild.build({
    entryPoints: [path.join(root, 'lib', 'tv-handler-entry.cjs')],
    bundle: true,
    platform: 'node',
    target: ['node24'],
    format: 'cjs',
    outfile: path.join(root, 'api', 'tv', '[action].js'),
    external: ['@google-cloud/firestore'],
    minify: true,
  });
  console.log('Serverless TV handler bundled successfully in api/tv/[action].js');
}

build().catch(err => {
  console.error('Build failed:', err);
  process.exit(1);
});
