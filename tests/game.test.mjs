import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
const source=readFileSync(new URL('../src/index.js',import.meta.url),'utf8');
function setup(){
 const sqlite=new DatabaseSync(':memory:');
 const messages=[];
 let queue=Promise.resolve();
 const db={prepare(sql){const stmt=sqlite.prepare(sql);let args=[];const q={bind(...v){args=v;return q},run(){return {meta:{changes:Number(stmt.run(...args).changes)}}},async first(){return stmt.get(...args)??null},async all(){return {results:stmt.all(...args)}}};return q},async batch(queries){const task=queue.then(async()=>{sqlite.exec('BEGIN');try{const results=[];for(const q of queries)results.push(q.run());sqlite.exec('COMMIT');return results}catch(e){sqlite.exec('ROLLBACK');throw e}});queue=task.catch(()=>{});return task}};
 const worker=new Function('fetch',source.replace('export default','return'))(async(url,options)=>{assert.match(url,/api\.telegram\.org/);messages.push(JSON.parse(options.body));return {ok:true,status:200}});
 const env={DB:db,BOT_TOKEN:'fake',WEBHOOK_SECRET:'test',ADMIN_ID:'99'};
 let seq=0;
 const send=async(id,text,update=++seq)=>{const res=await worker.fetch(new Request('https://test.invalid',{method:'POST',headers:{'X-Telegram-Bot-Api-Secret-Token':'test'},body:JSON.stringify({update_id:update,message:{from:{id},chat:{id,type:'private'},text}})}),env);assert.equal(res.status,200);assert.equal(sqlite.prepare("SELECT count(*) n FROM sqlite_master WHERE name='game_errors'").get().n?sqlite.prepare('SELECT count(*) n FROM game_errors').get().n:0,0);return messages.at(-1)?.text};
 const player=id=>sqlite.prepare('SELECT * FROM players WHERE id=?').get(id);
 return {worker,env,send,player,sqlite,lastKeyboard:()=>messages.at(-1)?.reply_markup?.keyboard};
}
test('webhook rejects unauthorized requests',async()=>{const {worker,env}=setup();assert.equal((await worker.fetch(new Request('https://test.invalid',{method:'POST'}),env)).status,403)});
test('registration, work, cooldown and duplicate update',async()=>{const {send,player}=setup();await send(1,'Артём Соколов');assert.equal(player(1).money,1500);await send(1,'Заработок',100);assert.equal(player(1).money,1850);assert.equal(player(1).xp,10);await send(1,'Заработок',100);await send(1,'Заработок');assert.equal(player(1).money,1850)});
test('registered transfer preserves total and rejects overdraft',async()=>{const {send,player}=setup();await send(1,'Артём Соколов');await send(2,'Иван Петров');await send(1,'/pay 2 500');assert.equal(player(1).money,1000);assert.equal(player(2).money,2000);await send(1,'/pay 2 99999');assert.equal(player(1).money,1000);assert.equal(player(2).money,2000)});

test('bank deposits and withdrawals preserve money',async()=>{const {send,player,sqlite}=setup();await send(1,'Артём Соколов');await send(1,'/openbank');await send(1,'/deposit 1000');const bank=()=>sqlite.prepare('SELECT * FROM bank_accounts WHERE id=1').get();assert.equal(player(1).money,500);assert.equal(bank().balance,1000);await send(1,'/withdraw 2000');assert.equal(bank().balance,1000);await send(1,'/withdraw 500');assert.equal(player(1).money,1000);assert.equal(bank().balance,500)});
test('mature savings redeemed only once',async()=>{const {send,sqlite}=setup();await send(1,'Артём Соколов');await send(1,'/openbank');await send(1,'/deposit 1000');await send(1,'/save 1000');const bank=()=>sqlite.prepare('SELECT * FROM bank_accounts WHERE id=1').get();assert.equal(bank().deposit,1000);await send(1,'/redeem');assert.equal(bank().deposit,1000);sqlite.exec('UPDATE bank_accounts SET maturity=1');await send(1,'/redeem');assert.equal(bank().balance,1010);await send(1,'/redeem');assert.equal(bank().balance,1010)});
test('free document issued only once',async()=>{const {send,sqlite,player}=setup();await send(1,'Артём Соколов');await send(1,'Оформить документ 1');await send(1,'Оформить документ 1');assert.equal(sqlite.prepare('SELECT count(*) n FROM documents WHERE id=1 AND kind=0').get().n,1);assert.equal(player(1).money,1500)});

