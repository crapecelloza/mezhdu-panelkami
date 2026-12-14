import {miniHtml} from "./mini.js";
async function mini(req,env){
const url=new URL(req.url);if(url.pathname==="/mini"&&req.method==="GET")return new Response(miniHtml,{headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store"}});
const json=(v,status=200)=>Response.json(v,{status,headers:{"Cache-Control":"no-store"}});
if(req.method!=="POST")return json({error:"Method not allowed"},405);
try{const body=await req.json(),params=new URLSearchParams(body.initData||""),hash=params.get("hash");params.delete("hash");const check=[...params.entries()].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([k,v])=>k+"="+v).join("\n");const enc=new TextEncoder(),hmac=async(key,value)=>crypto.subtle.sign("HMAC",await crypto.subtle.importKey("raw",key,{name:"HMAC",hash:"SHA-256"},false,["sign"]),enc.encode(value));const secret=await hmac(enc.encode("WebAppData"),env.BOT_TOKEN);const actual=Array.from(new Uint8Array(await hmac(secret,check)),x=>x.toString(16).padStart(2,"0")).join("");const now=Math.floor(Date.now()/1000),auth=Number(params.get("auth_date"));if(!hash||hash.length!==64||!Number.isFinite(auth)||auth>now+60||now-auth>86400||Array.from(actual).reduce((a,c,i)=>a|(c.charCodeAt(0)^hash.charCodeAt(i)),0)!==0)return json({error:"Открой приложение внутри Telegram."},401);const id=JSON.parse(params.get("user")).id;if(!Number.isSafeInteger(id))return json({error:"Invalid user"},401);const db=env.DB;
await db.batch([db.prepare("CREATE TABLE IF NOT EXISTS players (id INTEGER PRIMARY KEY,name TEXT,money INTEGER DEFAULT 1500,xp INTEGER DEFAULT 0,respect INTEGER DEFAULT 0,home TEXT DEFAULT 'комната у бабушки',car TEXT DEFAULT 'нет',last_work INTEGER DEFAULT 0,last_event INTEGER DEFAULT 0,last_bonus INTEGER DEFAULT 0)"),db.prepare("CREATE TABLE IF NOT EXISTS employment (id INTEGER PRIMARY KEY, job INTEGER NOT NULL, started INTEGER DEFAULT 0, finish INTEGER DEFAULT 0, shifts INTEGER DEFAULT 0)"),db.prepare("CREATE TABLE IF NOT EXISTS bank_accounts (id INTEGER PRIMARY KEY, balance INTEGER NOT NULL DEFAULT 0, deposit INTEGER NOT NULL DEFAULT 0, maturity INTEGER NOT NULL DEFAULT 0)"),db.prepare("CREATE TABLE IF NOT EXISTS wellbeing (id INTEGER PRIMARY KEY, food INTEGER DEFAULT 100, energy INTEGER DEFAULT 100, health INTEGER DEFAULT 100, tick INTEGER NOT NULL, sleep_until INTEGER DEFAULT 0)"),db.prepare("CREATE TABLE IF NOT EXISTS route_state (id INTEGER PRIMARY KEY, started INTEGER NOT NULL, x REAL NOT NULL, y REAL NOT NULL, arrival INTEGER NOT NULL)"),db.prepare("CREATE TABLE IF NOT EXISTS travel (id INTEGER PRIMARY KEY, place TEXT NOT NULL DEFAULT 'дом', destination TEXT, arrival INTEGER NOT NULL DEFAULT 0)"),db.prepare("CREATE TABLE IF NOT EXISTS passports (number INTEGER PRIMARY KEY AUTOINCREMENT, id INTEGER UNIQUE NOT NULL, fullname TEXT NOT NULL, issued INTEGER NOT NULL)"),db.prepare("CREATE TABLE IF NOT EXISTS processed (id INTEGER PRIMARY KEY)"),db.prepare("CREATE TABLE IF NOT EXISTS business (id INTEGER PRIMARY KEY,kind INTEGER NOT NULL,claimed INTEGER NOT NULL)"),db.prepare("CREATE TABLE IF NOT EXISTS goods (id INTEGER,kind INTEGER,qty INTEGER DEFAULT 0,PRIMARY KEY(id,kind))")]);
await db.prepare("INSERT OR IGNORE INTO players(id,name) VALUES (?,?)").bind(id,"новый житель").run();
let passport=await db.prepare("SELECT * FROM passports WHERE id=?").bind(id).first();
if(!passport&&body.action==="register"){const raw=String(body.name||"").trim().replace(/ +/g," ");if(!/^[А-ЯЁа-яё]{2,24}(?:-[А-ЯЁа-яё]{2,24})? [А-ЯЁа-яё]{2,24}(?:-[А-ЯЁа-яё]{2,24})?$/.test(raw))return json({error:"Введи игровое имя и фамилию кириллицей."},400);const name=raw.toLowerCase().replace(/(^|[ -])[а-яё]/g,x=>x.toUpperCase());await db.batch([db.prepare("INSERT OR IGNORE INTO passports(id,fullname,issued) VALUES (?,?,?)").bind(id,name,now),db.prepare("UPDATE players SET name=(SELECT fullname FROM passports WHERE id=?) WHERE id=?").bind(id,id)]);passport=await db.prepare("SELECT * FROM passports WHERE id=?").bind(id).first();}
if(!passport)return json({passport:null});
await db.prepare("INSERT OR IGNORE INTO travel(id) VALUES (?)").bind(id).run();await db.prepare("INSERT OR IGNORE INTO wellbeing(id,tick) VALUES (?,?)").bind(id,now).run();await db.prepare("UPDATE travel SET place=destination,destination=NULL,arrival=0 WHERE id=? AND destination IS NOT NULL AND arrival<=?").bind(id,now).run();
const player=await db.prepare("SELECT * FROM players WHERE id=?").bind(id).first(),wellbeing=await db.prepare("SELECT * FROM wellbeing WHERE id=?").bind(id).first(),bank=await db.prepare("SELECT * FROM bank_accounts WHERE id=?").bind(id).first();let travel=await db.prepare("SELECT * FROM travel WHERE id=?").bind(id).first();const names=["дом","работа","барахолка","гараж","центр","двор"],coords=[[0,0],[3,2],[2,1],[1,0],[4,3],[0,1]],origin=coords[names.indexOf(travel.place)],factor=player.car==="нет"?60:player.car==="велосипед"?35:15;const places=names.map((name,i)=>({name,seconds:(Math.abs(origin[0]-coords[i][0])+Math.abs(origin[1]-coords[i][1]))*factor}));
if(body.action==="go"){const dest=places.find(v=>v.name===body.place);if(!dest||travel.destination||wellbeing.sleep_until>now)return json({error:"Сейчас маршрут недоступен."},409);if(dest.seconds){const arrival=now+dest.seconds;await db.batch([db.prepare("UPDATE travel SET destination=?,arrival=? WHERE id=? AND destination IS NULL AND place=?").bind(dest.name,arrival,id,travel.place),db.prepare("INSERT INTO route_state(id,started,x,y,arrival) SELECT ?,?,?,?,? WHERE changes()=1 ON CONFLICT(id) DO UPDATE SET started=excluded.started,x=excluded.x,y=excluded.y,arrival=excluded.arrival").bind(id,now,origin[0],origin[1],arrival)]);travel=await db.prepare("SELECT * FROM travel WHERE id=?").bind(id).first();}}
let employment=await db.prepare("SELECT * FROM employment WHERE id=?").bind(id).first();
let notice="";
if(["hire","shift","salary","quit"].includes(body.action)){
if(travel.destination||travel.place!=="работа"||wellbeing.sleep_until>now)return json({error:"Для этого нужно находиться на работе и не спать."},409);
const j=Number(body.job);
if(body.action==="hire"){if(!Number.isInteger(j)||j<0||j>=jobs.length||player.xp<j*100)return json({error:"Вакансия недоступна."},400);const a=await db.prepare("INSERT OR IGNORE INTO employment(id,job) VALUES (?,?)").bind(id,j).run();notice=a.meta.changes?"Ты принят на работу.":"Ты уже трудоустроен.";}
else if(!employment)return json({error:"Сначала устройся на работу."},409);
else if(body.action==="shift"){const a=await db.batch([db.prepare("UPDATE employment SET started=?,finish=? WHERE id=? AND finish=0 AND EXISTS(SELECT 1 FROM wellbeing WHERE id=? AND energy>=15 AND food>=15 AND health>=30)").bind(now,now+300,id,id),db.prepare("UPDATE wellbeing SET energy=energy-10,food=food-5 WHERE id=? AND changes()=1").bind(id)]);notice=a[0].meta.changes?"Смена началась.":"Смена уже идёт или не хватает сил.";}
else if(body.action==="salary"){const a=await db.batch([db.prepare("UPDATE employment SET finish=0,started=0,shifts=shifts+1 WHERE id=? AND finish=? AND finish>0 AND finish<=?").bind(id,employment.finish,now),db.prepare("UPDATE players SET money=money+?,xp=xp+10 WHERE id=? AND changes()=1").bind(350+employment.job*140,id)]);notice=a[0].meta.changes?"Зарплата получена.":"Нет завершённой смены.";}
else{const a=await db.prepare("DELETE FROM employment WHERE id=? AND finish=0").bind(id).run();notice=a.meta.changes?"Ты уволился.":"Сначала закончи смену.";}
employment=await db.prepare("SELECT * FROM employment WHERE id=?").bind(id).first();
}
return json({passport,player:await db.prepare("SELECT * FROM players WHERE id=?").bind(id).first(),wellbeing:await db.prepare("SELECT * FROM wellbeing WHERE id=?").bind(id).first(),bank,travel,places,employment,jobs,notice});
}catch(e){console.error(e.message);return json({error:"Ошибка приложения."},500);}
}
const cars=[["велосипед",2000],["ваз-2109",45000],["ваз-2114",85000],["лада приора",180000],["лада гранта",350000],["toyota camry",900000]];
const homes=[["своя комната",25000],["студия",120000],["однушка",350000],["двушка",750000],["частный дом",1500000]];
const jobs=["грузчик","дворник","курьер","продавец","мойщик","бариста","охранник","водитель","механик","электрик","повар","мастер","логист","управляющий","директор"];
const events=["помог соседу донести шкаф","нашёл покупателя на старый телефон","прибрался во дворе","подвернулась подработка","починил соседский звонок","помог с переездом","нашёл потерянные ключи","выгулял соседскую собаку","покрасил лавочку","разобрал старый гараж","доставил продукты бабушке","выиграл дворовый турнир","помог завести машину","собрал макулатуру","починил велосипед","подменил продавца","развесил объявления","помог на субботнике","нашёл заказ на ремонт","собрал мебель","помог открыть ярмарку","убрал снег","полил цветы у подъезда","сдал старый металл","помог организовать концерт","снял фото для магазина","помог с компьютером","принёс корм в приют","помог на складе","организовал дворовый праздник"];
const businesses=[["кофейный автомат",10000,500],["шаурмичная",50000,3000],["автомойка",150000,10000]];
const goods=[["наушники",600],["кроссовки",1200],["телефон",3000]];
const quote=(i,day)=>Math.round(goods[i][1]*(0.8+((day*17+i*31)%41)/100));
const icons={"персонаж":"👤","город":"🏙","имущество":"🏠","финансы":"💰","общение":"🤝","настройки":"⚙️","мой персонаж":"👤","паспорт":"📕","самочувствие":"❤️","еда":"🍲","сон":"🛏","карта":"🗺","где я":"📍","заработок":"💼","профессии":"📋","движ":"🎲","развернуться":"↩️","отменить маршрут":"🛑","хата":"🏠","гараж":"🚗","барахолка":"🛒","карман":"💵","банк":"🏦","бизнес":"🏪","бонус":"🎁","соседи":"👥","топ":"🏆","рейтинг уважения":"⭐","рейтинг состояния":"💎","об игре":"ℹ️","помощь":"❓","назад":"⬅️"};
const decorate=rows=>rows.map(row=>row.map(v=>(icons[v]||"")+" "+v));
const mainKeyboard={keyboard:decorate([["персонаж","город"],["имущество","финансы"],["общение","настройки"]]),resize_keyboard:true};
const menus={"персонаж":[["мой персонаж","паспорт"],["самочувствие","еда","сон"]],"город":[["карта","где я"],["заработок","профессии","движ"],["развернуться","отменить маршрут"]],"имущество":[["хата","гараж","барахолка"]],"финансы":[["карман","банк"],["бизнес","бонус"]],"общение":[["соседи","топ"],["рейтинг уважения","рейтинг состояния"]],"настройки":[["об игре","помощь"]]};
const menuKeyboard=k=>({keyboard:decorate([...menus[k],["назад"]]),resize_keyboard:true});
export default {async fetch(req,env){
if(["/mini","/mini/api"].includes(new URL(req.url).pathname))return mini(req,env);
if(req.method==="GET")return new Response("Между панельками — online");
if(req.method!=="POST"||!env.WEBHOOK_SECRET||req.headers.get("X-Telegram-Bot-Api-Secret-Token")!==env.WEBHOOK_SECRET)return new Response("Forbidden",{status:403});
try{
const u=await req.json(),m=u.message;
if(!m?.from||!m.text||m.from.is_bot)return new Response("OK");
const db=env.DB;
await db.batch([db.prepare("CREATE TABLE IF NOT EXISTS players (id INTEGER PRIMARY KEY,name TEXT,money INTEGER DEFAULT 1500,xp INTEGER DEFAULT 0,respect INTEGER DEFAULT 0,home TEXT DEFAULT 'комната у бабушки',car TEXT DEFAULT 'нет',last_work INTEGER DEFAULT 0,last_event INTEGER DEFAULT 0,last_bonus INTEGER DEFAULT 0)"),db.prepare("CREATE TABLE IF NOT EXISTS employment (id INTEGER PRIMARY KEY, job INTEGER NOT NULL, started INTEGER DEFAULT 0, finish INTEGER DEFAULT 0, shifts INTEGER DEFAULT 0)"),db.prepare("CREATE TABLE IF NOT EXISTS bank_accounts (id INTEGER PRIMARY KEY, balance INTEGER NOT NULL DEFAULT 0, deposit INTEGER NOT NULL DEFAULT 0, maturity INTEGER NOT NULL DEFAULT 0)"),db.prepare("CREATE TABLE IF NOT EXISTS wellbeing (id INTEGER PRIMARY KEY, food INTEGER DEFAULT 100, energy INTEGER DEFAULT 100, health INTEGER DEFAULT 100, tick INTEGER NOT NULL, sleep_until INTEGER DEFAULT 0)"),db.prepare("CREATE TABLE IF NOT EXISTS route_state (id INTEGER PRIMARY KEY, started INTEGER NOT NULL, x REAL NOT NULL, y REAL NOT NULL, arrival INTEGER NOT NULL)"),db.prepare("CREATE TABLE IF NOT EXISTS travel (id INTEGER PRIMARY KEY, place TEXT NOT NULL DEFAULT 'дом', destination TEXT, arrival INTEGER NOT NULL DEFAULT 0)"),db.prepare("CREATE TABLE IF NOT EXISTS passports (number INTEGER PRIMARY KEY AUTOINCREMENT, id INTEGER UNIQUE NOT NULL, fullname TEXT NOT NULL, issued INTEGER NOT NULL)"),db.prepare("CREATE TABLE IF NOT EXISTS processed (id INTEGER PRIMARY KEY)"),db.prepare("CREATE TABLE IF NOT EXISTS business (id INTEGER PRIMARY KEY,kind INTEGER NOT NULL,claimed INTEGER NOT NULL)"),db.prepare("CREATE TABLE IF NOT EXISTS goods (id INTEGER,kind INTEGER,qty INTEGER DEFAULT 0,PRIMARY KEY(id,kind))")]);
const id=m.from.id;let cmd=m.text.trim().replace(/^[^А-Яа-яЁёA-Za-z0-9/]+\s*/u,"").toLowerCase().replace(/^((?:\/)[a-z]+)@\w+$/,"$1"),now=Math.floor(Date.now()/1000);
await db.prepare("INSERT OR IGNORE INTO players(id,name) VALUES (?,?)").bind(id,"новый житель").run();
const once=await db.prepare("INSERT OR IGNORE INTO processed VALUES (?)").bind(u.update_id).run();
if(!once.meta.changes)return new Response("OK");
let keyboard=mainKeyboard;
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
if(cmd==="назад"){await send("главное меню",mainKeyboard);return new Response("OK");}
if(Object.hasOwn(menus,cmd)){await send(cmd+" — выбери действие",menuKeyboard(cmd));return new Response("OK");}
if(cmd==="помощь"){await send("выбирай разделы меню. для перемещения открой город → карта. команды покупки и перевода указаны в соответствующих разделах.",menuKeyboard("настройки"));return new Response("OK");}
if(cmd==="об игре")cmd="настройки";
if(cmd==="рейтинг уважения")cmd="/respect";
if(cmd==="рейтинг состояния")cmd="/wealth";
for(const [section,rows] of Object.entries(menus)){if(rows.flat().includes(cmd)){keyboard=menuKeyboard(section);break;}}
if(/^\/go[1-6]$/.test(cmd)||["/back","/cancel"].includes(cmd))keyboard=menuKeyboard("город");
if(["/respect","/wealth"].includes(cmd)||/^\/(pay|player) /.test(cmd))keyboard=menuKeyboard("общение");
if(/^\/(auto[1-6]|home[1-5]|buy[1-3]|sell[1-3]|bike|car|room|sellhome|sellcar)$/.test(cmd))keyboard=menuKeyboard("имущество");
if(/^\/(biz[1-3]|collect)$/.test(cmd))keyboard=menuKeyboard("финансы");
if(/^\/food[1-3]$/.test(cmd))keyboard=menuKeyboard("персонаж");
const name=passport.fullname;
const p=await db.prepare("SELECT * FROM players WHERE id=?").bind(id).first();
await db.prepare("INSERT OR IGNORE INTO travel(id) VALUES (?)").bind(id).run();
await db.prepare("UPDATE travel SET place=destination,destination=NULL,arrival=0 WHERE id=? AND destination IS NOT NULL AND arrival<=?").bind(id,now).run();
let t=await db.prepare("SELECT * FROM travel WHERE id=?").bind(id).first();
const places=["дом","работа","барахолка","гараж","центр","двор"];
const coords=[[0,0],[3,2],[2,1],[1,0],[4,3],[0,1]];
const factor=p.car==="нет"?60:p.car==="велосипед"?35:15;
const remaining=n=>Math.floor(n/60)+" мин "+n%60+" сек";
const route=await db.prepare("SELECT * FROM route_state WHERE id=? AND arrival=?").bind(id,t.arrival).first();
const origin=coords[places.indexOf(t.place)];
const target=t.destination?coords[places.indexOf(t.destination)]:origin;
const started=route?.started??(t.arrival-Math.max(15,(Math.abs(origin[0]-target[0])+Math.abs(origin[1]-target[1]))*factor));
const progress=t.destination?Math.max(0,Math.min(1,(now-started)/Math.max(1,t.arrival-started))):0;
const x0=route?.x??origin[0],y0=route?.y??origin[1];
const x=x0+(target[0]-x0)*progress,y=y0+(target[1]-y0)*progress;
const duration=dest=>Math.max(1,Math.ceil((Math.abs(x-coords[places.indexOf(dest)][0])+Math.abs(y-coords[places.indexOf(dest)][1]))*factor));
const labels=["🏠 Дом","💼 Работа","🛒 Барахолка","🚗 Гараж","🏦 Центр","🌳 Двор"];
const descriptions=["отдых и жильё","вакансии и смены","покупка и продажа вещей","транспорт","банк, бизнес, недвижимость и еда","события и магазин продуктов"];
const travelKeyboard={keyboard:[["📍 где я"],["🚶 идти домой","🚶 идти на работу"],["🚶 идти на барахолку","🚶 идти в гараж"],["🚶 идти в центр","🚶 идти во двор"],["↩️ развернуться","⬅️ назад"]],resize_keyboard:true};
const destinations=["идти домой","идти на работу","идти на барахолку","идти в гараж","идти в центр","идти во двор"];
if(destinations.includes(cmd))cmd="/go"+(destinations.indexOf(cmd)+1);
if(/^\/go[1-6]$/.test(cmd)||["/back","/cancel","развернуться","отменить маршрут"].includes(cmd))keyboard=travelKeyboard;
if(cmd==="карта"||cmd==="где я"||cmd==="/map"){
await send("🗺 КУДА ПОЙДЁМ?\n\n"+(t.destination?"🚶 В пути: "+t.place+" → "+t.destination+"\n⏳ Осталось: "+remaining(Math.max(0,t.arrival-now))+"\n"+ "▓".repeat(Math.floor(progress*10))+"░".repeat(10-Math.floor(progress*10))+" "+Math.floor(progress*100)+"%":"📍 Ты здесь: "+labels[places.indexOf(t.place)])+"\n\n"+places.map((v,i)=>labels[i]+" · "+(!t.destination&&v===t.place?"ты здесь":remaining(duration(v)))+"\n"+descriptions[i]).join("\n\n")+"\n\nВыбери направление кнопкой ниже.",travelKeyboard);return new Response("OK");}
if(/^\/go[1-6]$/.test(cmd)||["/back","/cancel","развернуться","отменить маршрут"].includes(cmd)){
const back=!cmd.startsWith("/go"),dest=back?t.place:places[Number(cmd.slice(-1))-1];
if((back&&!t.destination)||(!t.destination&&dest===t.place)){await send("ты уже здесь.",keyboard);return new Response("OK");}
if(t.destination===dest){await send("ты уже направляешься туда. осталось "+remaining(Math.max(0,t.arrival-now)),keyboard);return new Response("OK");}
const seconds=duration(dest),arrival=now+seconds;
const a=await db.batch([db.prepare("UPDATE travel SET destination=?,arrival=? WHERE id=? AND place=? AND arrival=? AND destination IS ?").bind(dest,arrival,id,t.place,t.arrival,t.destination),db.prepare("INSERT INTO route_state(id,started,x,y,arrival) SELECT ?,?,?,?,? WHERE changes()=1 ON CONFLICT(id) DO UPDATE SET started=excluded.started,x=excluded.x,y=excluded.y,arrival=excluded.arrival").bind(id,now,x,y,arrival)]);
await send(a[0].meta.changes?(back?"возвращаешься: ":t.destination?"маршрут изменён: ":"отправился: ")+dest+"\nвремя: "+remaining(seconds)+"\nпроверить: «где я»":"маршрут уже изменился",keyboard);return new Response("OK");}
const required=(cmd==="заработок"||/^\/(hire\d+|shift|salary|quit)$/.test(cmd))?"работа":cmd==="движ"?"двор":cmd==="барахолка"||/^\/(buy|sell)[1-3]$/.test(cmd)?"барахолка":cmd==="гараж"||/^\/(auto[1-6]|bike|car|sellcar)$/.test(cmd)?"гараж":cmd==="хата"?"дом":cmd==="бизнес"||/^\/(biz[1-3]|collect|home[1-5]|room|sellhome)$/.test(cmd)?"центр":null;
if(required&&(t.destination||t.place!==required)){await send(t.destination?"ты в пути. осталось "+remaining(Math.max(0,t.arrival-now)):"для этого нужно попасть сюда: "+required+"\nотправиться: /go"+(places.indexOf(required)+1),keyboard);return new Response("OK");}
await db.prepare("INSERT OR IGNORE INTO wellbeing(id,tick) VALUES (?,?)").bind(id,now).run();
await db.prepare("UPDATE wellbeing SET food=max(0,food-min(24,CAST((?-tick)/3600 AS INTEGER))*3),energy=CASE WHEN sleep_until>0 AND sleep_until<=? THEN 100 ELSE max(0,energy-min(24,CAST((?-tick)/3600 AS INTEGER))*2) END,health=max(20,health-CASE WHEN food=0 THEN min(24,CAST((?-tick)/3600 AS INTEGER)) ELSE 0 END),tick=?,sleep_until=CASE WHEN sleep_until<=? THEN 0 ELSE sleep_until END WHERE id=? AND (?-tick>=3600 OR (sleep_until>0 AND sleep_until<=?))").bind(now,now,now,now,now,now,id,now,now).run();
const w=await db.prepare("SELECT * FROM wellbeing WHERE id=?").bind(id).first();
if(cmd==="самочувствие"){await send("самочувствие\n\nсытость: "+w.food+"/100\nэнергия: "+w.energy+"/100\nздоровье: "+w.health+"/100"+(w.sleep_until>now?"\nсон: осталось "+remaining(w.sleep_until-now):""),keyboard);return new Response("OK");}
if(w.sleep_until>now && !["паспорт","мой персонаж","/start","где я","карта","настройки"].includes(cmd)){await send("ты спишь. осталось "+remaining(w.sleep_until-now),keyboard);return new Response("OK");}
if(cmd==="еда"){await send("магазин продуктов\n\nбулочка — 50 ₽ /food1 (+15)\nобед — 180 ₽ /food2 (+45)\nужин — 300 ₽ /food3 (+75)\n\nкупить еду можно во дворе или центре.",keyboard);return new Response("OK");}
if(/^\/food[1-3]$/.test(cmd)){if(t.destination||!["двор","центр"].includes(t.place)){await send("сначала отправься во двор /go6 или центр /go5",keyboard);return new Response("OK");}const k=Number(cmd.slice(-1))-1,cost=[50,180,300][k],gain=[15,45,75][k];const a=await db.batch([db.prepare("UPDATE players SET money=money-? WHERE id=? AND money>=? AND EXISTS(SELECT 1 FROM wellbeing WHERE id=? AND food<100)").bind(cost,id,cost,id),db.prepare("UPDATE wellbeing SET food=min(100,food+?) WHERE id=? AND changes()=1").bind(gain,id)]);await send(a[0].meta.changes?"поел. сытость восстановлена частично.":"не хватает денег или ты уже сыт.",keyboard);return new Response("OK");}
if(cmd==="сон"){if(t.destination||t.place!=="дом"){await send("спать можно дома. /go1",keyboard);return new Response("OK");}if(w.energy>=95){await send("ты пока не устал.",keyboard);return new Response("OK");}await db.prepare("UPDATE wellbeing SET sleep_until=? WHERE id=? AND sleep_until=0").bind(now+600,id).run();await send("лёг спать на 10 минут. после сна энергия восстановится.",keyboard);return new Response("OK");}
if(cmd==="/shift"&&(w.food<15||w.energy<15||w.health<30)){await send("сначала поешь или отдохни. проверь самочувствие.",keyboard);return new Response("OK");}
const rub=n=>Number(n).toLocaleString("ru-RU")+" ₽";
if(cmd==="банк"||cmd==="/bank"||cmd==="/openbank"||/^\/(deposit|withdraw|save) \d+$/.test(cmd)||cmd==="/redeem"){
if(m.chat.type!=="private"){await send("банковские операции доступны в личном чате.",keyboard);return new Response("OK");}
keyboard=menuKeyboard("финансы");
let bank=await db.prepare("SELECT * FROM bank_accounts WHERE id=?").bind(id).first();
if(cmd==="банк"||cmd==="/bank"){await send(bank?"банк района\n\nсчёт: "+rub(bank.balance)+"\nвклад: "+rub(bank.deposit)+(bank.deposit?"\nдо окончания: "+remaining(Math.max(0,bank.maturity-now)):"")+"\n\nвнести: /deposit 100\nснять: /withdraw 100\nоткрыть вклад на 24 часа под 1%: /save 1000\nзакрыть созревший вклад: /redeem\n\nоперации в отделении (центр /go5).":"банк района\n\nоткрой счёт по паспорту в центре /go5\n/openbank",keyboard);return new Response("OK");}
if(t.destination||t.place!=="центр"){await send("посети отделение банка в центре /go5",keyboard);return new Response("OK");}
if(cmd==="/openbank"){await db.prepare("INSERT OR IGNORE INTO bank_accounts(id) VALUES (?)").bind(id).run();await send("счёт открыт. раздел «банк».",keyboard);return new Response("OK");}
if(!bank){await send("сначала открой счёт /openbank",keyboard);return new Response("OK");}
let result=false;
if(cmd==="/redeem"){const a=await db.prepare("UPDATE bank_accounts SET balance=balance+deposit+CAST(deposit/100 AS INTEGER),deposit=0,maturity=0 WHERE id=? AND deposit>0 AND maturity<=?").bind(id,now).run();result=!!a.meta.changes;}
else{const amount=Number(cmd.split(" ")[1]);if(!Number.isSafeInteger(amount)||amount<1||amount>1000000){await send("сумма от 1 до 1 000 000 ₽",keyboard);return new Response("OK");}
if(cmd.startsWith("/deposit ")){const a=await db.batch([db.prepare("UPDATE players SET money=money-? WHERE id=? AND money>=?").bind(amount,id,amount),db.prepare("UPDATE bank_accounts SET balance=balance+? WHERE id=? AND changes()=1").bind(amount,id)]);result=!!a[0].meta.changes;}
else if(cmd.startsWith("/withdraw ")){const a=await db.batch([db.prepare("UPDATE bank_accounts SET balance=balance-? WHERE id=? AND balance>=?").bind(amount,id,amount),db.prepare("UPDATE players SET money=money+? WHERE id=? AND changes()=1").bind(amount,id)]);result=!!a[0].meta.changes;}
else if(amount>=1000){const a=await db.prepare("UPDATE bank_accounts SET balance=balance-?,deposit=?,maturity=? WHERE id=? AND balance>=? AND deposit=0").bind(amount,amount,now+86400,id,amount).run();result=!!a.meta.changes;}}
await send(result?"операция выполнена. проверь баланс в разделе «банк».":"операция недоступна: проверь баланс, срок и условия вклада.",keyboard);return new Response("OK");}
if(cmd==="заработок"||/^\/hire(?:[1-9]|1[0-5])$/.test(cmd)||["/shift","/salary","/quit"].includes(cmd)){
const e=await db.prepare("SELECT * FROM employment WHERE id=?").bind(id).first();
const wage=j=>350+j*140;
if(cmd==="заработок"){await send(e?"отдел кадров\n\nначальник: Николай Петрович\nдолжность: "+jobs[e.job]+"\nсмен отработано: "+e.shifts+"\nзарплата за смену: "+rub(wage(e.job))+"\n"+(e.finish?(e.finish>now?"смена закончится через "+remaining(e.finish-now):"смена закончена. получи зарплату /salary"):"начать смену на 5 минут: /shift\nуволиться: /quit"):"отдел кадров\n\nНиколай Петрович: «Работа нужна? Выбирай вакансию. Для некоторых нужен опыт».\n\n"+jobs.map((j,i)=>j+" — "+rub(wage(i))+" /hire"+(i+1)+(p.xp<i*100?" (нужно "+i*100+" опыта)":"")).join("\n"),keyboard);return new Response("OK");}
if(cmd.startsWith("/hire")){const j=Number(cmd.slice(5))-1;if(p.xp<j*100){await send("недостаточно опыта.",keyboard);return new Response("OK");}const a=await db.prepare("INSERT OR IGNORE INTO employment(id,job) VALUES (?,?)").bind(id,j).run();await send(a.meta.changes?"Николай Петрович: «Принят. Выходи на смену /shift»":"ты уже трудоустроен. сначала уволься.",keyboard);return new Response("OK");}
if(!e){await send("сначала устройся на работу.",keyboard);return new Response("OK");}
if(cmd==="/quit"){const a=await db.prepare("DELETE FROM employment WHERE id=? AND finish=0").bind(id).run();await send(a.meta.changes?"трудовой договор расторгнут.":"сначала закончи смену и получи зарплату.",keyboard);return new Response("OK");}
if(cmd==="/shift"){const a=await db.batch([db.prepare("UPDATE employment SET started=?,finish=? WHERE id=? AND finish=0 AND EXISTS(SELECT 1 FROM wellbeing WHERE id=? AND energy>=15 AND food>=15 AND health>=30)").bind(now,now+300,id,id),db.prepare("UPDATE wellbeing SET energy=energy-10,food=food-5 WHERE id=? AND changes()=1").bind(id)]);await send(a[0].meta.changes?"смена началась. через 5 минут получи зарплату /salary":"смена уже начата или не хватает сил.",keyboard);return new Response("OK");}
if(!e.finish||e.finish>now){await send(e.finish?"смена ещё идёт: "+remaining(e.finish-now):"нет завершённой смены.",keyboard);return new Response("OK");}
const a=await db.batch([db.prepare("UPDATE employment SET finish=0,started=0,shifts=shifts+1 WHERE id=? AND finish=? AND finish<=?").bind(id,e.finish,now),db.prepare("UPDATE players SET money=money+?,xp=xp+10 WHERE id=? AND changes()=1").bind(wage(e.job),id)]);await send(a[0].meta.changes?"Николай Петрович: «Хорошая работа».\nзарплата: "+rub(wage(e.job))+"\nопыт +10":"зарплата уже получена.",keyboard);return new Response("OK");}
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
case "движ":{const n=Math.floor(Math.random()*events.length);const e=[100+(n%6)*80,1+n%5,events[n]+"."];const r=await db.prepare("UPDATE players SET money=money+?,respect=respect+?,xp=xp+5,last_event=? WHERE id=? AND last_event<=?").bind(e[0],e[1],now,id,now-600).run();text=r.meta.changes?e[2]+"\nденьги: +"+rub(e[0])+"\nуважение: +"+e[1]:"во дворе тихо. возвращайся позже.";break;}
case "бонус":{const r=await db.prepare("UPDATE players SET money=money+1000,last_bonus=? WHERE id=? AND last_bonus<=?").bind(now,id,now-86400).run();text=r.meta.changes?"ежедневный бонус: 1 000 ₽":"бонус уже получен.";break;}
case "карман":text="💸 наличные: "+rub(p.money)+"\nуважение: "+p.respect+"\nопыт: "+p.xp;break;
case "барахолка":{const {results}=await db.prepare("SELECT kind,qty FROM goods WHERE id=?").bind(id).all();text="районная барахолка\n\nвелосипед — 2 000 ₽ /bike\nкомната — 25 000 ₽ /room\nваз-2109 — 45 000 ₽ /car\\n\\nтовары дня";text+="\n"+goods.map((g,i)=>g[0]+" — "+rub(quote(i,Math.floor(now/86400)))+" (у тебя "+(results.find(x=>x.kind===i)?.qty||0)+") /buy"+(i+1)+" /sell"+(i+1)).join("\n");break;}
case "хата":text="🏠 твоя хата: "+p.home+"\n\n"+homes.map((v,i)=>v[0]+" — "+rub(v[1])+" /home"+(i+1)).join("\n")+"\nпродать: /sellhome";break;
case "гараж":text="🚘 транспорт: "+p.car+"\n\n"+cars.map((v,i)=>v[0]+" — "+rub(v[1])+" /auto"+(i+1)).join("\n")+"\nпродать: /sellcar";break;
case "/bike":case "/car":case "/room":case "/auto1":case "/auto2":case "/auto3":case "/auto4":case "/auto5":case "/auto6":case "/home1":case "/home2":case "/home3":case "/home4":case "/home5":{const home=cmd==="/room"||cmd.startsWith("/home"),items=home?homes:cars,field=home?"home":"car",empty=home?"комната у бабушки":"нет",k=cmd==="/bike"||cmd==="/room"?0:cmd==="/car"?1:Number(cmd.slice(-1))-1,v=items[k],old=items.find(x=>x[0]===p[field]),credit=old?Math.floor(old[1]*0.7):0,cost=v[1]-credit;if(p[field]===v[0]){text="у тебя уже есть это имущество";break;}const r=await db.prepare("UPDATE players SET money=money-?, "+field+"=? WHERE id=? AND money>=? AND "+field+"=?").bind(cost,v[0],id,Math.max(0,cost),p[field]).run();text=r.meta.changes?"теперь у тебя: "+v[0]+"\nзачёт старого имущества: "+rub(credit):"не хватает денег или имущество изменилось";break;}
case "/sellhome":case "/sellcar":{const home=cmd==="/sellhome",field=home?"home":"car",empty=home?"комната у бабушки":"нет",old=(home?homes:cars).find(x=>x[0]===p[field]);if(!old){text="продавать нечего";break;}const pay=Math.floor(old[1]*0.7);const r=await db.prepare("UPDATE players SET money=money+?, "+field+"=? WHERE id=? AND "+field+"=?").bind(pay,empty,id,p[field]).run();text=r.meta.changes?"продано за "+rub(pay):"имущество уже изменилось";break;}
case "топ":{const {results}=await db.prepare("SELECT name,money FROM players ORDER BY money DESC,id LIMIT 10").all();text="🏆 богатейшие на районе\n\n"+results.map((v,i)=>(i+1)+". "+v.name+" — "+rub(v.money)).join("\n");break;}
case "настройки":text="между панельками v0.14\nObsidian Software Works © 2026";break;
default:return new Response("OK");
}
const res=await fetch("https://api.telegram.org/bot"+env.BOT_TOKEN+"/sendMessage",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({chat_id:m.chat.id,text,reply_markup:keyboard})});
if(!res.ok)console.error("Telegram API error",res.status);
return new Response("OK");
}catch(e){console.error(e.message);return new Response("Error",{status:500});}
}};