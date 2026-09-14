import { DatabaseSync } from 'node:sqlite';
import { mkdir, readFile, writeFile, readdir, unlink } from 'node:fs/promises';
import path from 'node:path';

// Shared SQLite adapter: disk for development, memory for the portable PostgreSQL projection.
// The Sites Worker receives managed D1/R2 bindings directly.
export async function localEnvironment(directory, { memory=false }={}) {
  await mkdir(directory,{recursive:true});
  const sqlite = new DatabaseSync(memory?':memory:':path.join(directory,'world.sqlite'));
  sqlite.exec('PRAGMA foreign_keys = ON');
  sqlite.exec('CREATE TABLE IF NOT EXISTS _local_migrations (name TEXT PRIMARY KEY)');
  const migrations = path.resolve(import.meta.dirname,'../drizzle');
  for(const name of (await readdir(migrations)).filter(n=>n.endsWith('.sql')).sort()) {
    if(sqlite.prepare('SELECT name FROM _local_migrations WHERE name=?').get(name))continue;
    sqlite.exec('BEGIN IMMEDIATE');
    try { sqlite.exec(await readFile(path.join(migrations,name),'utf8'));sqlite.prepare('INSERT INTO _local_migrations VALUES (?)').run(name);sqlite.exec('COMMIT'); }
    catch(e){sqlite.exec('ROLLBACK');throw e;}
  }
  class Query {
    constructor(sql,values=[]){this.sql=sql;this.values=values;}
    bind(...values){return new Query(this.sql,values);}
    async first(column){const row=sqlite.prepare(this.sql).get(...this.values);return row?(column?row[column]:{...row}):null;}
    async all(){return {success:true,results:sqlite.prepare(this.sql).all(...this.values).map(r=>({...r})),meta:{}};}
    async run(){return this.sync();}
    sync(){const result=sqlite.prepare(this.sql).run(...this.values);return{success:true,results:[],meta:{changes:Number(result.changes),last_row_id:Number(result.lastInsertRowid)}};}
  }
  const DB={prepare:sql=>new Query(sql),async batch(queries){sqlite.exec('BEGIN IMMEDIATE');try{const out=queries.map(q=>q.sync());sqlite.exec('COMMIT');return out;}catch(e){sqlite.exec('ROLLBACK');throw e;}}};
  const blobs=new Map();
  const bucketPath=path.resolve(directory,'skins');
  const blobFile=key=>{const file=path.resolve(bucketPath,key);if(!file.startsWith(bucketPath+path.sep))throw Error('Invalid object key');return file;};
  const BUCKET={
    async put(key,bytes){if(memory){blobs.set(key,new Uint8Array(bytes));return;}const file=blobFile(key);await mkdir(path.dirname(file),{recursive:true});await writeFile(file,new Uint8Array(bytes));},
    async get(key){try{const data=memory?blobs.get(key):await readFile(blobFile(key));return data?{body:data}:null;}catch(e){if(e.code==='ENOENT')return null;throw e;}},
    async delete(key){if(memory){blobs.delete(key);return;}try{await unlink(blobFile(key));}catch(e){if(e.code!=='ENOENT')throw e;}}
  };
  return{DB,BUCKET,sqlite,close:()=>sqlite.close()};
}