test('business requires INN and pays daily income only once',async()=>{const {send,player,sqlite}=setup();await send(1,'Артём Соколов');sqlite.exec('UPDATE players SET money=20000');await send(1,'/biz1');assert.equal(player(1).money,20000);await send(1,'Оформить документ 1');await send(1,'/biz1');assert.equal(player(1).money,10000);await send(1,'/biz1');assert.equal(player(1).money,10000);sqlite.exec("UPDATE business SET claimed=claimed-86400");await send(1,'/collect');assert.equal(player(1).money,10200);await send(1,'/collect');assert.equal(player(1).money,10200)});
test('car confirmation and resale cannot be repeated',async()=>{const {send,player,sqlite}=setup();await send(1,'Артём Соколов');sqlite.exec('UPDATE players SET money=10000');await send(1,'Купить авто велосипед');assert.equal(player(1).money,10000);await send(1,'Подтвердить покупку');assert.equal(player(1).money,8000);assert.equal(player(1).car,'велосипед');await send(1,'Подтвердить покупку');assert.equal(player(1).money,8000);await send(1,'Продать машину');assert.equal(player(1).money,9400);await send(1,'Продать машину');assert.equal(player(1).money,9400)});
test('selling nonexistent goods cannot create money',async()=>{const {send,player}=setup();await send(1,'Артём Соколов');await send(1,'/sell1');assert.equal(player(1).money,1500);await send(1,'/buy1');assert.ok(player(1).money<1500);await send(1,'/sell1');const balance=player(1).money;assert.ok(balance<1500);await send(1,'/sell1');assert.equal(player(1).money,balance)});

test('travel requires passport and grants experience once',async()=>{const {send,player,sqlite}=setup();await send(1,'Артём Соколов');sqlite.exec('UPDATE players SET money=20000');await send(1,'Поездка 1');assert.equal(player(1).money,20000);await send(1,'Оформить документ 5');await send(1,'Поездка 1');assert.equal(player(1).money,10000);await send(1,'Поездка 1');assert.equal(player(1).money,10000);await send(1,'Завершить поездку');assert.equal(player(1).xp,0);sqlite.exec('UPDATE life_progress SET trip=1');await send(1,'Завершить поездку');assert.equal(player(1).xp,25);await send(1,'Завершить поездку');assert.equal(player(1).xp,25)});
test('weapon purchase requires fictional license and cannot duplicate',async()=>{const {send,player,sqlite}=setup();await send(1,'Артём Соколов');sqlite.exec('UPDATE players SET money=40000');await send(1,'Купить оружие 2');assert.equal(player(1).money,40000);await send(1,'Оформить документ 6');await send(1,'Купить оружие 2');assert.equal(player(1).money,15000);await send(1,'Купить оружие 2');assert.equal(player(1).money,15000);assert.equal(sqlite.prepare('SELECT count(*) n FROM game_weapons WHERE id=1').get().n,1)});
test('event decision is single use',async()=>{const {send,player,sqlite}=setup();await send(1,'Артём Соколов');await send(1,'События');sqlite.exec('UPDATE living_events SET scene=3,actor=0,place=0,amount=500,nonce=7');await send(1,'Решение 7 1');assert.equal(player(1).money,2000);assert.equal(player(1).xp,5);await send(1,'Решение 7 1');assert.equal(player(1).money,2000);assert.equal(player(1).xp,5)});

