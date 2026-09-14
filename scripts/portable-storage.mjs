import {localEnvironment} from './local-runtime.mjs';
import {Client} from 'pg';
import {randomUUID} from 'node:crypto';

const quote=s=>'"'+s.replaceAll('"','""')+'"';
export async function portableStorage({directory,databaseUrl,production=false}){
 if(production&&!databaseUrl)throw Error('Set DATABASE_URL to a persistent PostgreSQL database before publishing.');
 const env=await localEnvironment(directory,{memory:!!databaseUrl}),db=env.sqlite;
 db.exec(`CREATE TABLE IF NOT EXISTS accounts(id TEXT PRIMARY KEY,name TEXT NOT NULL UNIQUE,password_hash TEXT NOT NULL,created_at INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,account_id TEXT NOT NULL,expires_at INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS skin_objects(key TEXT PRIMARY KEY,data BLOB NOT NULL);`);
 env.BUCKET={async put(key,bytes){db.prepare('INSERT INTO skin_objects(key,data) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET data=excluded.data').run(key,Buffer.from(bytes));},async get(key){const row=db.prepare('SELECT data FROM skin_objects WHERE key=?').get(key);return row?{body:row.data}:null;},async delete(key){db.prepare('DELETE FROM skin_objects WHERE key=?').run(key);}};
 let remote=null,flushing=null,failed=false,durableSerial=0;const owner=randomUUID();
 const tables=db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '\\_%' ESCAPE '\\'").all().map(r=>r.name),schemas=new Map();
 for(const table of tables){const columns=db.prepare(`PRAGMA table_info(${quote(table)})`).all();schemas.set(table,{columns,pk:columns.filter(c=>c.pk).sort((a,b)=>a.pk-b.pk).map(c=>c.name)});}
 if(databaseUrl){
  remote=new Client({connectionString:databaseUrl,connectionTimeoutMillis:10000});await remote.connect();
  // A new deployment claims the writer lease; the previous process can no longer checkpoint stale state.
  await remote.query('CREATE TABLE IF NOT EXISTS everwild_writer(id integer PRIMARY KEY,owner text NOT NULL)');
  await remote.query('INSERT INTO everwild_writer(id,owner) VALUES(1,$1) ON CONFLICT(id) DO UPDATE SET owner=excluded.owner',[owner]);
  for(const [table,{columns,pk}]of schemas){const defs=columns.map(c=>`${quote(c.name)} ${c.type==='BLOB'?'bytea':c.type==='INTEGER'?'bigint':'text'}${c.notnull?' NOT NULL':''}`);defs.push(`PRIMARY KEY(${pk.map(quote).join(',')})`);await remote.query(`CREATE TABLE IF NOT EXISTS ${quote(table)}(${defs.join(',')})`);}
  const restores=[];for(const [table,schema]of schemas){const result=await remote.query(`SELECT * FROM ${quote(table)}`);restores.push([table,schema,result.rows]);}
  db.exec('PRAGMA foreign_keys=OFF;BEGIN');try{for(const [table,{columns},rows]of restores){db.exec(`DELETE FROM ${quote(table)}`);const insert=db.prepare(`INSERT INTO ${quote(table)}(${columns.map(c=>quote(c.name)).join(',')}) VALUES(${columns.map(()=>'?').join(',')})`);for(const row of rows)insert.run(...columns.map(c=>c.type==='INTEGER'&&row[c.name]!==null?Number(row[c.name]):row[c.name]));}db.exec('COMMIT;PRAGMA foreign_keys=ON');}catch(e){db.exec('ROLLBACK;PRAGMA foreign_keys=ON');throw e;}
 }
 db.exec('CREATE TEMP TABLE _pending_store(table_name TEXT NOT NULL,row_key TEXT NOT NULL,serial INTEGER NOT NULL,PRIMARY KEY(table_name,row_key));CREATE TEMP TABLE _store_serial(n INTEGER);INSERT INTO _store_serial VALUES(0);');
 if(remote)for(const [table,{pk}]of schemas)for(const op of ['INSERT','UPDATE','DELETE']){const row=op==='DELETE'?'OLD':'NEW';db.exec(`CREATE TEMP TRIGGER ${quote('_persist_'+table+'_'+op)} AFTER ${op} ON ${quote(table)} BEGIN UPDATE _store_serial SET n=n+1;INSERT INTO _pending_store VALUES('${table}',json_array(${pk.map(k=>row+'.'+quote(k)).join(',')}),(SELECT n FROM _store_serial)) ON CONFLICT(table_name,row_key) DO UPDATE SET serial=excluded.serial;END;`);}
 async function checkpoint(){if(!remote)return;if(flushing)return flushing;flushing=(async()=>{
  const changes=db.prepare('SELECT * FROM _pending_store ORDER BY serial').all(),through=db.prepare('SELECT n FROM _store_serial').get().n;if(!changes.length){durableSerial=through;return;}
  const records=changes.map(c=>{const schema=schemas.get(c.table_name),key=JSON.parse(c.row_key),row=db.prepare(`SELECT * FROM ${quote(c.table_name)} WHERE ${schema.pk.map(k=>quote(k)+'=?').join(' AND ')}`).get(...key);return{c,schema,key,row};});
  await remote.query('BEGIN');try{const lease=await remote.query('SELECT owner FROM everwild_writer WHERE id=1 FOR UPDATE');if(lease.rows[0]?.owner!==owner){failed=true;throw Error('Another server deployment owns this database.');}for(const {c,schema,key,row}of records){const names=schema.columns.map(c=>c.name);if(row)await remote.query(`INSERT INTO ${quote(c.table_name)}(${names.map(quote).join(',')}) VALUES(${names.map((_,i)=>'$'+(i+1)).join(',')}) ON CONFLICT(${schema.pk.map(quote).join(',')}) DO UPDATE SET ${names.filter(n=>!schema.pk.includes(n)).map(n=>quote(n)+'=excluded.'+quote(n)).join(',')}`,names.map(n=>row[n]));else await remote.query(`DELETE FROM ${quote(c.table_name)} WHERE ${schema.pk.map((n,i)=>quote(n)+'=$'+(i+1)).join(' AND ')}`,key);}await remote.query('COMMIT');for(const {c}of records)db.prepare('DELETE FROM _pending_store WHERE table_name=? AND row_key=? AND serial=?').run(c.table_name,c.row_key,c.serial);durableSerial=Math.max(durableSerial,through);env.lastCheckpoint=Date.now();}catch(error){await remote.query('ROLLBACK');throw error;}
 })().finally(()=>flushing=null);return flushing;}
 // A caller waits for its own writes even when an older checkpoint is already in flight.
 async function flush(){if(!remote)return;const target=db.prepare('SELECT n FROM _store_serial').get().n;while(durableSerial<target)await checkpoint();}
 env.flush=flush;env.durable=!!remote;env.lastCheckpoint=Date.now();env.storageHealthy=()=>!failed&&(!remote||Date.now()-env.lastCheckpoint<15000||!db.prepare('SELECT 1 FROM _pending_store LIMIT 1').get());
 const timer=setInterval(()=>flush().catch(e=>{console.error('Storage checkpoint failed:',e.message);}),1000);timer.unref();
 const close=env.close;env.close=async()=>{clearInterval(timer);await flushing;while(remote&&db.prepare('SELECT 1 FROM _pending_store LIMIT 1').get())await flush();await remote?.end();close();};return env;
}
