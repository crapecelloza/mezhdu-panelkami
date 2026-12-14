const cars=[["велосипед",2000],["ваз-2109",45000],["ваз-2114",85000],["лада приора",180000],["лада гранта",350000],["toyota camry",900000]];
const homes=[["своя комната",25000],["студия",120000],["однушка",350000],["двушка",750000],["частный дом",1500000]];
const jobs=["грузчик","дворник","курьер","продавец","мойщик","бариста","охранник","водитель","механик","электрик","повар","мастер","логист","управляющий","директор"];
const events=["помог соседу донести шкаф","нашёл покупателя на старый телефон","прибрался во дворе","подвернулась подработка","починил соседский звонок","помог с переездом","нашёл потерянные ключи","выгулял соседскую собаку","покрасил лавочку","разобрал старый гараж","доставил продукты бабушке","выиграл дворовый турнир","помог завести машину","собрал макулатуру","починил велосипед","подменил продавца","развесил объявления","помог на субботнике","нашёл заказ на ремонт","собрал мебель","помог открыть ярмарку","убрал снег","полил цветы у подъезда","сдал старый металл","помог организовать концерт","снял фото для магазина","помог с компьютером","принёс корм в приют","помог на складе","организовал дворовый праздник"];
const businesses=[["кофейный автомат",10000,500],["шаурмичная",50000,3000],["автомойка",150000,10000]];
const goods=[["наушники",600],["кроссовки",1200],["телефон",3000]];
const quote=(i,day)=>Math.round(goods[i][1]*(0.8+((day*17+i*31)%41)/100));
const keyboard={keyboard:[["движ","заработок","барахолка"],["хата","гараж","карман"],["бизнес","профессии"],["мой персонаж","бонус","топ"],["соседи","паспорт","настройки"]],resize_keyboard:true};
export default {async fetch(req,env){
if(req.method==="GET")return new Response("Между панельками — online");
if(req.method!=="POST"||!env.WEBHOOK_SECRET||req.headers.get("X-Telegram-Bot-Api-Secret-Token")!==env.WEBHOOK_SECRET)return new Response("Forbidden",{status:403});
try{
const u=await req.json(),m=u.message;
if(!m?.from||!m.text||m.from.is_bot)return new Response("OK");
const db=env.DB;
await db.batch([db.prepare("CREATE TABLE IF NOT EXISTS players (id INTEGER PRIMARY KEY,name TEXT,money INTEGER DEFAULT 1500,xp INTEGER DEFAULT 0,respect INTEGER DEFAULT 0,home TEXT DEFAULT 'комната у бабушки',car TEXT DEFAULT 'нет',last_work INTEGER DEFAULT 0,last_event INTEGER DEFAULT 0,last_bonus INTEGER DEFAULT 0)"),db.prepare("CREATE TABLE IF NOT EXISTS passports (number INTEGER PRIMARY KEY AUTOINCREMENT, id INTEGER UNIQUE NOT NULL, fullname TEXT NOT NULL, issued INTEGER NOT NULL)"),db.prepare("CREATE TABLE IF NOT EXISTS processed (id INTEGER PRIMARY KEY)"),db.prepare("CREATE TABLE IF NOT EXISTS business (id INTEGER PRIMARY KEY,kind INTEGER NOT NULL,claimed INTEGER NOT NULL)"),db.prepare("CREATE TABLE IF NOT EXISTS goods (id INTEGER,kind INTEGER,qty INTEGER DEFAULT 0,PRIMARY KEY(id,kind))")]);
const id=m.from.id,cmd=m.text.trim().toLowerCase().replace(/^((?:\/)[a-z]+)@\w+$/,"$1"),now=Math.floor(Date.now()/1000);
await db.prepare("INSERT OR IGNORE INTO players(id,name) VALUES (?,?)").bind(id,"новый житель").run();
const once=await db.prepare("INSERT OR IGNORE INTO processed VALUES (?)").bind(u.update_id).run();
if(!once.meta.changes)return new Response("OK");
const send=async(text,reply_markup)=>{const res=await fetch("https://api.telegram.org/bot"+env.BOT_TOKEN+"/sendMessage",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({chat_id:m.chat.id,text,reply_markup})});if(!res.ok)console.error("Telegram API error",res.status);};
let passport=await db.prepare("SELECT * FROM passports WHERE id=?").bind(id).first();
if(!passport){
if(m.chat.type!=="private"){if(cmd==="/start")await send("получи игровой паспорт в личном чате с ботом.");return new Response("OK");}
const raw=m.text.trim().replace(/ +/g," ");
if(!/^[А-ЯЁа-яё]{2,24}(?:-[А-ЯЁа-яё]{2,24})? [А-ЯЁа-яё]{2,24}(?:-[А-ЯЁа-яё]{2,24})?$/.test(raw)){
await send("🏛 паспортный стол\n\nдобро пожаловать на район. для начала получи игровой паспорт.\n\nнапиши вымышленные имя и фамилию одним сообщением.\nнапример: Артём Соколов\n\nреальные персональные данные не нужны.",{remove_keyboard:true});return new Response("OK");}
const fullname=raw.toLowerCase().replace(/(^|[ -])[а-яё]/g,x=>x.toUpperCase());
await db.batch([db.prepare("INSERT OR IGNORE INTO passports(id,fullname,issued) VALUES (?,?,?)").bind(id,fullname,now),db.prepare("UPDATE players SET name=(SELECT fullname FROM passports WHERE id=?) WHERE id=?").bind(id,id)]);
passport=await db.prepare("SELECT * FROM passports WHERE id=?").bind(id).first();
await send("паспорт оформлен. добро пожаловать, "+passport.fullname+"!\n\nномер: МП-"+String(passport.number).padStart(6,"0")+"\nтвой прежний баланс и имущество сохранены.\n\nвыбирай действие.",keyboard);return new Response("OK");
}
const name=passport.fullname;
const p=await db.prepare("SELECT * FROM players WHERE id=?").bind(id).first();
const rub=n=>Number(n).toLocaleString("ru-RU")+" ₽";
let text;
if(m.chat.type==="private" && /^\/pay \d+ \d+$/.test(cmd)){
const [,target,amount]=cmd.split(" "),to=Number(target),sum=Number(amount);
if(!Number.isSafeInteger(to)||!Number.isSafeInteger(sum)||sum<1||sum>1000000||to===id){text="неверная сумма или ID";}
else{const a=await db.batch([db.prepare("UPDATE players SET money=money-? WHERE id=? AND money>=? AND EXISTS (SELECT 1 FROM players WHERE id=?)").bind(sum,id,sum,to),db.prepare("UPDATE players SET money=money+? WHERE id=? AND changes()=1").bind(sum,to)]);text=a[0].meta.changes?"переведено: "+rub(sum):"игрок не найден или не хватает денег";}
}else if(m.chat.type==="private" && /^\/player \d+$/.test(cmd)){
const other=await db.prepare("SELECT id,name,xp,respect FROM players WHERE id=?").bind(Number(cmd.split(" ")[1])).first();text=other?other.name+"\nID: "+other.id+"\nуровень: "+(1+Math.floor(other.xp/100))+"\nуважение: "+other.respect:"игрок не найден";
}else switch(cmd){
case "паспорт":case "/passport":text="📕 ИГРОВОЙ ПАСПОРТ\n\nимя и фамилия: "+passport.fullname+"\nномер: МП-"+String(passport.number).padStart(6,"0")+"\nвыдан: "+new Date(passport.issued*1000).toISOString().slice(0,10)+"\nместо регистрации: панельный район\nстатус: житель\n\nне является настоящим документом.";break;
case "соседи":text="свои люди\n\nтвой игровой ID: "+id+"\nнайти игрока: /player ID\nперевести деньги: /pay ID сумма\n\nпереводы доступны только в личном чате с ботом.\nрейтинг уважения: /respect\nрейтинг состояния: /wealth";break;
case "/respect":{const {results}=await db.prepare("SELECT name,respect FROM players ORDER BY respect DESC,id LIMIT 10").all();text="уважаемые люди района\n\n"+results.map((v,i)=>(i+1)+". "+v.name+" — "+v.respect).join("\n");break;}
case "/wealth":{const priceCase=(field,items)=>"CASE "+field+" "+items.map(v=>"WHEN '"+v[0]+"' THEN "+Math.floor(v[1]*0.7)).join(" ")+" ELSE 0 END";const {results}=await db.prepare("SELECT name,money+("+priceCase("home",homes)+")+("+priceCase("car",cars)+") AS wealth FROM players ORDER BY wealth DESC,id LIMIT 10").all();text="состояние игроков (деньги и имущество)\n\n"+results.map((v,i)=>(i+1)+". "+v.name+" — "+rub(v.wealth)).join("\n");break;}

case "профессии":text="карьерная лестница\n\n"+jobs.map((j,i)=>(p.xp>=i*100?"✓ ":"🔒 ")+(i+1)+". "+j+" — "+(i*100)+" опыта").join("\n");break;
case "бизнес":{const b=await db.prepare("SELECT * FROM business WHERE id=?").bind(id).first();text="бизнес на районе\n\n"+businesses.map((v,i)=>v[0]+" — "+rub(v[1])+", "+rub(v[2])+"/сутки /biz"+(i+1)).join("\n")+(b?"\n\nтвой бизнес: "+businesses[b.kind][0]+"\nзабрать доход: /collect":"");break;}
case "/biz1":case "/biz2":case "/biz3":{const k=Number(cmd.slice(-1))-1,v=businesses[k];const a=await db.batch([db.prepare("INSERT OR IGNORE INTO business(id,kind,claimed) SELECT id,?,? FROM players WHERE id=? AND money>=?").bind(k,now,id,v[1]),db.prepare("UPDATE players SET money=money-? WHERE id=? AND changes()=1").bind(v[1],id)]);text=a[0].meta.changes?"открыт бизнес: "+v[0]:"не хватает денег или бизнес уже есть";break;}
case "/collect":{const b=await db.prepare("SELECT * FROM business WHERE id=?").bind(id).first();const days=b?Math.min(7,Math.floor((now-b.claimed)/86400)):0;if(!days){text="доход пока не накопился";break;}const pay=days*businesses[b.kind][2];const a=await db.batch([db.prepare("UPDATE business SET claimed=? WHERE id=? AND claimed=?").bind(b.claimed+days*86400,id,b.claimed),db.prepare("UPDATE players SET money=money+? WHERE id=? AND changes()=1").bind(pay,id)]);text=a[0].meta.changes?"доход: "+rub(pay):"доход уже забран";break;}
case "/buy1":case "/buy2":case "/buy3":case "/sell1":case "/sell2":case "/sell3":{const k=Number(cmd.slice(-1))-1,price=quote(k,Math.floor(now/86400)),buy=cmd.startsWith("/buy");if(buy){const a=await db.batch([db.prepare("UPDATE players SET money=money-? WHERE id=? AND money>=?").bind(price,id,price),db.prepare("INSERT INTO goods(id,kind,qty) SELECT ?,?,1 WHERE changes()=1 ON CONFLICT(id,kind) DO UPDATE SET qty=qty+1").bind(id,k)]);text=a[0].meta.changes?"куплено: "+goods[k][0]:"не хватает денег";}else{const a=await db.batch([db.prepare("UPDATE goods SET qty=qty-1 WHERE id=? AND kind=? AND qty>0").bind(id,k),db.prepare("UPDATE players SET money=money+? WHERE id=? AND changes()=1").bind(Math.floor(price*0.9),id)]);text=a[0].meta.changes?"продано: "+goods[k][0]:"нет такого товара";}break;}

case "/start":case "мой персонаж":text="🏙 между панельками\n\nну что, "+name+", как жизнь?\n\n💸 на кармане: "+rub(p.money)+"\n⭐ уровень: "+(1+Math.floor(p.xp/100))+"\n📈 опыт: "+p.xp+"\n🤝 уважение: "+p.respect+"\n🏠 хата: "+p.home+"\n🚘 транспорт: "+p.car;break;
case "заработок":{const rank=Math.min(14,Math.floor(p.xp/100));const pay=200+rank*120+Math.floor(Math.random()*401);const r=await db.prepare("UPDATE players SET money=money+?,xp=xp+10,last_work=? WHERE id=? AND last_work<=?").bind(pay,now,id,now-300).run();text=r.meta.changes?"смена: "+jobs[rank]+". заработал "+rub(pay)+"\nопыт +10":"новая смена через 5 минут после предыдущей.";break;}
case "движ":{const n=Math.floor(Math.random()*events.length);const e=[100+(n%6)*80,1+n%5,events[n]+"."];const r=await db.prepare("UPDATE players SET money=money+?,respect=respect+?,xp=xp+5,last_event=? WHERE id=? AND last_event<=?").bind(e[0],e[1],now,id,now-600).run();text=r.meta.changes?e[2]+"\nденьги: +"+rub(e[0])+"\nуважение: +"+e[1]:"во дворе тихо. возвращайся позже.";break;}
case "бонус":{const r=await db.prepare("UPDATE players SET money=money+1000,last_bonus=? WHERE id=? AND last_bonus<=?").bind(now,id,now-86400).run();text=r.meta.changes?"ежедневный бонус: 1 000 ₽":"бонус уже получен.";break;}
case "карман":text="💸 наличные: "+rub(p.money)+"\nуважение: "+p.respect+"\nопыт: "+p.xp;break;
case "барахолка":{const {results}=await db.prepare("SELECT kind,qty FROM goods WHERE id=?").bind(id).all();text="районная барахолка\n\nвелосипед — 2 000 ₽ /bike\nкомната — 25 000 ₽ /room\nваз-2109 — 45 000 ₽ /car\\n\\nтовары дня";text+="\n"+goods.map((g,i)=>g[0]+" — "+rub(quote(i,Math.floor(now/86400)))+" (у тебя "+(results.find(x=>x.kind===i)?.qty||0)+") /buy"+(i+1)+" /sell"+(i+1)).join("\n");break;}
case "хата":text="🏠 твоя хата: "+p.home+"\n\n"+homes.map((v,i)=>v[0]+" — "+rub(v[1])+" /home"+(i+1)).join("\n")+"\nпродать: /sellhome";break;
case "гараж":text="🚘 транспорт: "+p.car+"\n\n"+cars.map((v,i)=>v[0]+" — "+rub(v[1])+" /auto"+(i+1)).join("\n")+"\nпродать: /sellcar";break;
case "/bike":case "/car":case "/room":case "/auto1":case "/auto2":case "/auto3":case "/auto4":case "/auto5":case "/auto6":case "/home1":case "/home2":case "/home3":case "/home4":case "/home5":{const home=cmd==="/room"||cmd.startsWith("/home"),items=home?homes:cars,field=home?"home":"car",empty=home?"комната у бабушки":"нет",k=cmd==="/bike"||cmd==="/room"?0:cmd==="/car"?1:Number(cmd.slice(-1))-1,v=items[k],old=items.find(x=>x[0]===p[field]),credit=old?Math.floor(old[1]*0.7):0,cost=v[1]-credit;if(p[field]===v[0]){text="у тебя уже есть это имущество";break;}const r=await db.prepare("UPDATE players SET money=money-?, "+field+"=? WHERE id=? AND money>=? AND "+field+"=?").bind(cost,v[0],id,Math.max(0,cost),p[field]).run();text=r.meta.changes?"теперь у тебя: "+v[0]+"\nзачёт старого имущества: "+rub(credit):"не хватает денег или имущество изменилось";break;}
case "/sellhome":case "/sellcar":{const home=cmd==="/sellhome",field=home?"home":"car",empty=home?"комната у бабушки":"нет",old=(home?homes:cars).find(x=>x[0]===p[field]);if(!old){text="продавать нечего";break;}const pay=Math.floor(old[1]*0.7);const r=await db.prepare("UPDATE players SET money=money+?, "+field+"=? WHERE id=? AND "+field+"=?").bind(pay,empty,id,p[field]).run();text=r.meta.changes?"продано за "+rub(pay):"имущество уже изменилось";break;}
case "топ":{const {results}=await db.prepare("SELECT name,money FROM players ORDER BY money DESC,id LIMIT 10").all();text="🏆 богатейшие на районе\n\n"+results.map((v,i)=>(i+1)+". "+v.name+" — "+rub(v.money)).join("\n");break;}
case "настройки":text="между панельками v0.7\nObsidian Software Works © 2026";break;
default:return new Response("OK");
}
const res=await fetch("https://api.telegram.org/bot"+env.BOT_TOKEN+"/sendMessage",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({chat_id:m.chat.id,text,reply_markup:keyboard})});
if(!res.ok)console.error("Telegram API error",res.status);
return new Response("OK");
}catch(e){console.error(e.message);return new Response("Error",{status:500});}
}};