test('home confirmation is single use',async()=>{const {send,player,sqlite}=setup();await send(1,'Артём Соколов');sqlite.exec('UPDATE players SET money=50000');await send(1,'Купить жильё своя комната');assert.equal(player(1).money,50000);await send(1,'Подтвердить жильё');assert.equal(player(1).money,25000);assert.equal(player(1).home,'своя комната');await send(1,'Подтвердить жильё');assert.equal(player(1).money,25000)});
test('imports require arrival and correct country',async()=>{const {send,player,sqlite}=setup();await send(1,'Артём Соколов');sqlite.exec('UPDATE players SET money=30000');await send(1,'Оформить документ 5');await send(1,'Поездка 1');await send(1,'Импорт 15 2');assert.equal(player(1).money,20000);sqlite.exec('UPDATE life_progress SET trip=1');await send(1,'Импорт 19 1');assert.equal(player(1).money,20000);await send(1,'Импорт 15 2');assert.equal(player(1).money,16150);assert.equal(sqlite.prepare('SELECT qty FROM goods WHERE id=1 AND kind=14').get().qty,2);await send(1,'Завершить поездку');await send(1,'Импорт 15 1');assert.equal(player(1).money,16150)});
test('court appeal blocks payment and lawyer cannot charge twice',async()=>{const {send,player,sqlite}=setup();await send(1,'Артём Соколов');await send(1,'Полиция');sqlite.exec('UPDATE civic SET fine=500 WHERE id=1');await send(1,'Обжаловать штраф');await send(1,'Оплатить штраф');assert.equal(player(1).money,1500);await send(1,'Нанять адвоката');await send(1,'Нанять адвоката');assert.equal(player(1).money,1300);sqlite.exec('UPDATE appeals SET ready=1');await send(1,'Решение суда');assert.equal(sqlite.prepare('SELECT count(*) n FROM appeals').get().n,0);const fine=sqlite.prepare('SELECT fine FROM civic WHERE id=1').get().fine;assert.ok([0,500].includes(fine));await send(1,'Решение суда');assert.equal(sqlite.prepare('SELECT fine FROM civic WHERE id=1').get().fine,fine)});

test('bug reports are restricted to administrator and rate limited',async()=>{const {send,sqlite}=setup();await send(1,'Артём Соколов');await send(99,'Иван Петров');await send(1,'/bug Ошибка тестового меню');await send(1,'/bug Повторное обращение');assert.equal(sqlite.prepare('SELECT count(*) n FROM beta_reports').get().n,1);assert.match(await send(1,'/bugs'),/Нет доступа/);assert.match(await send(99,'/bugs'),/Ошибка тестового меню/)});
test('multiple registered players maintain independent balances',async()=>{const {send,player}=setup();for(let i=1;i<=5;i++)await send(i,'Иван Петров');for(let i=2;i<=5;i++)await send(1,'/pay '+i+' 300');assert.equal(player(1).money,300);await send(1,'/pay 2 301');assert.equal(player(1).money,300);for(let i=2;i<=5;i++)assert.equal(player(i).money,1800);assert.equal(Array.from({length:5},(_,i)=>player(i+1).money).reduce((a,b)=>a+b,0),7500)});
test('duplicate transfer update cannot debit twice',async()=>{const {send,player}=setup();await send(1,'Артём Соколов');await send(2,'Иван Петров');await send(1,'/pay 2 500',100);await send(1,'/pay 2 500',100);assert.equal(player(1).money,1000);assert.equal(player(2).money,2000)});

test('bug reports are private to administrator and rate limited',async()=>{const {send,sqlite}=setup();await send(1,'Артём Соколов');await send(99,'Иван Петров');await send(1,'/bug Проверка сообщения об ошибке');await send(1,'/bug Повторное сообщение об ошибке');assert.equal(sqlite.prepare('SELECT count(*) n FROM beta_reports').get().n,1);assert.match(await send(1,'/bugs'),/Нет доступа/);assert.match(await send(99,'/bugs'),/Проверка сообщения об ошибке/)});
test('multiple players cannot spend another player balance',async()=>{const {send,player}=setup();for(let i=1;i<=5;i++)await send(i,'Артём Соколов');for(let i=2;i<=5;i++)await send(i,'/pay 1 500');assert.equal(player(1).money,3500);for(let i=2;i<=5;i++){assert.equal(player(i).money,1000);await send(i,'/pay 1 1500');assert.equal(player(i).money,1000)}assert.equal(Array.from({length:5},(_,i)=>player(i+1).money).reduce((a,b)=>a+b,0),7500)});

