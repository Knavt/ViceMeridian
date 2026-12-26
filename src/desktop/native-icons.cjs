// Read the existing game blips at build time. The Windows executable and the
// compressed web catalog are self-contained even on an older portable install.
const fs=require('node:fs'),path=require('node:path');
module.exports=function nativeIcons(){
  const dir=path.resolve(__dirname,'../../data/icons');
  return Object.fromEntries(fs.readdirSync(dir).filter(s=>/^blip_[a-z0-9_]+\.png$/.test(s)).sort()
    .map(file=>[file,'data:image/png;base64,'+fs.readFileSync(path.join(dir,file)).toString('base64')]));
};
