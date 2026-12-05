const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const app = express();
const PORT = process.env.PORT || 3000;
const PRODUCTION = process.env.NODE_ENV === 'production';
const DATA_DIR = process.env.JOGANG_DATA_DIR || process.env.RAILWAY_VOLUME_MOUNT_PATH || path.join(__dirname, 'data');
const DB = path.join(DATA_DIR, 'db.json');
const SEED_DB = path.join(__dirname, 'data-seed.json');
app.use(express.json({limit:'24mb'}));
app.disable('x-powered-by');
app.use((req,res,next)=>{res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('X-Frame-Options','DENY');res.setHeader('Referrer-Policy','strict-origin-when-cross-origin');res.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=()');if(PRODUCTION)res.setHeader('Strict-Transport-Security','max-age=31536000; includeSubDomains');next();});
app.use(express.static(path.join(__dirname, 'public')));
app.get('/uploads/cards/:filename',(req,res)=>{
  const filename=req.params.filename;
  if(!/^[A-Za-z0-9-]+\.(jpg|png|webp)$/.test(filename))return res.sendStatus(404);
  const file=path.join(DATA_DIR,'uploads','cards',filename);
  if(!fs.existsSync(file))return res.sendStatus(404);
  res.setHeader('Cache-Control','public, max-age=86400');res.sendFile(file);
});
const sessions = new Map(), loginAttempts = new Map(), registrationAttempts = new Map();
const SESSION_COOKIE = 'jg_session';
const SESSION_MS = 7 * 24 * 60 * 60 * 1000;
function passwordDigest(password, salt) { return crypto.pbkdf2Sync(password, salt, 210000, 32, 'sha256').toString('hex'); }
function newPassword(password) { const salt=crypto.randomBytes(16).toString('hex'); return {passwordSalt:salt,passwordHash:passwordDigest(password,salt)}; }
function cookieToken(req) { const raw=req.headers.cookie||'';const part=raw.split(';').map(x=>x.trim()).find(x=>x.startsWith(SESSION_COOKIE+'='));return part?decodeURIComponent(part.slice(SESSION_COOKIE.length+1)):''; }
function sessionUser(req) { const token=cookieToken(req),session=sessions.get(token);if(!session||session.expires<Date.now()){if(token)sessions.delete(token);return null;}return read().users.find(u=>u.id===session.userId)||null; }
function setSession(res,user) { const token=crypto.randomBytes(32).toString('hex');sessions.set(token,{userId:user.id,expires:Date.now()+SESSION_MS});res.setHeader('Set-Cookie',`${SESSION_COOKIE}=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${Math.floor(SESSION_MS/1000)}${PRODUCTION?'; Secure':''}`); }
function clearSession(req,res) { const token=cookieToken(req);if(token)sessions.delete(token);res.setHeader('Set-Cookie',`${SESSION_COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${PRODUCTION?'; Secure':''}`); }
app.use('/api',(req,res,next)=>{
  if(req.path==='/login'||req.path==='/register')return next();
  const member=sessionUser(req);req.authUser=member;
  if(req.method==='GET'&&req.path==='/config')return next();
  if(req.method==='GET'&&req.path.startsWith('/sellers/'))return next();
  if(req.method==='GET'&&req.path==='/state'){
    const db=read(),now=Date.now();let changed=false;
    const activeUser=member&&db.users.find(u=>u.id===member.id);
    if(activeUser){activeUser.lastActiveAt=new Date(now).toISOString();changed=true;}
    for(const project of [...(db.groups||[]),...(db.rides||[])]){
      const deadline=project.groupDeadline||project.paymentDeadline;
      if(!deadline||new Date(deadline).getTime()>now||project.status!=='招募中')continue;
      const members=project.contributions||project.reservations||[];
      const total=members.reduce((n,p)=>n+(p.status.startsWith('Mock 已付款')?Number(p.amount||0):0),0);
      const met=(project.joined||0)>=Number(project.minMembers||2)&&(!Number(project.targetAmount||0)||total>=Number(project.targetAmount));
      if(met){project.status='達標，等待履約（Demo）';changed=true;continue;}
      project.status='條件未達（Demo 已退款）';
      for(const p of members.filter(x=>x.status.startsWith('Mock 已付款'))){
        p.status='條件未達，Demo 退款紀錄';
        db.refunds=db.refunds||[];db.refunds.unshift({id:id('RF'),orderId:project.id,email:p.email,amount:p.amount,reason:'未達成團門檻，依預設規則建立模擬退款',status:'Demo 已記錄退款（未執行真實退款）',createdAt:new Date().toISOString()});
        db.ledgerEntries=db.ledgerEntries||[];db.ledgerEntries.unshift({id:id('LED'),projectId:project.id,project:project.title,type:'條件未達退款（Mock）',amount:-Number(p.amount||0),member:p.email,note:'Demo 退款紀錄；無真實金流',createdAt:new Date().toISOString()});
      }
      changed=true;
    }
    if(changed)write(db);return next();
  }
  if(!member)return res.status(401).json({error:'請先登入 Demo 帳戶'});
  if(req.path.startsWith('/admin')&&member.role!=='admin')return res.status(403).json({error:'此操作限管理員 Demo 帳戶'});
  req.demoUser=member;next();
});
function read(){ if(!fs.existsSync(DB)){fs.mkdirSync(DATA_DIR,{recursive:true});fs.copyFileSync(SEED_DB,DB);}return JSON.parse(fs.readFileSync(DB,'utf8')); }
function write(db){ fs.writeFileSync(DB,JSON.stringify(db,null,2),'utf8'); }
function id(prefix){return prefix+'-'+Date.now().toString(36).toUpperCase()+'-'+Math.random().toString(36).slice(2,5).toUpperCase()}
function taipeiToday(){return new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())}
function isISODate(value){if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;const parsed=new Date(`${value}T00:00:00.000Z`);return Number.isFinite(parsed.getTime())&&parsed.toISOString().slice(0,10)===value}
function isClockTime(value){return typeof value==='string'&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)}
function normalizeRideStops(rawStops,legacyLocation,legacyTime,departureTime){
  const source=Array.isArray(rawStops)?rawStops:(legacyLocation||legacyTime?[{location:legacyLocation,time:legacyTime}]:[]);
  if(source.length>20)throw new Error('停靠站最多可新增 20 站。');
  let previous=Number(String(departureTime||'').slice(0,2))*60+Number(String(departureTime||'').slice(3,5));
  const stops=[];
  for(const raw of source){
    const location=String(raw?.location??raw?.stopLocation??'').trim(),time=String(raw?.time??raw?.stopTime??'').trim();
    if(!location&&!time)continue;
    if(!location||!isClockTime(time))throw new Error('每個停靠站都需同時填寫停靠地點與預計停靠時間。');
    const minutes=Number(time.slice(0,2))*60+Number(time.slice(3,5));
    if(minutes<=previous)throw new Error('停靠時間需晚於出發時間，且依路線順序逐站遞增。');
    stops.push({location,time});previous=minutes;
  }
  return stops;
}
function prepareCardImage(data){
  const match=String(data||'').match(/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/);
  if(!match)throw Object.assign(new Error('照片格式請使用 JPG、PNG 或 WebP'),{status:400});
  const bytes=Buffer.from(match[2],'base64');
  if(!bytes.length||bytes.length>450*1024)throw Object.assign(new Error('每張照片壓縮後需小於 450 KB'),{status:413});
  const valid=match[1]==='jpeg'?bytes[0]===0xff&&bytes[1]===0xd8&&bytes[2]===0xff:match[1]==='png'?bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP';
  if(!valid)throw Object.assign(new Error('無法辨識此圖片檔案'),{status:400});
  return {bytes,extension:match[1]==='jpeg'?'jpg':match[1]};
}
function score(u){const c=u.credit||{};return Math.max(0,Math.min(100,Math.round((c.completion||0)*.35+(c.review||0)*.25+(c.punctual||0)*.2+(100-(c.disputes||0)*20)*.2)));}
app.get('/health',(req,res)=>{try{read();res.json({status:'ok'});}catch(e){res.status(500).json({status:'error'});}});
app.get('/api/state',(req,res)=>{
  const d=read(),actor=req.authUser,email=actor?.email,admin=actor?.role==='admin';
  const {conversations,...visibleDb}=d;
  const publicProject=x=>{
    if(admin)return x;
    const {contributions,reservations,email,hostEmail,...safe}=x;
    return {...safe,isOwner:Boolean(actor&&(email===actor.email||hostEmail===actor.email))};
  };
  res.json({...visibleDb,
    cards:(d.cards||[]).map(({sellerEmail,...card})=>{
      const legacyMatches=sellerEmail?[]:(d.users||[]).filter(member=>member.name===card.seller);
      const chatSellerEmail=sellerEmail||(legacyMatches.length===1?legacyMatches[0].email:'');
      const seller=(d.users||[]).find(member=>member.email===chatSellerEmail),chatSeller=Boolean(seller);
      return {...card,sellerId:seller?.id||'',seller:seller?.sellerProfile?.displayName||card.seller,isMine:Boolean(actor&&chatSellerEmail===actor.email),canChat:Boolean(chatSeller&&actor?.email!==chatSellerEmail)};
    }),
    users:(admin?d.users:actor?[actor]:[]).map(u=>({...u,password:undefined,passwordHash:undefined,passwordSalt:undefined,demoSeed:undefined,score:score(u)})),
    orders:(admin?d.orders:(d.orders||[]).filter(order=>order.buyer===email||order.sellerEmail===email||(!order.sellerEmail&&actor&&(d.users||[]).filter(member=>member.name===order.seller).some(member=>member.email===email)))).map(order=>{
      const isBuyer=order.buyer===email,isSeller=!isBuyer;
      const seller=(d.users||[]).find(member=>member.email===order.sellerEmail)||((d.users||[]).find(member=>member.name===order.seller));
      const buyer=(d.users||[]).find(member=>member.email===order.buyer);
      const {sellerEmail,buyer:buyerEmail,...safeOrder}=order;
      return {...safeOrder,seller:seller?.sellerProfile?.displayName||order.seller,buyerName:buyer?.name||order.buyerName||'買家會員',isBuyer,isSeller};
    }),
    refunds:admin?d.refunds:d.refunds.filter(x=>x.email===email),
    disputes:admin?d.disputes:d.disputes.filter(x=>x.email===email),
    reviews:admin?(d.reviews||[]):(d.reviews||[]).filter(x=>x.from===email||x.to===actor?.name||x.toEmail===email),
    ledgerEntries:admin?(d.ledgerEntries||[]):(d.ledgerEntries||[]).filter(x=>x.member===email),
    groups:d.groups.filter(g=>admin||!g.archived).map(publicProject),rides:d.rides.map(publicProject)
  });
});
app.get('/api/sellers/:id',(req,res)=>{
  const db=read(),seller=(db.users||[]).find(member=>member.id===req.params.id);
  if(!seller)return res.status(404).json({error:'找不到這位賣家'});
  const email=seller.email,name=seller.name,profile=seller.sellerProfile||{};
  const ownsOrder=order=>order.sellerEmail===email||(!order.sellerEmail&&order.seller===name);
  const sellerOrders=(db.orders||[]).filter(ownsOrder),completed=sellerOrders.filter(order=>String(order.status||'').includes('完成'));
  const reviews=(db.reviews||[]).filter(review=>review.toEmail===email||(!review.toEmail&&review.to===name));
  const paidOrders=sellerOrders.filter(order=>{const status=String(order.status||'');return status!=='待付款'&&status!=='已取消'&&!status.includes('退款');});
  const shippedOrders=paidOrders.filter(order=>order.shippedAt||order.completedAt||String(order.status||'')==='待收貨'||String(order.status||'').includes('完成'));
  const since=Date.now()-30*24*60*60*1000;
  const recentSold=completed.filter(order=>new Date(order.completedAt||order.createdAt||0).getTime()>=since).reduce((sum,order)=>sum+Number(order.quantity||1),0);
  const positive=reviews.filter(review=>Number(review.rating)>=4).length;
  const products=(db.cards||[]).filter(card=>(card.sellerEmail===email||(!card.sellerEmail&&card.seller===name))&&card.status==='上架中').map(({sellerEmail,...card})=>({...card,sellerId:seller.id,seller:profile.displayName||card.seller}));
  const reviewerNames=new Map((db.users||[]).map(member=>[member.email,member.name]));
  res.json({seller:{id:seller.id,handle:`@jg-${String(seller.id).toLowerCase()}`,name:profile.displayName||name,avatar:profile.avatar||'',bio:profile.bio||'',announcement:profile.announcement||'',shippingInfo:profile.shippingInfo||'',paymentInfo:profile.paymentInfo||'',lastActiveAt:seller.lastActiveAt||''},stats:{recentSold,completedOrders:completed.length,totalOrders:sellerOrders.length,reviewCount:reviews.length,averageRating:reviews.length?Number((reviews.reduce((sum,item)=>sum+Number(item.rating||0),0)/reviews.length).toFixed(1)):null,positiveRate:reviews.length?Math.round(positive*100/reviews.length):null,shippedOrders:shippedOrders.length,paidOrders:paidOrders.length,shippingRate:paidOrders.length?Math.round(shippedOrders.length*100/paidOrders.length):null},reviews:reviews.map(review=>({rating:Number(review.rating||0),note:String(review.note||''),createdAt:review.createdAt||'',from:reviewerNames.get(review.from)||'會員'})),products});
});
app.get('/api/config',(req,res)=>res.json({demoAccountsEnabled:!PRODUCTION,registrationEnabled:true}));
app.post('/api/login',(req,res)=>{
  const key=req.ip||req.socket.remoteAddress,now=Date.now(),entry=loginAttempts.get(key)||{count:0,since:now};
  if(now-entry.since>15*60*1000){entry.count=0;entry.since=now;}
  if(entry.count>=10)return res.status(429).json({error:'登入嘗試次數過多，請稍後再試'});
  const email=String(req.body.email||'').trim().toLowerCase(),password=String(req.body.password||''),db=read();
  const u=db.users.find(x=>String(x.email).toLowerCase()===email);
  const expected=u&&u.passwordHash?Buffer.from(u.passwordHash,'hex'):Buffer.alloc(0),actual=u?Buffer.from(passwordDigest(password,u.passwordSalt||''),'hex'):Buffer.alloc(0);
  const valid=Boolean(u&&expected.length===actual.length&&expected.length>0&&crypto.timingSafeEqual(actual,expected));
  if(!valid||(PRODUCTION&&u.demoSeed)||(PRODUCTION&&u.role==='admin'&&!process.env.JOGANG_ADMIN_PASSWORD)){
    entry.count++;loginAttempts.set(key,entry);return res.status(401).json({error:'帳號或密碼錯誤'});
  }
  loginAttempts.delete(key);u.lastActiveAt=new Date().toISOString();write(db);setSession(res,u);
  res.json({user:{...u,password:undefined,passwordHash:undefined,passwordSalt:undefined,demoSeed:undefined,score:score(u)}});
});
app.post('/api/logout',(req,res)=>{clearSession(req,res);res.json({ok:true});});
app.post('/api/register',(req,res)=>{
  const key=req.ip||req.socket.remoteAddress,now=Date.now(),attempt=registrationAttempts.get(key)||{count:0,since:now};
  if(now-attempt.since>60*60*1000){attempt.count=0;attempt.since=now;}
  if(attempt.count>=8)return res.status(429).json({error:'註冊次數過多，請稍後再試'});
  const db=read(),name=String(req.body.name||'').trim(),email=String(req.body.email||'').trim().toLowerCase(),password=String(req.body.password||'');
  if(!name||!email||!password)return res.status(400).json({error:'請填妥所有欄位'});
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return res.status(400).json({error:'請輸入有效的 Email'});
  if(password.length<8)return res.status(400).json({error:'密碼至少需要 8 個字元'});
  if(db.users.some(u=>String(u.email).toLowerCase()===email))return res.status(409).json({error:'此 Email 已註冊'});
  const u={id:id('U'),name,email,...newPassword(password),role:'member',createdAt:new Date().toISOString(),credit:{completion:100,review:80,punctual:100,disputes:0},kyc:'未驗證（Demo）'};
  db.users.push(u);write(db);attempt.count++;registrationAttempts.set(key,attempt);setSession(res,u);res.json({user:{...u,password:undefined,passwordHash:undefined,passwordSalt:undefined,demoSeed:undefined,score:score(u)}});
});
app.post('/api/cards',(req,res)=>{
  const db=read(),{title,artist,price,condition,evidence}=req.body;
  if(!String(title||'').trim()||!String(artist||'').trim())return res.status(400).json({error:'請提供商品名稱與藝人／團體'});
  const imageDatas=req.body.imageDatas;
  if(!Array.isArray(imageDatas)||imageDatas.length<1)return res.status(400).json({error:'至少新增一張小卡照片才能上架'});
  if(imageDatas.length>10)return res.status(400).json({error:'每張小卡最多可上傳 10 張照片'});
  const productKind=req.body.productKind==='member-set'?'member-set':'single';
  const memberVariants=productKind==='member-set'?req.body.variants:[];
  if(productKind==='member-set'&&(!Array.isArray(memberVariants)||memberVariants.length<1||memberVariants.length>20))return res.status(400).json({error:'整套小卡請新增 1 至 20 位成員'});
  const names=new Set();
  if(productKind==='member-set')for(const variant of memberVariants){
    const name=String(variant?.name||'').trim(),variantPrice=Number(variant?.price),stock=Number(variant?.stock);
    if(!name||!Number.isFinite(variantPrice)||variantPrice<1||!Number.isInteger(stock)||stock<0)return res.status(400).json({error:'每位成員都需有名稱、有效價格及 0 以上整數庫存'});
    const key=name.toLocaleLowerCase();if(names.has(key))return res.status(400).json({error:'成員名稱不可重複'});names.add(key);
  }
  if(productKind==='single'&&(!Number.isFinite(Number(price))||Number(price)<1||!Number.isInteger(Number(req.body.stock))||Number(req.body.stock)<0))return res.status(400).json({error:'一般小卡請提供有效價格與 0 以上整數庫存'});
  let prepared=[],preparedVariants=[],totalBytes=0;
  try {
    prepared=imageDatas.map(data=>prepareCardImage(data));
    preparedVariants=productKind==='member-set'?memberVariants.map(variant=>variant.imageData?prepareCardImage(variant.imageData):null):[];
    totalBytes=[...prepared,...preparedVariants.filter(Boolean)].reduce((sum,image)=>sum+image.bytes.length,0);
  } catch(error) { return res.status(error.status||400).json({error:error.message||'照片資料無法處理'}); }
  if(totalBytes>9000*1024)return res.status(413).json({error:'商品照片總容量需小於 9 MB'});
  const folder=path.join(DATA_DIR,'uploads','cards');fs.mkdirSync(folder,{recursive:true});
  const imageUrls=prepared.map(image=>{const filename=`${id('IMG')}.${image.extension}`;fs.writeFileSync(path.join(folder,filename),image.bytes);return `/uploads/cards/${filename}`;});
  const variants=productKind==='member-set'?memberVariants.map((variant,index)=>{
    const image=preparedVariants[index],imageUrl=image?(()=>{const filename=`${id('IMG')}.${image.extension}`;fs.writeFileSync(path.join(folder,filename),image.bytes);return `/uploads/cards/${filename}`;})():String(variant.imageUrl||'');
    return {id:id('VAR'),name:String(variant.name).trim(),imageUrl,price:Number(variant.price),stock:Number(variant.stock)};
  }):[];
  const unitPrice=productKind==='member-set'?Math.min(...variants.map(variant=>variant.price)):Number(price);
  const stock=productKind==='member-set'?variants.reduce((sum,variant)=>sum+variant.stock,0):Number(req.body.stock);
  const item={id:id('CARD'),title:String(title).trim(),artist:String(artist).trim(),price:unitPrice,stock,variants,productKind,productStatus:String(req.body.productStatus||'現貨'),category:String(req.body.category||'小卡'),subcategory:String(req.body.subcategory||''),shippingMethod:String(req.body.shippingMethod||''),shippingTime:String(req.body.shippingTime||''),paymentMethod:String(req.body.paymentMethod||''),condition,evidence,imageUrls,imageUrl:imageUrls[0],seller:req.authUser.name,sellerEmail:req.authUser.email,status:'上架中',createdAt:new Date().toISOString()};
  db.cards.unshift(item);write(db);res.json(item);
});
function chatMember(conversation,email){return email===conversation.buyerEmail||email===conversation.sellerEmail;}
function chatProductSnapshot(card){return {cardId:card.id,title:card.title,price:Number(card.price||0),imageUrls:Array.isArray(card.imageUrls)&&card.imageUrls.length?card.imageUrls:(card.imageUrl?[card.imageUrl]:[])};}
function publicChatMessage(message,email){return {id:message.id,senderName:message.senderName,text:message.text,createdAt:message.createdAt,isMine:message.senderEmail===email};}
app.get('/api/chats',(req,res)=>{
  const db=read(),email=req.authUser.email;
  const conversations=(db.conversations||[]).filter(item=>chatMember(item,email)).sort((a,b)=>new Date(b.updatedAt||b.createdAt||0)-new Date(a.updatedAt||a.createdAt||0)).map(item=>({
    id:item.id,product:item.product,otherName:email===item.buyerEmail?((db.users||[]).find(user=>user.email===item.sellerEmail)?.sellerProfile?.displayName||item.sellerName):item.buyerName,
    sellerId:(db.users||[]).find(user=>user.email===item.sellerEmail)?.id||'',
    lastMessage:item.lastMessage||'',lastMessageAt:item.lastMessageAt||item.updatedAt||item.createdAt,
    unreadCount:email===item.buyerEmail?Number(item.unreadBuyer||0):Number(item.unreadSeller||0)
  }));
  res.json({conversations,unreadTotal:conversations.reduce((total,item)=>total+item.unreadCount,0)});
});
app.post('/api/chats/open',(req,res)=>{
  const db=read(),email=req.authUser.email,card=(db.cards||[]).find(item=>item.id===String(req.body.cardId||''));
  if(!card||card.status!=='上架中')return res.status(404).json({error:'此小卡目前無法洽詢'});
  let sellerEmail=card.sellerEmail;
  if(!sellerEmail){const matches=(db.users||[]).filter(member=>member.name===card.seller);if(matches.length===1)sellerEmail=matches[0].email;}
  const seller=(db.users||[]).find(member=>member.email===sellerEmail);
  if(!seller)return res.status(409).json({error:'這筆刊登尚未連結可用會員帳號，暫時無法站內聊聊'});
  if(sellerEmail===email)return res.status(409).json({error:'這是你刊登的小卡，無法與自己建立對話'});
  db.conversations=db.conversations||[];
  let conversation=db.conversations.find(item=>item.cardId===card.id&&item.buyerEmail===email&&item.sellerEmail===sellerEmail);
  if(!conversation){
    conversation={id:id('CHAT'),cardId:card.id,buyerEmail:email,sellerEmail,buyerName:req.authUser.name,sellerName:seller.name,product:chatProductSnapshot(card),messages:[],unreadBuyer:0,unreadSeller:0,createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()};
    db.conversations.unshift(conversation);write(db);
  }
  res.json({id:conversation.id});
});
app.get('/api/chats/:id',(req,res)=>{
  const db=read(),email=req.authUser.email,conversation=(db.conversations||[]).find(item=>item.id===req.params.id);
  if(!conversation||!chatMember(conversation,email))return res.status(404).json({error:'找不到此對話'});
  const isBuyer=email===conversation.buyerEmail,unreadKey=isBuyer?'unreadBuyer':'unreadSeller';
  if(Number(conversation[unreadKey]||0)>0){conversation[unreadKey]=0;write(db);}
  const seller=(db.users||[]).find(member=>member.email===conversation.sellerEmail);
  res.json({id:conversation.id,product:conversation.product,otherName:isBuyer?(seller?.sellerProfile?.displayName||conversation.sellerName):conversation.buyerName,viewerIsBuyer:isBuyer,sellerId:seller?.id||'',seller:isBuyer&&seller?{id:seller.id,name:seller.sellerProfile?.displayName||seller.name,avatar:seller.sellerProfile?.avatar||'',handle:`@jg-${String(seller.id).toLowerCase()}`} :null,messages:(conversation.messages||[]).map(message=>publicChatMessage(message,email))});
});
app.post('/api/chats/:id/messages',(req,res)=>{
  const db=read(),email=req.authUser.email,conversation=(db.conversations||[]).find(item=>item.id===req.params.id);
  if(!conversation||!chatMember(conversation,email))return res.status(404).json({error:'找不到此對話'});
  const text=String(req.body.text||'').trim();
  if(!text)return res.status(400).json({error:'訊息不能空白'});
  if(text.length>2000)return res.status(413).json({error:'訊息最多 2000 個字'});
  const isBuyer=email===conversation.buyerEmail,member=(db.users||[]).find(item=>item.email===email);
  const message={id:id('MSG'),senderEmail:email,senderName:member?.name||req.authUser.name,text,createdAt:new Date().toISOString()};
  conversation.messages=conversation.messages||[];conversation.messages.push(message);conversation.lastMessage=text;conversation.lastMessageAt=message.createdAt;conversation.updatedAt=message.createdAt;
  const unreadKey=isBuyer?'unreadSeller':'unreadBuyer';conversation[unreadKey]=Number(conversation[unreadKey]||0)+1;
  write(db);res.json({message:publicChatMessage(message,email)});
});
app.post('/api/groups',(req,res)=>{
  const db=read(),{title,artist,deliveryDays,groupDeadline,paymentDeadline,location,targetAmount,contribution,minMembers,capacity,currency,fulfillment,paymentMethod,shippingMethod,extraFees,refundRule}=req.body;
  if(!title||!groupDeadline||!paymentDeadline||!Number.isFinite(Number(deliveryDays))||Number(deliveryDays)<1||!Number.isFinite(Number(capacity))||Number(capacity)<2)return res.status(400).json({error:'請提供有效的揪團名稱、出貨天數、成團截止日、付款截止日與人數'});
  const item={id:id('GROUP'),title,artist,deliveryDays:Number(deliveryDays),groupDeadline,paymentDeadline,location,targetAmount:Number(targetAmount||0),contribution:Number(contribution||0),minMembers:Number(minMembers||2),capacity:Number(capacity),currency:currency||'TWD',fulfillment,paymentMethod,shippingMethod,extraFees,refundRule,host:req.authUser.name,email:req.authUser.email,joined:1,paidAmount:0,status:'招募中',contributions:[]};
  db.groups.unshift(item);write(db);res.json(item);
});
app.post('/api/rides',(req,res)=>{
  const db=read(),{title,event,date,groupDeadline,paymentDeadline,departure,boardingLocation,departureTime,stopLocation,stopTime,stops:rawStops,arrivalLocation,price,minMembers,capacity,insuranceInfo}=req.body;
  const rideTitle=String(title||'').trim(),rideEvent=String(event||'').trim();
  const boarding=String(boardingLocation||departure||'').trim(),stop=String(stopLocation||'').trim(),destination=String(arrivalLocation||'').trim();
  if(!rideTitle||!rideEvent||!boarding||!destination||!isISODate(date)||!isClockTime(departureTime)||!isISODate(groupDeadline)||groupDeadline<taipeiToday()||!isISODate(paymentDeadline)||!Number.isFinite(Number(price))||Number(price)<1)return res.status(400).json({error:'請提供有效的上下車地點、出發日期與時間、成團截止日及車資'});
  let normalizedStops;try{normalizedStops=normalizeRideStops(rawStops,stop,stopTime,departureTime);}catch(error){return res.status(400).json({error:error.message});}
  const item={id:id('RIDE'),title:rideTitle,event:rideEvent,date,groupDeadline,paymentDeadline,departure:boarding,boardingLocation:boarding,departureTime,stops:normalizedStops,stopLocation:normalizedStops[0]?.location||'',stopTime:normalizedStops[0]?.time||'',arrivalLocation:destination,price:Number(price),minMembers:Number(minMembers||2),capacity:Number(capacity||20),insuranceInfo,host:req.authUser.name,email:req.authUser.email,joined:1,paidAmount:0,status:'招募中',reservations:[]};
  db.rides.unshift(item);write(db);res.json(item);
});
app.post('/api/rides/:id',(req,res)=>{
  const db=read(),ride=(db.rides||[]).find(item=>item.id===req.params.id);
  if(!ride)return res.status(404).json({error:'找不到這筆包車'});
  if(req.authUser.role!=='admin'&&ride.email!==req.authUser.email)return res.status(403).json({error:'只有包車發起人可以編輯'});
  const {title,event,date,groupDeadline,paymentDeadline,departure,boardingLocation,departureTime,stopLocation,stopTime,stops:rawStops,arrivalLocation,price,minMembers,capacity,insuranceInfo}=req.body;
  const rideTitle=String(title||'').trim(),rideEvent=String(event||'').trim();
  const boarding=String(boardingLocation||departure||'').trim(),stop=String(stopLocation||'').trim(),destination=String(arrivalLocation||'').trim();
  if(!rideTitle||!rideEvent||!boarding||!destination||!isISODate(date)||!isClockTime(departureTime)||!isISODate(groupDeadline)||groupDeadline<taipeiToday()||!isISODate(paymentDeadline)||!Number.isFinite(Number(price))||Number(price)<1||!Number.isFinite(Number(capacity))||Number(capacity)<2)return res.status(400).json({error:'請提供有效的包車地點與時間，且成團截止日不可早於今天'});
  let normalizedStops;try{normalizedStops=normalizeRideStops(rawStops,stop,stopTime,departureTime);}catch(error){return res.status(400).json({error:error.message});}
  Object.assign(ride,{title:rideTitle,event:rideEvent,date,groupDeadline,paymentDeadline,departure:boarding,boardingLocation:boarding,departureTime,stops:normalizedStops,stopLocation:normalizedStops[0]?.location||'',stopTime:normalizedStops[0]?.time||'',arrivalLocation:destination,price:Number(price),minMembers:Number(minMembers||2),capacity:Number(capacity),insuranceInfo});
  write(db);res.json(ride);
});
function planCardOrders(db,buyerEmail,lines){
  if(!Array.isArray(lines)||!lines.length||lines.length>20)throw Object.assign(new Error('請提供 1 至 20 項購物車商品'),{status:400});
  const plans=[],inventory=new Map();
  for(const line of lines){
    const card=(db.cards||[]).find(item=>item.id===String(line.cardId||''));
    if(!card||card.status!=='上架中')throw Object.assign(new Error('此商品已下架或不存在'),{status:404});
    const quantity=Number(line.quantity||1);
    if(!Number.isInteger(quantity)||quantity<1||quantity>20)throw Object.assign(new Error('商品數量需為 1 至 20 的整數'),{status:400});
    let variant=null;
    if(Array.isArray(card.variants)&&card.variants.length){
      variant=card.variants.find(item=>item.id===String(line.variantId||''));
      if(!variant)throw Object.assign(new Error('請選擇有效的小卡成員'),{status:400});
    }else if(line.variantId)throw Object.assign(new Error('一般單張小卡不接受成員選項'),{status:400});
    const inventoryOwner=variant||(Number.isInteger(Number(card.stock))&&card.stock!==undefined?card:null);
    if(inventoryOwner){
      const key=`${card.id}:${variant?variant.id:'single'}`,record=inventory.get(key)||{card,variant:variant||null,quantity:0,available:Number(inventoryOwner.stock)};
      record.quantity+=quantity;
      if(record.quantity>record.available)throw Object.assign(new Error(`${variant?variant.name:card.title} 庫存不足，目前剩餘 ${record.available}`),{status:409});
      inventory.set(key,record);
    }
    const unitPrice=Number(variant?variant.price:card.price),memberName=variant?.name||'';
    plans.push({id:id('ORD'),cardId:card.id,variantId:variant?.id||'',memberName,quantity,unitPrice,title:memberName?`${card.title}｜${memberName}`:card.title,amount:unitPrice*quantity,buyer:buyerEmail,seller:card.seller,sellerEmail:card.sellerEmail||'',status:'待付款',createdAt:new Date().toISOString()});
  }
  for(const record of inventory.values()){
    record.variant?record.variant.stock-=record.quantity:record.card.stock-=record.quantity;
    if(record.variant)record.card.stock=(record.card.variants||[]).reduce((sum,item)=>sum+Number(item.stock||0),0);
  }
  return plans;
}
app.post('/api/orders',(req,res)=>{
  const db=read();
  try{const orders=planCardOrders(db,req.authUser.email,[req.body]);db.orders.unshift(...orders);write(db);res.json(orders[0]);}
  catch(error){res.status(error.status||400).json({error:error.message||'無法建立訂單'});}
});
app.post('/api/orders/batch',(req,res)=>{
  const db=read();
  try{const orders=planCardOrders(db,req.authUser.email,req.body.items);db.orders.unshift(...orders);write(db);res.json({orders,totalAmount:orders.reduce((sum,order)=>sum+order.amount,0)});}
  catch(error){res.status(error.status||400).json({error:error.message||'無法建立購物車訂單'});}
});
app.post('/api/pay/:id',(req,res)=>{
  const db=read(),order=db.orders.find(x=>x.id===req.params.id);
  if(!order||order.buyer!==req.authUser.email)return res.status(404).json({error:'找不到你的訂單'});
  if(order.status!=='待付款')return res.status(409).json({error:'此訂單目前無法付款'});
  order.status='已付款（模擬）';order.paidAt=new Date().toISOString();write(db);res.json(order);
});
app.post('/api/orders/:id/cancel',(req,res)=>{
  const db=read(),order=(db.orders||[]).find(item=>item.id===req.params.id);
  if(!order||order.buyer!==req.authUser.email)return res.status(404).json({error:'找不到你的訂單'});
  if(order.status!=='待付款')return res.status(409).json({error:'只有待付款訂單可以取消；已付款訂單請使用退款申請。'});
  const card=(db.cards||[]).find(item=>item.id===order.cardId);
  if(card){
    const variant=(card.variants||[]).find(item=>item.id===order.variantId);
    if(variant)variant.stock=Number(variant.stock||0)+Number(order.quantity||1);
    else if(Number.isInteger(Number(card.stock)))card.stock=Number(card.stock||0)+Number(order.quantity||1);
    if(variant)card.stock=(card.variants||[]).reduce((sum,item)=>sum+Number(item.stock||0),0);
  }
  order.status='已取消';order.cancelledAt=new Date().toISOString();write(db);res.json(order);
});
app.post('/api/refunds',(req,res)=>{
  const db=read(),orderId=String(req.body.orderId||''),ownOrder=db.orders.find(x=>x.id===orderId&&x.buyer===req.authUser.email),ownGroup=db.groups.find(x=>x.id===orderId&&(x.email===req.authUser.email||(x.contributions||[]).some(p=>p.email===req.authUser.email)));
  if(!ownOrder&&!ownGroup)return res.status(404).json({error:'找不到你可申請退款的訂單或專案'});
  const item={id:id('RF'),orderId,email:req.authUser.email,amount:Number(req.body.amount||0),reason:String(req.body.reason||''),status:'處理中（Demo）',createdAt:new Date().toISOString()};
  db.refunds.unshift(item);write(db);res.json(item);
});
app.post('/api/disputes',(req,res)=>{
  const db=read(),orderId=String(req.body.orderId||''),ownOrder=db.orders.find(x=>x.id===orderId&&x.buyer===req.authUser.email),ownGroup=db.groups.find(x=>x.id===orderId&&(x.email===req.authUser.email||(x.contributions||[]).some(p=>p.email===req.authUser.email)));
  if(!ownOrder&&!ownGroup)return res.status(404).json({error:'找不到你可提出申訴的訂單或專案'});
  const item={id:id('DSP'),orderId,email:req.authUser.email,reason:String(req.body.reason||''),evidence:String(req.body.evidence||''),status:'待管理員處理',createdAt:new Date().toISOString()};
  db.disputes.unshift(item);const member=db.users.find(v=>v.email===req.authUser.email);if(member)member.credit.disputes=(member.credit.disputes||0)+1;write(db);res.json(item);
});
app.post('/api/join/:type/:id',(req,res)=>{
  if(!['groups','rides'].includes(req.params.type))return res.status(400).json({error:'無效的揪團類別'});
  const db=read(),list=db[req.params.type],item=list&&list.find(x=>x.id===req.params.id);
  if(!item||item.archived)return res.status(404).json({error:'找不到進行中的項目'});
  if(item.email===req.authUser.email)return res.status(409).json({error:'你是發起人，無法重複加入'});
  item.joined=Math.min(Number(item.capacity||999),Number(item.joined||0)+1);write(db);res.json(item);
});
app.post('/api/admin/:type/:id',(req,res)=>{const d=read(),list=d[req.params.type],item=list&&list.find(x=>x.id===req.params.id);if(!item)return res.status(404).json({error:'找不到項目'});item.status=req.body.status||'已處理';write(d);res.json(item)});
function migrateCredentialStore(){
  const db=read();let dirty=false;
  for(const u of db.users){
    const knownDemo=['demo@jogangxing.tw','admin@jogangxing.tw'].includes(String(u.email).toLowerCase())||u.id==='U-001'||u.id==='U-ADMIN';
    if(knownDemo&&!u.demoSeed){u.demoSeed=true;dirty=true;}
    if(u.password){Object.assign(u,newPassword(u.password));delete u.password;dirty=true;}
    if(u.role==='admin'){
      if(process.env.JOGANG_ADMIN_EMAIL&&u.email!==process.env.JOGANG_ADMIN_EMAIL){u.email=process.env.JOGANG_ADMIN_EMAIL.trim().toLowerCase();dirty=true;}
      if(process.env.JOGANG_ADMIN_PASSWORD){Object.assign(u,newPassword(process.env.JOGANG_ADMIN_PASSWORD));u.demoSeed=false;dirty=true;}
    }
  }
  if(dirty)write(db);
}
if(PRODUCTION)app.set('trust proxy',1);
if(PRODUCTION&&(!process.env.JOGANG_ADMIN_PASSWORD||process.env.JOGANG_ADMIN_PASSWORD.length<12))throw new Error('Production requires JOGANG_ADMIN_PASSWORD with at least 12 characters.');
migrateCredentialStore();
require('./features')(app,{read,write,id,score});
app.listen(PORT,()=>console.log(`揪甘星已啟動：http://localhost:${PORT}`));