test('concurrent salary requests pay only once',async()=>{const {send,player}=setup();await send(1,'Артём Соколов');await Promise.all(Array.from({length:20},()=>send(1,'Заработок')));assert.equal(player(1).money,1850);assert.equal(player(1).xp,10)});
test('concurrent transfers cannot overdraw balance',async()=>{const {send,player}=setup();await send(1,'Артём Соколов');await send(2,'Иван Петров');await Promise.all(Array.from({length:20},()=>send(1,'/pay 2 500')));assert.equal(player(1).money,0);assert.equal(player(2).money,3000)});

test('referral rewards only once after level two',async()=>{const {send,player,sqlite}=setup();await send(1,'Артём Соколов');await send(2,'/start ref_1');await send(2,'Иван Петров');await send(2,'Мой персонаж');assert.equal(player(1).money,1500);sqlite.exec('UPDATE players SET xp=100 WHERE id=2');await send(2,'Мой персонаж');await send(2,'Мой персонаж');assert.equal(player(1).money,2500)});

test('activity rewards cannot be claimed twice',async()=>{const {send,player,sqlite}=setup();await send(1,'Артём Соколов');await send(1,'Награда дня');await send(1,'Награда дня');assert.equal(player(1).money,1650);await send(1,'Награда недели');assert.equal(player(1).money,1650);const week=Math.floor((Math.floor(Date.now()/1000)+259200)/604800);sqlite.prepare('INSERT INTO weekly_work(id,week,works) VALUES (1,?,20)').run(week);await send(1,'Награда недели');await send(1,'Награда недели');assert.equal(player(1).money,4150)});

test('event notification does not interrupt work and named choice is single use',async()=>{const {send,player,sqlite}=setup();await send(1,'Артём Соколов');await send(1,'События');sqlite.exec('UPDATE living_events SET next=1');await send(1,'Заработок');assert.equal(player(1).money,1850);sqlite.exec('UPDATE living_events SET scene=3,actor=0,place=0,amount=500,nonce=7');await send(1,'Решить позже');assert.equal(sqlite.prepare('SELECT scene FROM living_events WHERE id=1').get().scene,3);await send(1,'Согласиться · 7-1');assert.equal(player(1).money,2350);await send(1,'Согласиться · 7-1');assert.equal(player(1).money,2350)});

test('active insurance reduces repair cost once',async()=>{const {send,player,sqlite}=setup();await send(1,'Артём Соколов');await send(1,'События');sqlite.exec("UPDATE players SET car='велосипед' WHERE id=1; INSERT OR REPLACE INTO civic(id,insurance) VALUES (1,9999999999); UPDATE living_events SET scene=22,actor=0,place=0,amount=1000,nonce=7");await send(1,'Решение 7 1');assert.equal(player(1).money,1200);await send(1,'Решение 7 1');assert.equal(player(1).money,1200)});

test('level does not automatically change job and vacancies require level',async()=>{const {send,player,sqlite}=setup();await send(1,'Артём Соколов');await send(1,'Устроиться 2');await send(1,'Заработок');assert.equal(player(1).money,1850);sqlite.exec('UPDATE players SET xp=100,last_work=0');await send(1,'Заработок');assert.equal(player(1).money,2200);await send(1,'Устроиться 2');sqlite.exec('UPDATE players SET last_work=0');await send(1,'Заработок');assert.equal(player(1).money,2690);await send(1,'Уволиться');sqlite.exec('UPDATE players SET last_work=0');await send(1,'Заработок');assert.equal(player(1).money,2690)});

