import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
const source=readFileSync(new URL('../src/index.js',import.meta.url),'utf8');
function setup(){
 const sqlite=new DatabaseSync(':memory:');
 const messages=[];
 const db={prepare(sql){const stmt=sqlite.prepare(sql);let args=[];const q={bind(...v){args=v;return q},async run(){return {meta:{changes:Number(stmt.run(...args).changes)}}},async first(){return stmt.get(...args)??null},async all(){return {results:stmt.all(...args)}}};return q},async batch(queries){sqlite.exec('BEGIN');try{const results=[];for(const q of queries)results.push(await q.run());sqlite.exec('COMMIT');return results}catch(e){sqlite.exec('ROLLBACK');throw e}}};
 const worker=new Function('fetch',source.replace('export default','return'))(async(url,options)=>{assert.match(url,/api\.telegram\.org/);messages.push(JSON.parse(options.body));return {ok:true,status:200}});
 const env={DB:db,BOT_TOKEN:'fake',WEBHOOK_SECRET:'test',ADMIN_ID:'99'};
 let seq=0;
 const send=async(id,text,update=++seq)=>{const res=await worker.fetch(new Request('https://test.invalid',{method:'POST',headers:{'X-Telegram-Bot-Api-Secret-Token':'test'},body:JSON.stringify({update_id:update,message:{from:{id},chat:{id,type:'private'},text}})}),env);assert.equal(res.status,200);assert.equal(sqlite.prepare("SELECT count(*) n FROM sqlite_master WHERE name='game_errors'").get().n?sqlite.prepare('SELECT count(*) n FROM game_errors').get().n:0,0);return messages.at(-1)?.text};
 const player=id=>sqlite.prepare('SELECT * FROM players WHERE id=?').get(id);
 return {worker,env,send,player,sqlite};
}
test('webhook rejects unauthorized requests',async()=>{const {worker,env}=setup();assert.equal((await worker.fetch(new Request('https://test.invalid',{method:'POST'}),env)).status,403)});
test('registration, work, cooldown and duplicate update',async()=>{const {send,player}=setup();await send(1,'Артём Соколов');assert.equal(player(1).money,1500);await send(1,'Заработок',100);assert.equal(player(1).money,1850);assert.equal(player(1).xp,10);await send(1,'Заработок',100);await send(1,'Заработок');assert.equal(player(1).money,1850)});
test('registered transfer preserves total and rejects overdraft',async()=>{const {send,player}=setup();await send(1,'Артём Соколов');await send(2,'Иван Петров');await send(1,'/pay 2 500');assert.equal(player(1).money,1000);assert.equal(player(2).money,2000);await send(1,'/pay 2 99999');assert.equal(player(1).money,1000);assert.equal(player(2).money,2000)});

test('bank deposits and withdrawals preserve money',async()=>{const {send,player,sqlite}=setup();await send(1,'Артём Соколов');await send(1,'/openbank');await send(1,'/deposit 1000');const bank=()=>sqlite.prepare('SELECT * FROM bank_accounts WHERE id=1').get();assert.equal(player(1).money,500);assert.equal(bank().balance,1000);await send(1,'/withdraw 2000');assert.equal(bank().balance,1000);await send(1,'/withdraw 500');assert.equal(player(1).money,1000);assert.equal(bank().balance,500)});
test('mature savings redeemed only once',async()=>{const {send,sqlite}=setup();await send(1,'Артём Соколов');await send(1,'/openbank');await send(1,'/deposit 1000');await send(1,'/save 1000');const bank=()=>sqlite.prepare('SELECT * FROM bank_accounts WHERE id=1').get();assert.equal(bank().deposit,1000);await send(1,'/redeem');assert.equal(bank().deposit,1000);sqlite.exec('UPDATE bank_accounts SET maturity=1');await send(1,'/redeem');assert.equal(bank().balance,1010);await send(1,'/redeem');assert.equal(bank().balance,1010)});
test('free document issued only once',async()=>{const {send,sqlite,player}=setup();await send(1,'Артём Соколов');await send(1,'Оформить документ 1');await send(1,'Оформить документ 1');assert.equal(sqlite.prepare('SELECT count(*) n FROM documents WHERE id=1 AND kind=0').get().n,1);assert.equal(player(1).money,1500)});
