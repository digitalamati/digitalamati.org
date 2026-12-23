'use strict';
// Builds public/**/*.min.{js,css} and public/vendor (replaces the old Gruntfile).
const fs = require('fs'), path = require('path'), less = require('less'), { minify } = require('terser');
const nm = p => path.join(__dirname, 'node_modules', p), pub = p => path.join(__dirname, 'public', p);
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e =>
  e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);

async function js(out, files) {
  const src = files.map(f => fs.readFileSync(f, 'utf8')).join('\n;\n');
  fs.writeFileSync(out, (await minify(src)).code);
}
async function css(out, files) {
  let all = '';
  for (const f of files) {
    all += (await less.render(fs.readFileSync(f, 'utf8'), { filename: f, compress: true, math: 'always' })).css;
  }
  fs.writeFileSync(out, all);
}

(async () => {
  for (const [from, to] of [['bootstrap/less', 'bootstrap/less'], ['bootstrap/fonts', 'bootstrap/fonts'],
    ['font-awesome/less', 'font-awesome/less'], ['font-awesome/fonts', 'font-awesome/fonts']]) {
    fs.cpSync(nm(from), pub('vendor/' + to), { recursive: true });
  }
  await js(pub('layouts/core.min.js'), [
    'jquery/dist/jquery.js', 'jquery.cookie/jquery.cookie.js', 'underscore/underscore.js', 'backbone/backbone.js',
    ...['affix', 'alert', 'button', 'carousel', 'collapse', 'dropdown', 'modal', 'tooltip', 'popover',
      'scrollspy', 'tab', 'transition'].map(n => `bootstrap/js/${n}.js`), 'moment/moment.js'
  ].map(nm).concat(pub('layouts/core.js')));
  await js(pub('layouts/ie-sucks.min.js'), [nm('html5shiv/dist/html5shiv.js'), nm('respond.js/src/respond.js'), pub('layouts/ie-sucks.js')]);
  await js(pub('layouts/admin.min.js'), [pub('layouts/admin.js')]);
  await css(pub('layouts/core.min.css'), ['less/bootstrap-build.less', 'less/font-awesome-build.less', 'layouts/core.less'].map(pub));
  await css(pub('layouts/admin.min.css'), [pub('layouts/admin.less')]);
  for (const f of walk(pub('views'))) {
    if (f.endsWith('.js') && !f.endsWith('.min.js')) { await js(f.replace(/\.js$/, '.min.js'), [f]); }
    if (f.endsWith('.less')) { await css(f.replace(/\.less$/, '.min.css'), [f]); }
  }
})().catch(e => { console.error(e); process.exit(1); });