test('illness reduces salary and policy treatment is free',async()=>{const {send,player,sqlite}=setup();await send(1,'Артём Соколов');await send(1,'Здоровье');sqlite.exec('UPDATE game_health SET illness=0,until_at=9999999999 WHERE id=1');await send(1,'Заработок');assert.equal(player(1).money,1762);await send(1,'Оформить документ 4');await send(1,'Лечиться');assert.equal(player(1).money,1762);assert.equal(sqlite.prepare('SELECT illness FROM game_health WHERE id=1').get().illness,-1)});

test('sick leave payout is once per episode and hospital shortens recovery',async()=>{const {send,player,sqlite}=setup();await send(1,'Артём Соколов');await send(1,'Здоровье');await send(1,'Оформить документ 4');sqlite.exec('UPDATE game_health SET illness=0,until_at=9999999999 WHERE id=1');await send(1,'Оформить больничный');await send(1,'Оформить больничный');assert.equal(player(1).money,1700);await send(1,'Госпитализация');assert.ok(sqlite.prepare('SELECT until_at FROM game_health WHERE id=1').get().until_at<9999999999);assert.equal(player(1).money,1700)});

test('lifestyle purchases charge only for useful actions and reject repeated updates',async()=>{
 const {send,player,sqlite}=setup();
 await send(1,'Артём Соколов');
 assert.match(await send(1,'🏙 Образ жизни'),/Сытость: 100%/);
 const life=()=>sqlite.prepare('SELECT * FROM daily_life WHERE id=1').get();
 await send(1,'Выпить воду');
 assert.equal(player(1).money,1500);
 sqlite.exec('UPDATE daily_life SET water=30 WHERE id=1');
 await send(1,'Выпить воду',100);
 assert.equal(player(1).money,1480);assert.equal(life().water,90);
 await send(1,'Выпить воду',100);
 assert.equal(player(1).money,1480);assert.equal(life().water,90);
 await send(1,'Выпить воду');
 assert.equal(player(1).money,1460);assert.equal(life().water,100);
 await send(1,'Выпить воду');
 assert.equal(player(1).money,1460);
 sqlite.exec('UPDATE daily_life SET energy=10 WHERE id=1');
 await send(1,'Тренировка в зале');
 assert.equal(player(1).money,1460);assert.equal(life().fitness,0);
 sqlite.exec('UPDATE daily_life SET energy=100 WHERE id=1');
 await send(1,'Тренировка в зале');
 assert.equal(player(1).money,1310);assert.equal(life().energy,85);assert.equal(life().fitness,1);
});

test('decorated menu buttons retain their parent keyboard and return to main',async()=>{
 const {send,lastKeyboard,player}=setup();
 await send(1,'Артём Соколов');
 await send(1,'👤 Персонаж');
 const parent=lastKeyboard();
 assert.ok(parent.flat().includes('📕 Паспорт'));
 for(const label of ['👤 Мой персонаж','📕 Паспорт','📊 Статистика','Паспорт']){
   await send(1,label);
   assert.deepEqual(lastKeyboard(),parent);
 }
 await send(1,'⬅️ Назад');
 assert.ok(lastKeyboard().flat().includes('👤 Персонаж'));
 await send(1,'🤝 Общение');
 const social=lastKeyboard();
 await send(1,'🏆 Топ');
 assert.deepEqual(lastKeyboard(),social);
 assert.equal(player(1).money,1500);
});

