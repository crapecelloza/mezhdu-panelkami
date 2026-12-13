const jobs=["грузчик","дворник","курьер","продавец","мойщик","бариста","охранник","водитель","механик","электрик","повар","мастер","логист","управляющий","директор"];
const events=["помог соседу донести шкаф","нашёл покупателя на старый телефон","прибрался во дворе","подвернулась подработка","починил соседский звонок","помог с переездом","нашёл потерянные ключи","выгулял соседскую собаку","покрасил лавочку","разобрал старый гараж","доставил продукты бабушке","выиграл дворовый турнир","помог завести машину","собрал макулатуру","починил велосипед","подменил продавца","развесил объявления","помог на субботнике","нашёл заказ на ремонт","собрал мебель","помог открыть ярмарку","убрал снег","полил цветы у подъезда","сдал старый металл","помог организовать концерт","снял фото для магазина","помог с компьютером","принёс корм в приют","помог на складе","организовал дворовый праздник"];
const businesses=[["кофейный автомат",10000,500],["шаурмичная",50000,3000],["автомойка",150000,10000]];
const goods=[["наушники",600],["кроссовки",1200],["телефон",3000]];
const quote=(i,day)=>Math.round(goods[i][1]*(0.8+((day*17+i*31)%41)/100));
const keyboard={keyboard:[["движ","заработок","барахолка"],["хата","гараж","карман"],["бизнес","профессии"],["мой персонаж","бонус","топ"],["настройки"]],resize_keyboard:true};
export default {async fetch(req,env){
if(new URL(req.url).pathname==="/setup"){
if(req.method==="GET")return new Response('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><h2>Подключение Telegram</h2><form method="post"><input type="password" name="key" placeholder="SETUP_KEY" required><button>Подключить</button></form>',{headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store"}});
if(req.method!=="POST"||!env.SETUP_KEY)return new Response("Forbidden",{status:403});
const form=await req.formData();if(form.get("key")!==env.SETUP_KEY)return new Response("Forbidden",{status:403});
if(!env.BOT_TOKEN||! /^[A-Za-z0-9_-]{1,256}$/.test(env.WEBHOOK_SECRET||""))return new Response("Check BOT_TOKEN and WEBHOOK_SECRET",{status:400});
const res=await fetch("https://api.telegram.org/bot"+env.BOT_TOKEN+"/setWebhook",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({url:new URL("/",req.url).href,secret_token:env.WEBHOOK_SECRET})});
const result=await res.json();return new Response(result.ok?"Webhook connected. Delete SETUP_KEY in Cloudflare.":"Telegram rejected setup. Check token and settings.",{status:result.ok?200:400,headers:{"Cache-Control":"no-store"}});
}
if(req.method==="GET")return new Response("Между панельками — online");
if(req.method!=="POST"||!env.WEBHOOK_SECRET||req.headers.get("X-Telegram-Bot-Api-Secret-Token")!==env.WEBHOOK_SECRET)return new Response("Forbidden",{status:403});
try{
const u=await req.json(),m=u.message;
if(!m?.from||!m.text||m.from.is_bot)return new Response("OK");
const db=env.DB;
await db.batch([db.prepare("CREATE TABLE IF NOT EXISTS players (id INTEGER PRIMARY KEY,name TEXT,money INTEGER DEFAULT 1500,xp INTEGER DEFAULT 0,respect INTEGER DEFAULT 0,home TEXT DEFAULT 'комната у бабушки',car TEXT DEFAULT 'нет',last_work INTEGER DEFAULT 0,last_event INTEGER DEFAULT 0,last_bonus INTEGER DEFAULT 0)"),db.prepare("CREATE TABLE IF NOT EXISTS processed (id INTEGER PRIMARY KEY)"),db.prepare("CREATE TABLE IF NOT EXISTS business (id INTEGER PRIMARY KEY,kind INTEGER NOT NULL,claimed INTEGER NOT NULL)"),db.prepare("CREATE TABLE IF NOT EXISTS goods (id INTEGER,kind INTEGER,qty INTEGER DEFAULT 0,PRIMARY KEY(id,kind))")]);
const id=m.from.id,name=m.from.first_name||"сосед",cmd=m.text.trim().toLowerCase().replace(/^((?:\/)[a-z]+)@\w+$/,"$1"),now=Math.floor(Date.now()/1000);
await db.prepare("INSERT OR IGNORE INTO players(id,name) VALUES (?,?)").bind(id,name).run();
const once=await db.prepare("INSERT OR IGNORE INTO processed VALUES (?)").bind(u.update_id).run();
if(!once.meta.changes)return new Response("OK");
const p=await db.prepare("SELECT * FROM players WHERE id=?").bind(id).first();
const rub=n=>Number(n).toLocaleString("ru-RU")+" ₽";
let text;
switch(cmd){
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
case "хата":text="твоя хата: "+p.home+"\nкупить комнату: /room (25 000 ₽)";break;
case "гараж":text="транспорт: "+p.car+"\nвелосипед: /bike\nваз-2109: /car";break;
case "/bike":case "/car":{const bike=cmd==="/bike",car=bike?"велосипед":"ваз-2109",price=bike?2000:45000;const r=await db.prepare("UPDATE players SET money=money-?,car=? WHERE id=? AND money>=? AND (car='нет' OR (car='велосипед' AND ?='ваз-2109'))").bind(price,car,id,price,car).run();text=r.meta.changes?"теперь у тебя "+car:"не хватает денег или транспорт уже есть.";break;}
case "/room":{const r=await db.prepare("UPDATE players SET money=money-25000,home='своя комната' WHERE id=? AND money>=25000 AND home!='своя комната'").bind(id).run();text=r.meta.changes?"теперь у тебя своя комната.":"не хватает денег или комната уже куплена.";break;}
case "топ":{const {results}=await db.prepare("SELECT name,money FROM players ORDER BY money DESC,id LIMIT 10").all();text="🏆 богатейшие на районе\n\n"+results.map((v,i)=>(i+1)+". "+v.name+" — "+rub(v.money)).join("\n");break;}
case "настройки":text="между панельками v0.2\nObsidian Software Works © 2026";break;
default:return new Response("OK");
}
const res=await fetch("https://api.telegram.org/bot"+env.BOT_TOKEN+"/sendMessage",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({chat_id:m.chat.id,text,reply_markup:keyboard})});
if(!res.ok)console.error("Telegram API error",res.status);
return new Response("OK");
}catch(e){console.error(e.message);return new Response("Error",{status:500});}
}};