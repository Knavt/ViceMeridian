// Select one snapshot for the whole session, on both PC and paired phones.
// A missed update or an unreadable cache always falls back to the offline map.
const dbSource=fetch(DATA_BASE+'catalog/current.json',{cache:'no-store'})
 .then(r=>r.status===200?r.json():null)
 .then(db=>db?.schema===1&&db.compat===vmBuiltin.compat&&db.revision>vmBuiltin.revision&&
   ['catalog','pois','descriptions','labels_es','county_borders','i18n_en','streets'].every(k=>db[k])?db:null)
 .catch(()=>null);
async function vmData(key){
 const source=await dbSource;
 if(source)return source[key];
 const res=await fetch('./'+key+'.json');
 if(!res.ok)throw Error('Map data: '+key);
 return res.json();
}
const databaseInfo=dbSource.then(db=>{
 const {revision,digest,points}=db||vmBuiltin;
 return {revision,digest,points,remote:!!db};
});