test('hospital and ambulance do not charge or consume service when recovery is already near',async()=>{
 const {send,player,sqlite}=setup();
 await send(1,'Артём Соколов');
 await send(1,'Здоровье');
 const now=Math.floor(Date.now()/1000),near=now+300,far=now+3600;
 sqlite.prepare('UPDATE game_health SET illness=0,until_at=?,next_check=? WHERE id=1').run(near,now+86400);
 for(const cmd of ['Госпитализация','Скорая помощь']){
   assert.match(await send(1,cmd),/Оплата не списана/);
   assert.equal(player(1).money,1500);
   assert.equal(sqlite.prepare('SELECT until_at FROM game_health WHERE id=1').get().until_at,near);
 }
 assert.equal(sqlite.prepare("SELECT count(*) n FROM medical_services WHERE id=1 AND service='hospital'").get().n,0);
 sqlite.prepare('UPDATE game_health SET until_at=? WHERE id=1').run(far);
 await send(1,'Госпитализация');
 assert.equal(player(1).money,1200);
 const shortened=sqlite.prepare('SELECT until_at FROM game_health WHERE id=1').get().until_at;
 assert.ok(shortened<far);
 await send(1,'Скорая помощь');
 assert.equal(player(1).money,1200);
 assert.equal(sqlite.prepare('SELECT until_at FROM game_health WHERE id=1').get().until_at,shortened);
 assert.equal(sqlite.prepare("SELECT count(*) n FROM medical_services WHERE id=1 AND service='hospital'").get().n,1);
});

test('help button and guide aliases show complete guide and preserve character menu',async()=>{
 const {send,lastKeyboard,player}=setup();
 await send(1,'Артём Соколов');
 await send(1,'👤 Персонаж');
 const parent=lastKeyboard();
 for(const cmd of ['❓ Помощь','/help','/guide','обучение игре']){
   assert.match(await send(1,cmd),/Как играть/);
   assert.deepEqual(lastKeyboard(),parent);
 }
 await send(1,'⬅️ Назад');
 assert.ok(lastKeyboard().flat().includes('👤 Персонаж'));
 assert.equal(player(1).money,1500);
});


test('phone menu reflects owned devices, resale and player isolation',async()=>{
 const {send,player,sqlite,lastKeyboard}=setup();
 await send(1,'Артём Соколов');
 await send(2,'Иван Петров');
 assert.match(await send(1,'📱 Телефон'),/нет телефона/);
 assert.ok(lastKeyboard().flat().includes('🛒 Барахолка'));
 sqlite.exec('UPDATE players SET money=100000 WHERE id=1');
 await send(1,'Купить товар телефон');
 const balance=player(1).money;
 assert.match(await send(1,'/phone'),/телефон × 1/);
 assert.ok(lastKeyboard().flat().includes('🏦 Банк'));
 assert.equal(player(1).money,balance);
 assert.match(await send(2,'/phone'),/нет телефона/);
 await send(1,'Продать товар телефон');
 assert.match(await send(1,'/phone'),/нет телефона/);
 await send(1,'⬅️ к персонажу');
 assert.ok(lastKeyboard().flat().includes('📱 Телефон'));
});


test('home dashboard shows current needs without spending money',async()=>{
 const {send,player,sqlite,lastKeyboard}=setup();
 await send(1,'Артём Соколов');
 await send(1,'Образ жизни');
 sqlite.exec('UPDATE daily_life SET food=30,water=25,energy=20 WHERE id=1; UPDATE players SET money=400 WHERE id=1');
 for(const cmd of ['/start','⬅️ Назад']){
   const msg=await send(1,cmd);
   assert.match(msg,/Сытость: 30%/);
   assert.match(msg,/Энергия: 20%/);
   assert.match(msg,/Купи продукты/);
   assert.match(msg,/Заработок/);
   assert.ok(lastKeyboard().flat().includes('👤 Персонаж'));
   assert.equal(player(1).money,400);
 }
});


test('home quick actions reflect needs and reuse guarded purchases',async()=>{
 const {send,player,sqlite,lastKeyboard}=setup();
 await send(1,'Артём Соколов');
 await send(1,'Образ жизни');
 sqlite.exec('UPDATE daily_life SET food=30,water=30,energy=30,hygiene=30 WHERE id=1');
 await send(1,'/start');
 for(const key of ['Купить продукты','Выпить воду','Отдохнуть дома','Принять душ'])assert.ok(lastKeyboard().flat().includes(key));
 await send(1,'Купить продукты',100);
 assert.equal(player(1).money,1400);
 await send(1,'Купить продукты',100);
 assert.equal(player(1).money,1400);
 await send(1,'/start');
 assert.ok(!lastKeyboard().flat().includes('Купить продукты'));
 sqlite.exec('UPDATE players SET money=0 WHERE id=1');
 await send(1,'/start');
 assert.ok(!lastKeyboard().flat().includes('Выпить воду'));
 assert.ok(lastKeyboard().flat().includes('Отдохнуть дома'));
});


