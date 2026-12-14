const cars=[["велосипед",2000],["ваз-2109",45000],["ваз-2114",85000],["лада приора",180000],["лада гранта",350000],["toyota camry",900000],["ваз-2107",60000],["ваз-2110",67000],["ваз-2112",75000],["лада калина",83000],["лада веста",93000],["лада ларгус",103000],["нива",115000],["уаз патриот",129000],["renault logan",143000],["renault sandero",160000],["renault duster",178000],["kia rio",199000],["hyundai solaris",222000],["volkswagen polo",247000],["skoda rapid",275000],["ford focus",307000],["chevrolet cruze",342000],["nissan almera",382000],["nissan qashqai",426000],["mitsubishi lancer",475000],["mazda 3",529000],["toyota corolla",590000],["honda civic",658000],["skoda octavia",734000],["kia ceed",818000],["hyundai elantra",912000],["toyota rav4",1017000],["mazda cx-5",1134000],["kia sportage",1264000],["hyundai tucson",1410000],["volkswagen tiguan",1572000],["bmw 3",1753000],["audi a4",1954000],["mercedes c",2179000],["bmw 5",2429000],["audi a6",2709000],["mercedes e",3020000],["lexus rx",3368000],["bmw x5",3755000],["audi q7",4187000],["mercedes gle",4668000],["toyota land cruiser",5205000],["porsche cayenne",5804000],["range rover",6471000],["mercedes s",7215000],["porsche 911",8045000]];
const homes=[["своя комната",25000],["студия",120000],["однушка",350000],["двушка",750000],["частный дом",1500000]];
const jobs=["грузчик","дворник","курьер","продавец","мойщик","бариста","охранник","водитель","механик","электрик","повар","мастер","логист","управляющий","директор"];
const events=["помог соседу донести шкаф","нашёл покупателя на старый телефон","прибрался во дворе","подвернулась подработка","починил соседский звонок","помог с переездом","нашёл потерянные ключи","выгулял соседскую собаку","покрасил лавочку","разобрал старый гараж","доставил продукты бабушке","выиграл дворовый турнир","помог завести машину","собрал макулатуру","починил велосипед","подменил продавца","развесил объявления","помог на субботнике","нашёл заказ на ремонт","собрал мебель","помог открыть ярмарку","убрал снег","полил цветы у подъезда","сдал старый металл","помог организовать концерт","снял фото для магазина","помог с компьютером","принёс корм в приют","помог на складе","организовал дворовый праздник"];
const businesses=[["кофейный автомат",10000,500],["шаурмичная",50000,3000],["автомойка",150000,10000],["вендинговый автомат",200000,8000],["цветочный киоск",280000,11200],["ремонт телефонов",392000,15680],["пекарня",549000,21960],["барбершоп",768000,30720],["пункт выдачи",1076000,43040],["мини-маркет",1506000,60240],["кафе",2108000,84320],["шиномонтаж",2952000,118080],["автосервис",4132000,165280],["фитнес-клуб",5785000,231400],["ресторан",8099000,323960],["гостиница",11339000,453560],["логистический центр",15874000,634960],["торговый центр",22224000,888960],["завод",31114000,1244560],["сеть магазинов",43559000,1742360],["бизнес-центр",60983000,2439320]];
const goods=[["наушники",600],["кроссовки",1200],["телефон",3000],["бюджетный смартфон",8000],["игровой смартфон",25000],["флагман",75000],["ноутбук",40000],["часы",12000],["планшет",22000],["игровая консоль",45000],["телевизор",35000],["камера",55000],["игровой компьютер",95000]];
const quote=(i,day)=>Math.round(goods[i][1]*(0.8+((day*17+i*31)%41)/100));
const icons={"персонаж":"👤","город":"🏙","имущество":"🏠","финансы":"💰","общение":"🤝","настройки":"⚙️","мой персонаж":"👤","паспорт":"📕","самочувствие":"❤️","еда":"🍲","сон":"🛏","карта":"🗺","где я":"📍","заработок":"💼","профессии":"📋","движ":"🎲","развернуться":"↩️","отменить маршрут":"🛑","хата":"🏠","гараж":"🚗","барахолка":"🛒","карман":"💵","банк":"🏦","бизнес":"🏪","бонус":"🎁","соседи":"👥","топ":"🏆","рейтинг уважения":"⭐","рейтинг состояния":"💎","об игре":"ℹ️","помощь":"❓","назад":"⬅️"};
const decorate=rows=>rows.map(row=>row.map(v=>(icons[v]||"")+" "+v));
const mainKeyboard={keyboard:[["💼 заработок","🛒 барахолка"],["🏠 хата","🚗 гараж"],["🏪 бизнес","🏦 банк"],["👤 мой персонаж","🎁 бонус"],["🏆 топ","📕 паспорт"],["🎒 инвентарь","📋 задания"],["🏁 гонки","📈 инвестиции"],["🏅 достижения","💳 кредит"],["🎮 развлечения","💎 коллекция"]],resize_keyboard:true};
const menus={};
const menuKeyboard=k=>mainKeyboard;
export default {async fetch(req,env){
if(req.method==="GET")return new Response("Между панельками — online");
if(req.method!=="POST"||!env.WEBHOOK_SECRET||req.headers.get("X-Telegram-Bot-Api-Secret-Token")!==env.WEBHOOK_SECRET)return new Response("Forbidden",{status:403});
try{
const u=await req.json(),m=u.message;
if(!m?.from||!m.text||m.from.is_bot)return new Response("OK");
const db=env.DB;
await db.batch([db.prepare("CREATE TABLE IF NOT EXISTS players (id INTEGER PRIMARY KEY,name TEXT,money INTEGER DEFAULT 1500,xp INTEGER DEFAULT 0,respect INTEGER DEFAULT 0,home TEXT DEFAULT 'комната у бабушки',car TEXT DEFAULT 'нет',last_work INTEGER DEFAULT 0,last_event INTEGER DEFAULT 0,last_bonus INTEGER DEFAULT 0)"),db.prepare("CREATE TABLE IF NOT EXISTS employment (id INTEGER PRIMARY KEY, job INTEGER NOT NULL, started INTEGER DEFAULT 0, finish INTEGER DEFAULT 0, shifts INTEGER DEFAULT 0)"),db.prepare("CREATE TABLE IF NOT EXISTS bank_accounts (id INTEGER PRIMARY KEY, balance INTEGER NOT NULL DEFAULT 0, deposit INTEGER NOT NULL DEFAULT 0, maturity INTEGER NOT NULL DEFAULT 0)"),db.prepare("CREATE TABLE IF NOT EXISTS wellbeing (id INTEGER PRIMARY KEY, food INTEGER DEFAULT 100, energy INTEGER DEFAULT 100, health INTEGER DEFAULT 100, tick INTEGER NOT NULL, sleep_until INTEGER DEFAULT 0)"),db.prepare("CREATE TABLE IF NOT EXISTS route_state (id INTEGER PRIMARY KEY, started INTEGER NOT NULL, x REAL NOT NULL, y REAL NOT NULL, arrival INTEGER NOT NULL)"),db.prepare("CREATE TABLE IF NOT EXISTS travel (id INTEGER PRIMARY KEY, place TEXT NOT NULL DEFAULT 'дом', destination TEXT, arrival INTEGER NOT NULL DEFAULT 0)"),db.prepare("CREATE TABLE IF NOT EXISTS passports (number INTEGER PRIMARY KEY AUTOINCREMENT, id INTEGER UNIQUE NOT NULL, fullname TEXT NOT NULL, issued INTEGER NOT NULL)"),db.prepare("CREATE TABLE IF NOT EXISTS processed (id INTEGER PRIMARY KEY)"),db.prepare("CREATE TABLE IF NOT EXISTS business (id INTEGER PRIMARY KEY,kind INTEGER NOT NULL,claimed INTEGER NOT NULL)"),db.prepare("CREATE TABLE IF NOT EXISTS goods (id INTEGER,kind INTEGER,qty INTEGER DEFAULT 0,PRIMARY KEY(id,kind))")]);
await db.prepare("CREATE TABLE IF NOT EXISTS daily_tasks(id INTEGER,day INTEGER,works INTEGER DEFAULT 0,claimed INTEGER DEFAULT 0,PRIMARY KEY(id,day))").run();
await db.prepare("CREATE TABLE IF NOT EXISTS economy2(id INTEGER PRIMARY KEY, debt INTEGER DEFAULT 0, investment INTEGER DEFAULT 0, invested INTEGER DEFAULT 0, race INTEGER DEFAULT 0, upgraded INTEGER DEFAULT 0, award INTEGER DEFAULT 0)").run();
await db.batch([db.prepare("CREATE TABLE IF NOT EXISTS fun(id INTEGER PRIMARY KEY, opened INTEGER DEFAULT 0, played INTEGER DEFAULT 0, promo INTEGER DEFAULT 0)"),db.prepare("CREATE TABLE IF NOT EXISTS collectibles(id INTEGER,kind INTEGER,qty INTEGER DEFAULT 0,PRIMARY KEY(id,kind))")]);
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
const nowPlace="центр";
const t={place:nowPlace,destination:null};
const w={food:100,energy:100,health:100,sleep_until:0};
const remaining=n=>Math.floor(n/60)+" мин "+n%60+" сек";
const rub=n=>Number(n).toLocaleString("ru-RU")+" ₽";
if(cmd==="банк"||cmd==="/bank"||cmd==="/openbank"||/^\/(deposit|withdraw|save) \d+$/.test(cmd)||cmd==="/redeem"){
if(m.chat.type!=="private"){await send("банковские операции доступны в личном чате.",keyboard);return new Response("OK");}
keyboard=menuKeyboard("финансы");
let bank=await db.prepare("SELECT * FROM bank_accounts WHERE id=?").bind(id).first();
if(cmd==="банк"||cmd==="/bank"){await send(bank?"банк района\n\nсчёт: "+rub(bank.balance)+"\nвклад: "+rub(bank.deposit)+(bank.deposit?"\nдо окончания: "+remaining(Math.max(0,bank.maturity-now)):"")+"\n\nвнести: /deposit 100\nснять: /withdraw 100\nоткрыть вклад на 24 часа под 1%: /save 1000\nзакрыть созревший вклад: /redeem\n\nоперации доступны здесь.":"банк района\n\nоткрой счёт по паспорту\n/openbank",keyboard);return new Response("OK");}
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
if(cmd==="заработок"||cmd==="/salary"){
const e=await db.prepare("SELECT * FROM employment WHERE id=?").bind(id).first();
if(e?.finish){if(e.finish>now){await send("⏳ старая смена ещё идёт: "+remaining(e.finish-now),keyboard);return new Response("OK");}const a=await db.batch([db.prepare("UPDATE employment SET finish=0,started=0,shifts=shifts+1 WHERE id=? AND finish=?").bind(id,e.finish),db.prepare("UPDATE players SET money=money+?,xp=xp+10,last_work=? WHERE id=? AND changes()=1").bind(350+e.job*140,now,id)]);await send(a[0].meta.changes?"💵 зарплата получена.":"зарплата уже получена.",keyboard);return new Response("OK");}
const rank=Math.min(jobs.length-1,Math.floor(p.xp/100)),pay=350+rank*140;
const [a]=await db.batch([db.prepare("UPDATE players SET money=money+?,xp=xp+10,last_work=? WHERE id=? AND last_work<=?").bind(pay,now,id,now-300),db.prepare("INSERT INTO daily_tasks(id,day,works) SELECT ?,?,1 WHERE changes()=1 ON CONFLICT(id,day) DO UPDATE SET works=works+1").bind(id,Math.floor(now/86400))]);
await send(a.meta.changes?"💼 "+jobs[rank]+"\n💵 заработано: "+rub(pay)+"\n⭐ опыт +10":"⏳ следующая подработка через "+remaining(Math.max(0,p.last_work+300-now)),keyboard);return new Response("OK");}
let text;
if(["развлечения","коллекция","/box","/casino","/promo osw","/sellrare"].includes(cmd)){
await db.prepare("INSERT OR IGNORE INTO fun(id) VALUES (?)").bind(id).run();
const rare=["значок района","ретро-кассета","коллекционная модель","обсидиановый жетон"],prices=[100,300,800,2000];
if(cmd==="развлечения"){text="🎮 Развлечения\n\n/box — бесплатный контейнер раз в сутки\n/casino — бесплатная игра с NPC раз в час, приз 200 ₽\n/promo OSW — подарок 1000 ₽ один раз";}
else if(cmd==="коллекция"){const {results}=await db.prepare("SELECT kind,qty FROM collectibles WHERE id=? AND qty>0").bind(id).all();text="💎 Коллекция\n\n"+(results.map(v=>rare[v.kind]+" × "+v.qty+" · "+rub(prices[v.kind])).join("\n")||"Пока пусто")+"\n/sellrare — продать один предмет";}
else if(cmd==="/box"){const n=Math.random(),k=n<.6?0:n<.85?1:n<.97?2:3;const [a]=await db.batch([db.prepare("UPDATE fun SET opened=? WHERE id=? AND opened<=?").bind(now,id,now-86400),db.prepare("INSERT INTO collectibles(id,kind,qty) SELECT ?,?,1 WHERE changes()=1 ON CONFLICT(id,kind) DO UPDATE SET qty=qty+1").bind(id,k)]);text=a.meta.changes?"📦 Выпало: "+rare[k]:"Следующий контейнер через сутки после открытия";}
else if(cmd==="/casino"){const win=Math.random()<.5;const [a]=await db.batch([db.prepare("UPDATE fun SET played=? WHERE id=? AND played<=?").bind(now,id,now-3600),db.prepare("UPDATE players SET money=money+? WHERE id=? AND changes()=1").bind(win?200:0,id)]);text=a.meta.changes?(win?"🎉 Победа! +200 ₽":"NPC выиграл. Ты ничего не потерял."):"Следующая игра через час после предыдущей";}
else if(cmd==="/promo osw"){const [a]=await db.batch([db.prepare("UPDATE fun SET promo=1 WHERE id=? AND promo=0").bind(id),db.prepare("UPDATE players SET money=money+1000 WHERE id=? AND changes()=1").bind(id)]);text=a.meta.changes?"🎁 Промокод активирован: +1000 ₽":"Промокод уже использован";}
else{const v=await db.prepare("SELECT kind FROM collectibles WHERE id=? AND qty>0 ORDER BY kind LIMIT 1").bind(id).first();if(!v)text="Коллекция пуста";else{const [a]=await db.batch([db.prepare("UPDATE collectibles SET qty=qty-1 WHERE id=? AND kind=? AND qty>0").bind(id,v.kind),db.prepare("UPDATE players SET money=money+? WHERE id=? AND changes()=1").bind(prices[v.kind],id)]);text=a.meta.changes?"Продано: "+rare[v.kind]+" за "+rub(prices[v.kind]):"Предмет уже продан";}}
await send(text,keyboard);return new Response("OK");}
if(["гонки","инвестиции","достижения","кредит","/race","/loan","/repay","/invest","/cashout","/upgrade","/award"].includes(cmd)){
await db.prepare("INSERT OR IGNORE INTO economy2(id) VALUES (?)").bind(id).run();
const e=await db.prepare("SELECT * FROM economy2 WHERE id=?").bind(id).first();
let a;
switch(cmd){
case "кредит":text="💳 Кредит\nДолг: "+rub(e.debt)+"\n/loan — взять 5000 ₽ (вернуть 5500 ₽)\n/repay — погасить полностью";break;
case "/loan":[a]=await db.batch([db.prepare("UPDATE economy2 SET debt=5500 WHERE id=? AND debt=0").bind(id),db.prepare("UPDATE players SET money=money+5000 WHERE id=? AND changes()=1").bind(id)]);text=a.meta.changes?"Получено 5000 ₽":"Сначала погаси кредит";break;
case "/repay":[a]=await db.batch([db.prepare("UPDATE players SET money=money-? WHERE id=? AND money>=? AND ? >0 AND EXISTS(SELECT 1 FROM economy2 WHERE id=? AND debt=?)").bind(e.debt,id,e.debt,e.debt,id,e.debt),db.prepare("UPDATE economy2 SET debt=0 WHERE id=? AND changes()=1").bind(id)]);text=a.meta.changes?"Кредит погашен":"Нет долга или не хватает денег";break;
case "инвестиции":text="📈 Виртуальный вклад\nВложено: "+rub(e.investment)+"\n/invest — вложить 1000 ₽ на сутки\n/cashout — получить 1050 ₽ после срока";break;
case "/invest":[a]=await db.batch([db.prepare("UPDATE players SET money=money-1000 WHERE id=? AND money>=1000 AND EXISTS(SELECT 1 FROM economy2 WHERE id=? AND investment=0)").bind(id,id),db.prepare("UPDATE economy2 SET investment=1000,invested=? WHERE id=? AND changes()=1").bind(now,id)]);text=a.meta.changes?"Вложено 1000 ₽":"Недостаточно денег или вклад уже открыт";break;
case "/cashout":[a]=await db.batch([db.prepare("UPDATE economy2 SET investment=0,invested=0 WHERE id=? AND investment=1000 AND invested<=?").bind(id,now-86400),db.prepare("UPDATE players SET money=money+1050 WHERE id=? AND changes()=1").bind(id)]);text=a.meta.changes?"Получено 1050 ₽":"Вклад ещё не созрел или отсутствует";break;
case "гонки":text="🏁 Заезд с NPC\nТранспорт: "+p.car+"\n/race — бесплатный заезд, награда за победу 500 ₽. Раз в 10 минут.";break;
case "/race":{if(p.car==="нет"||p.car==="велосипед"){text="Нужен автомобиль";break;}const win=Math.random()<.5;[a]=await db.batch([db.prepare("UPDATE economy2 SET race=? WHERE id=? AND race<=?").bind(now,id,now-600),db.prepare("UPDATE players SET money=money+?,xp=xp+5 WHERE id=? AND changes()=1").bind(win?500:0,id)]);text=a.meta.changes?(win?"🏆 Победа! +500 ₽":"Финишировал вторым. +5 опыта"):"Следующий заезд через 10 минут после предыдущего";break;}
case "достижения":text="🏅 Первый капитал: "+(p.money>=10000?"выполнено":"накопи 10 000 ₽")+"\n"+(e.award?"Награда получена":"/award — забрать 1000 ₽");break;
case "/award":[a]=await db.batch([db.prepare("UPDATE economy2 SET award=1 WHERE id=? AND award=0 AND EXISTS(SELECT 1 FROM players WHERE id=? AND money>=10000)").bind(id,id),db.prepare("UPDATE players SET money=money+1000 WHERE id=? AND changes()=1").bind(id)]);text=a.meta.changes?"🏅 Награда 1000 ₽":"Условия не выполнены или награда получена";break;
case "/upgrade":[a]=await db.batch([db.prepare("UPDATE players SET money=money-10000 WHERE id=? AND money>=10000 AND EXISTS(SELECT 1 FROM business WHERE id=?) AND EXISTS(SELECT 1 FROM economy2 WHERE id=? AND upgraded=0)").bind(id,id,id),db.prepare("UPDATE economy2 SET upgraded=1 WHERE id=? AND changes()=1").bind(id)]);text=a.meta.changes?"Бизнес улучшен: доход +20%":"Нужен бизнес, 10 000 ₽ и отсутствие улучшения";break;
}
await send(text,keyboard);return new Response("OK");}
if(/^\/(auto|biz|buy|sell)\d+$/.test(cmd)){
const [,type,num]=cmd.match(/^\/(auto|biz|buy|sell)(\d+)$/),k=Number(num)-1;
const items=type==="auto"?cars:type==="biz"?businesses:goods;
if(!items[k]){await send("Нет такого товара.",keyboard);return new Response("OK");}
const v=items[k];let a;
if(type==="auto"){const old=cars.find(x=>x[0]===p.car),cost=v[1]-(old?Math.floor(old[1]*.7):0);if(p.car===v[0]){await send("Уже куплено.",keyboard);return new Response("OK");}a=await db.prepare("UPDATE players SET money=money-?,car=? WHERE id=? AND money>=? AND car=?").bind(cost,v[0],id,Math.max(0,cost),p.car).run();}
else if(type==="biz"){[a]=await db.batch([db.prepare("INSERT OR IGNORE INTO business(id,kind,claimed) SELECT id,?,? FROM players WHERE id=? AND money>=?").bind(k,now,id,v[1]),db.prepare("UPDATE players SET money=money-? WHERE id=? AND changes()=1").bind(v[1],id)]);}
else if(type==="buy"){const price=quote(k,Math.floor(now/86400));[a]=await db.batch([db.prepare("UPDATE players SET money=money-? WHERE id=? AND money>=?").bind(price,id,price),db.prepare("INSERT INTO goods(id,kind,qty) SELECT ?,?,1 WHERE changes()=1 ON CONFLICT(id,kind) DO UPDATE SET qty=qty+1").bind(id,k)]);}
else{[a]=await db.batch([db.prepare("UPDATE goods SET qty=qty-1 WHERE id=? AND kind=? AND qty>0").bind(id,k),db.prepare("UPDATE players SET money=money+? WHERE id=? AND changes()=1").bind(Math.floor(quote(k,Math.floor(now/86400))*.9),id)]);}
await send(a.meta.changes?"✅ "+(type==="sell"?"Продано: ":"Куплено: ")+v[0]:"Операция недоступна: проверь деньги, имущество или наличие бизнеса.",keyboard);return new Response("OK");}
if(m.chat.type==="private" && /^\/pay \d+ \d+$/.test(cmd)){
const [,target,amount]=cmd.split(" "),to=Number(target),sum=Number(amount);
if(!Number.isSafeInteger(to)||!Number.isSafeInteger(sum)||sum<1||sum>1000000||to===id){text="неверная сумма или ID";}
else{const a=await db.batch([db.prepare("UPDATE players SET money=money-? WHERE id=? AND money>=? AND EXISTS (SELECT 1 FROM players WHERE id=?)").bind(sum,id,sum,to),db.prepare("UPDATE players SET money=money+? WHERE id=? AND changes()=1").bind(sum,to)]);text=a[0].meta.changes?"переведено: "+rub(sum):"игрок не найден или не хватает денег";}
}else if(m.chat.type==="private" && /^\/player \d+$/.test(cmd)){
const other=await db.prepare("SELECT id,name,xp,respect FROM players WHERE id=?").bind(Number(cmd.split(" ")[1])).first();text=other?other.name+"\nID: "+other.id+"\nуровень: "+(1+Math.floor(other.xp/100))+"\nуважение: "+other.respect:"игрок не найден";
}else switch(cmd){
case "инвентарь":{const {results}=await db.prepare("SELECT kind,qty FROM goods WHERE id=? AND qty>0").bind(id).all();text="🎒 Инвентарь\n\n"+(results.map(v=>goods[v.kind][0]+" × "+v.qty+" /sell"+(v.kind+1)).join("\n")||"Пока пусто");break;}
case "задания":case "/task":{const day=Math.floor(now/86400),d=await db.prepare("SELECT * FROM daily_tasks WHERE id=? AND day=?").bind(id,day).first();if(cmd==="/task"){const [a]=await db.batch([db.prepare("UPDATE daily_tasks SET claimed=1 WHERE id=? AND day=? AND works>=3 AND claimed=0").bind(id,day),db.prepare("UPDATE players SET money=money+1500 WHERE id=? AND changes()=1").bind(id)]);text=a.meta.changes?"🎁 Получено 1500 ₽":"Задание не выполнено или награда уже получена";}else text="📋 Задание дня\nЗаработай 3 раза: "+Math.min(3,d?.works||0)+"/3\nНаграда: 1500 ₽\n"+(d?.claimed?"Получена":"/task — забрать награду");break;}
case "паспорт":case "/passport":text="📕 ИГРОВОЙ ПАСПОРТ\n\nимя и фамилия: "+passport.fullname+"\nномер: МП-"+String(passport.number).padStart(6,"0")+"\nвыдан: "+new Date(passport.issued*1000).toISOString().slice(0,10)+"\nместо регистрации: панельный район\nстатус: житель\n\nне является настоящим документом.";break;
case "соседи":text="свои люди\n\nтвой игровой ID: "+id+"\nнайти игрока: /player ID\nперевести деньги: /pay ID сумма\n\nпереводы доступны только в личном чате с ботом.\nрейтинг уважения: /respect\nрейтинг состояния: /wealth";break;
case "/respect":{const {results}=await db.prepare("SELECT name,respect FROM players ORDER BY respect DESC,id LIMIT 10").all();text="уважаемые люди района\n\n"+results.map((v,i)=>(i+1)+". "+v.name+" — "+v.respect).join("\n");break;}
case "/wealth":{const priceCase=(field,items)=>"CASE "+field+" "+items.map(v=>"WHEN '"+v[0]+"' THEN "+Math.floor(v[1]*0.7)).join(" ")+" ELSE 0 END";const {results}=await db.prepare("SELECT name,money+("+priceCase("home",homes)+")+("+priceCase("car",cars)+") AS wealth FROM players ORDER BY wealth DESC,id LIMIT 10").all();text="состояние игроков (деньги и имущество)\n\n"+results.map((v,i)=>(i+1)+". "+v.name+" — "+rub(v.wealth)).join("\n");break;}

case "профессии":text="карьерная лестница\n\n"+jobs.map((j,i)=>(p.xp>=i*100?"✓ ":"🔒 ")+(i+1)+". "+j+" — "+(i*100)+" опыта").join("\n");break;
case "бизнес":{const b=await db.prepare("SELECT * FROM business WHERE id=?").bind(id).first();text="бизнес на районе\n\n"+businesses.map((v,i)=>v[0]+" — "+rub(v[1])+", "+rub(v[2])+"/сутки /biz"+(i+1)).join("\n")+(b?"\n\nтвой бизнес: "+businesses[b.kind][0]+"\nзабрать доход: /collect\nулучшить за 10 000 ₽: /upgrade":"");break;}
case "/biz1":case "/biz2":case "/biz3":{const k=Number(cmd.slice(-1))-1,v=businesses[k];const a=await db.batch([db.prepare("INSERT OR IGNORE INTO business(id,kind,claimed) SELECT id,?,? FROM players WHERE id=? AND money>=?").bind(k,now,id,v[1]),db.prepare("UPDATE players SET money=money-? WHERE id=? AND changes()=1").bind(v[1],id)]);text=a[0].meta.changes?"открыт бизнес: "+v[0]:"не хватает денег или бизнес уже есть";break;}
case "/collect":{const b=await db.prepare("SELECT * FROM business WHERE id=?").bind(id).first();const days=b?Math.min(7,Math.floor((now-b.claimed)/86400)):0;if(!days){text="доход пока не накопился";break;}const upgrade=await db.prepare("SELECT upgraded FROM economy2 WHERE id=?").bind(id).first();const pay=Math.floor(days*businesses[b.kind][2]*(upgrade?.upgraded?1.2:1));const a=await db.batch([db.prepare("UPDATE business SET claimed=? WHERE id=? AND claimed=?").bind(b.claimed+days*86400,id,b.claimed),db.prepare("UPDATE players SET money=money+? WHERE id=? AND changes()=1").bind(pay,id)]);text=a[0].meta.changes?"доход: "+rub(pay):"доход уже забран";break;}
case "/buy1":case "/buy2":case "/buy3":case "/sell1":case "/sell2":case "/sell3":{const k=Number(cmd.slice(-1))-1,price=quote(k,Math.floor(now/86400)),buy=cmd.startsWith("/buy");if(buy){const a=await db.batch([db.prepare("UPDATE players SET money=money-? WHERE id=? AND money>=?").bind(price,id,price),db.prepare("INSERT INTO goods(id,kind,qty) SELECT ?,?,1 WHERE changes()=1 ON CONFLICT(id,kind) DO UPDATE SET qty=qty+1").bind(id,k)]);text=a[0].meta.changes?"куплено: "+goods[k][0]:"не хватает денег";}else{const a=await db.batch([db.prepare("UPDATE goods SET qty=qty-1 WHERE id=? AND kind=? AND qty>0").bind(id,k),db.prepare("UPDATE players SET money=money+? WHERE id=? AND changes()=1").bind(Math.floor(price*0.9),id)]);text=a[0].meta.changes?"продано: "+goods[k][0]:"нет такого товара";}break;}

case "/start":case "мой персонаж":text="🏙 между панельками\n\nну что, "+name+", как жизнь?\n\n💸 на кармане: "+rub(p.money)+"\n⭐ уровень: "+(1+Math.floor(p.xp/100))+"\n👑 статус: "+(p.money>=1000000?"миллионер":p.money>=100000?"состоятельный":p.xp>=100?"местный":"новичок")+"\n📈 опыт: "+p.xp+"\n🤝 уважение: "+p.respect+"\n🏠 хата: "+p.home+"\n🚘 транспорт: "+p.car;break;
case "движ":{const n=Math.floor(Math.random()*events.length);const e=[100+(n%6)*80,1+n%5,events[n]+"."];const r=await db.prepare("UPDATE players SET money=money+?,respect=respect+?,xp=xp+5,last_event=? WHERE id=? AND last_event<=?").bind(e[0],e[1],now,id,now-600).run();text=r.meta.changes?e[2]+"\nденьги: +"+rub(e[0])+"\nуважение: +"+e[1]:"во дворе тихо. возвращайся позже.";break;}
case "бонус":{const r=await db.prepare("UPDATE players SET money=money+1000,last_bonus=? WHERE id=? AND last_bonus<=?").bind(now,id,now-86400).run();text=r.meta.changes?"ежедневный бонус: 1 000 ₽":"бонус уже получен.";break;}
case "карман":text="💸 наличные: "+rub(p.money)+"\nуважение: "+p.respect+"\nопыт: "+p.xp;break;
case "барахолка":{const {results}=await db.prepare("SELECT kind,qty FROM goods WHERE id=?").bind(id).all();text="районная барахолка\n\nвелосипед — 2 000 ₽ /bike\nкомната — 25 000 ₽ /room\nваз-2109 — 45 000 ₽ /car\\n\\nтовары дня";text+="\n"+goods.map((g,i)=>g[0]+" — "+rub(quote(i,Math.floor(now/86400)))+" (у тебя "+(results.find(x=>x.kind===i)?.qty||0)+") /buy"+(i+1)+" /sell"+(i+1)).join("\n");break;}
case "хата":text="🏠 твоя хата: "+p.home+"\n\n"+homes.map((v,i)=>v[0]+" — "+rub(v[1])+" /home"+(i+1)).join("\n")+"\nпродать: /sellhome";break;
case "гараж":text="🚘 транспорт: "+p.car+"\n\n"+cars.map((v,i)=>v[0]+" — "+rub(v[1])+" /auto"+(i+1)).join("\n")+"\nпродать: /sellcar";break;
case "/bike":case "/car":case "/room":case "/auto1":case "/auto2":case "/auto3":case "/auto4":case "/auto5":case "/auto6":case "/home1":case "/home2":case "/home3":case "/home4":case "/home5":{const home=cmd==="/room"||cmd.startsWith("/home"),items=home?homes:cars,field=home?"home":"car",empty=home?"комната у бабушки":"нет",k=cmd==="/bike"||cmd==="/room"?0:cmd==="/car"?1:Number(cmd.slice(-1))-1,v=items[k],old=items.find(x=>x[0]===p[field]),credit=old?Math.floor(old[1]*0.7):0,cost=v[1]-credit;if(p[field]===v[0]){text="у тебя уже есть это имущество";break;}const r=await db.prepare("UPDATE players SET money=money-?, "+field+"=? WHERE id=? AND money>=? AND "+field+"=?").bind(cost,v[0],id,Math.max(0,cost),p[field]).run();text=r.meta.changes?"теперь у тебя: "+v[0]+"\nзачёт старого имущества: "+rub(credit):"не хватает денег или имущество изменилось";break;}
case "/sellhome":case "/sellcar":{const home=cmd==="/sellhome",field=home?"home":"car",empty=home?"комната у бабушки":"нет",old=(home?homes:cars).find(x=>x[0]===p[field]);if(!old){text="продавать нечего";break;}const pay=Math.floor(old[1]*0.7);const r=await db.prepare("UPDATE players SET money=money+?, "+field+"=? WHERE id=? AND "+field+"=?").bind(pay,empty,id,p[field]).run();text=r.meta.changes?"продано за "+rub(pay):"имущество уже изменилось";break;}
case "топ":{const {results}=await db.prepare("SELECT name,money FROM players ORDER BY money DESC,id LIMIT 10").all();text="🏆 богатейшие на районе\n\n"+results.map((v,i)=>(i+1)+". "+v.name+" — "+rub(v.money)).join("\n");break;}
case "настройки":text="между панельками v1.3\nObsidian Software Works © 2026";break;
default:return new Response("OK");
}
const res=await fetch("https://api.telegram.org/bot"+env.BOT_TOKEN+"/sendMessage",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({chat_id:m.chat.id,text,reply_markup:keyboard})});
if(!res.ok)console.error("Telegram API error",res.status);
return new Response("OK");
}catch(e){console.error(e.message);return new Response("Error",{status:500});}
}};