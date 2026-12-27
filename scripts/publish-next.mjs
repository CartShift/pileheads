import fs from 'node:fs';
import path from 'node:path';
import {publishPwaWorker} from './build-pwa-offline.mjs';

const root = path.resolve('vercel-static');
const source = path.resolve('apps/web/out');
for (const route of ['index','play','stack','how-to-play','deck','profile','quick-play','privacy','terms','impressum','shop','commerce-admin','control-center','try','join','qr/retail','qr/creator','redeem','qr-admin']) {
  if (!fs.statSync(path.join(source, route + '.html')).isFile()) throw new Error('Next export missing required route: ' + route);
}
if (!fs.existsSync(path.join(source, '_next'))) throw new Error('Next export missing fingerprinted assets');
for (const name of fs.readdirSync(source)) {
  fs.cpSync(path.join(source,name),path.join(root,name),{recursive:true,force:true});
}
// Reject accidental reintroduction of the retired tabletop.
for (const name of ['index.html','app.js','online.js','classic-clean.css','classic-premium.css']) {
  if (fs.existsSync(path.join(root,'pilehead',name))) throw new Error('Retired Classic asset published: '+name);
}
const index=publishPwaWorker(root,{
  pwaEnabled:process.env.NEXT_PUBLIC_PILEHEADS_PWA==='1',
  offlineEnabled:process.env.NEXT_PUBLIC_PILEHEADS_OFFLINE==='1',
  template:path.resolve('scripts/pwa-offline-worker.js')
});
if(process.env.NEXT_PUBLIC_PILEHEADS_PWA==='1'){
  fs.appendFileSync(path.join(root,'pwa-sw.js'),'\n'+fs.readFileSync(path.resolve('scripts/pwa-push-worker.js'),'utf8'));
}
if(index)console.log('Published opt-in offline snapshot '+index.version+' ('+index.totalBytes+' bytes)');
console.log('Published Next.js as the only tabletop and homepage');