test('market categories show affordable purchases and only owned sales',async()=>{
 const {send,player,sqlite,lastKeyboard}=setup();
 await send(1,'Артём Соколов');
 await send(2,'Иван Петров');
 sqlite.exec('UPDATE players SET money=0 WHERE id=1; INSERT INTO goods(id,kind,qty) VALUES (1,0,1),(1,3,1),(2,1,1),(1,1,0)');
 assert.match(await send(1,'Товары'),/Наличные: 0 ₽/);
 assert.ok(lastKeyboard().flat().includes('Продать товар наушники'));
 assert.ok(!lastKeyboard().flat().some(v=>v.startsWith('Купить товар')));
 assert.ok(!lastKeyboard().flat().includes('Продать товар кроссовки'));
 assert.match(await send(1,'Электроника'),/не хватает/);
 assert.ok(lastKeyboard().flat().includes('Продать товар бюджетный смартфон'));
 assert.ok(!lastKeyboard().flat().some(v=>v.startsWith('Купить товар')));
 await send(1,'⬅️ к барахолке');
 assert.ok(lastKeyboard().flat().includes('Товары'));
 await send(1,'Продать товар кроссовки');
 assert.equal(player(1).money,0);
 sqlite.exec('UPDATE players SET money=100000 WHERE id=1');
 await send(1,'Товары');
 assert.ok(lastKeyboard().flat().includes('Купить товар телефон'));
 assert.ok(!lastKeyboard().flat().includes('Продать товар телефон'));
 assert.equal(player(1).money,100000);
 await send(1,'Продать товар наушники');
 const balance=player(1).money;
 assert.ok(balance>100000);
 await send(1,'Товары');
 assert.ok(!lastKeyboard().flat().includes('Продать товар наушники'));
 assert.equal(player(1).money,balance);
});


test('garage pages account for trade-in and never spend on browsing',async()=>{
 const {send,player,sqlite,lastKeyboard}=setup();
 await send(1,'Артём Соколов');
 assert.match(await send(1,'Авто 1'),/не хватает/);
 assert.ok(!lastKeyboard().flat().some(v=>v.startsWith('Купить авто')));
 assert.ok(!lastKeyboard().flat().includes('Продать машину'));
 assert.equal(player(1).money,1500);
 sqlite.exec("UPDATE players SET car='велосипед',money=43599 WHERE id=1");
 await send(1,'Авто 1');
 assert.ok(!lastKeyboard().flat().includes('Купить авто ваз-2109'));
 assert.ok(!lastKeyboard().flat().includes('Купить авто велосипед'));
 assert.ok(lastKeyboard().flat().includes('Продать машину'));
 sqlite.exec('UPDATE players SET money=43600 WHERE id=1');
 await send(1,'Авто 1');
 assert.ok(lastKeyboard().flat().includes('Купить авто ваз-2109'));
 assert.equal(player(1).money,43600);
 await send(1,'Купить авто ваз-2109');
 assert.equal(player(1).money,43600);
 await send(1,'Подтвердить покупку');
 assert.equal(player(1).money,0);
 assert.equal(player(1).car,'ваз-2109');
 assert.match(await send(1,'Авто 1'),/возврат/);
 assert.ok(lastKeyboard().flat().includes('Купить авто велосипед'));
 await send(1,'⬅️ к автосалону');
 assert.ok(lastKeyboard().flat().includes('Авто 6'));
});


test('housing catalog shows affordable trade-ins and preserves balance until confirmation',async()=>{
 const {send,player,sqlite,lastKeyboard}=setup();
 await send(1,'Артём Соколов');
 assert.match(await send(1,'Хата'),/не хватает/);
 assert.ok(!lastKeyboard().flat().some(v=>v.startsWith('Купить жильё')));
 assert.ok(!lastKeyboard().flat().includes('Продать жильё'));
 assert.equal(player(1).money,1500);
 sqlite.exec("UPDATE players SET home='своя комната',money=102499 WHERE id=1");
 await send(1,'Хата');
 assert.ok(!lastKeyboard().flat().includes('Купить жильё студия'));
 assert.ok(!lastKeyboard().flat().includes('Купить жильё своя комната'));
 assert.ok(lastKeyboard().flat().includes('Продать жильё'));
 sqlite.exec('UPDATE players SET money=102500 WHERE id=1');
 await send(1,'Хата');
 assert.ok(lastKeyboard().flat().includes('Купить жильё студия'));
 assert.equal(player(1).money,102500);
 await send(1,'Купить жильё студия');
 assert.equal(player(1).money,102500);
 await send(1,'Подтвердить жильё');
 assert.equal(player(1).money,0);
 assert.equal(player(1).home,'студия');
 assert.match(await send(1,'Хата'),/возврат/);
 assert.ok(lastKeyboard().flat().includes('Купить жильё своя комната'));
 await send(1,'⬅️ в магазин');
 assert.ok(lastKeyboard().flat().includes('🏠 Хата'));
});


test('leaving purchase screens cancels pending confirmations without affecting another player',async()=>{
 const {send,player,sqlite}=setup();
 await send(1,'Артём Соколов');
 await send(2,'Иван Петров');
 sqlite.exec('UPDATE players SET money=1000000');
 const before=player(1);
 await send(2,'Купить авто велосипед');
 for(const back of ['⬅️ к автосалону','⬅️ в магазин','⬅️ Назад','/start','Гараж','Хата','💰 Финансы','⬅️ в финансы','👤 Персонаж','⬅️ к персонажу','🎮 Досуг','⬅️ в досуг','🤝 Общение','⬅️ в общение','🛒 Барахолка','⬅️ к барахолке','🎒 Инвентарь','/help']){
   await send(1,'Купить авто велосипед');
   await send(1,'Купить жильё студия');
   assert.ok(sqlite.prepare('SELECT * FROM car_confirm WHERE id=1').get());
   assert.ok(sqlite.prepare('SELECT * FROM home_confirm WHERE id=1').get());
   await send(1,back);
   assert.equal(sqlite.prepare('SELECT * FROM car_confirm WHERE id=1').get(),undefined);
   assert.equal(sqlite.prepare('SELECT * FROM home_confirm WHERE id=1').get(),undefined);
   assert.match(await send(1,'Подтвердить покупку'),/устарело/);
   assert.match(await send(1,'Подтвердить жильё'),/устарело/);
   assert.equal(player(1).money,before.money);
   assert.equal(player(1).car,before.car);
   assert.equal(player(1).home,before.home);
   assert.ok(sqlite.prepare('SELECT * FROM car_confirm WHERE id=2').get());
 }
 await send(2,'Подтвердить покупку');
 assert.equal(player(2).car,'велосипед');
 assert.equal(player(2).money,998000);
});

test('earning after a purchase prompt invalidates pending car and home purchases',async()=>{
 const {send,player,sqlite}=setup();
 await send(1,'Артём Соколов');
 sqlite.exec('UPDATE players SET money=1000000 WHERE id=1');
 await send(1,'Купить авто велосипед');
 await send(1,'Купить жильё студия');
 await send(1,'💼 Заработок');
 const balance=player(1).money;
 assert.equal(sqlite.prepare('SELECT * FROM car_confirm WHERE id=1').get(),undefined);
 assert.equal(sqlite.prepare('SELECT * FROM home_confirm WHERE id=1').get(),undefined);
 assert.match(await send(1,'Подтвердить покупку'),/устарело/);
 assert.match(await send(1,'Подтвердить жильё'),/устарело/);
 assert.equal(player(1).money,balance);
});
