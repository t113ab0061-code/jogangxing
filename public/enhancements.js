// Additional workflows inspired by the fintech case report. All money flows stay simulated.
const originalApi = api;
let platformConfig = { demoAccountsEnabled: false, registrationEnabled: true };
api = async function(url, body) {
  const headers = { 'Content-Type': 'application/json' };
  const response = await fetch('/api' + url, { method: body ? 'POST' : 'GET', headers, credentials: 'same-origin', body: body ? JSON.stringify(body) : undefined });
  const data = await response.json(); if (!response.ok) throw Error(data.error || '操作失敗'); return data;
};
authForm = function(mode) {
  const demoNote = platformConfig.demoAccountsEnabled ? '<div class="demo-creds">本機測試環境可使用 Demo 種子帳號。</div>' : '<div class="modal-note">公開版已停用共用 Demo 帳號，請使用自己的會員帳號。</div>';
  $('#modal-content').innerHTML = mode === 'login' ? `<div class="eyebrow">WELCOME BACK, STAR</div><h2>登入揪甘星</h2><p>回到你的追星小宇宙。</p><label>Email</label><input name="email" type="email" placeholder="you@example.com" required><label>密碼</label><input name="password" type="password"  required><button type="button" class="btn primary submit" onclick="auth('login')">登入</button>${demoNote}<p class="auth-switch">還沒有帳號？ <a onclick="authForm('register')">立即註冊</a></p>` : `<div class="eyebrow">JOIN OUR CONSTELLATION</div><h2>建立你的星星帳號</h2><p>加入同好，一起收集閃亮回憶。</p><label>暱稱</label><input name="name" required placeholder="你的追星暱稱"><label>Email</label><input name="email" type="email" required placeholder="you@example.com"><label>密碼（至少 8 碼）</label><input name="password" type="password" minlength="8" required><p class="modal-note">註冊建立一般會員帳號。身分驗證只提供 Demo 狀態，不會收集證件資料。</p><button type="button" class="btn primary submit" onclick="auth('register')">建立帳號</button><p class="auth-switch">已經有帳號？ <a onclick="authForm('login')">回到登入</a></p>`;
};

const originalRenderEvents = renderEvents;
const rideDateLabel = value => /^\d{4}-\d{2}-\d{2}$/.test(String(value||'')) ? value.replace(/-/g,'/') : String(value||'');
function getRideStops(ride){return Array.isArray(ride?.stops)&&ride.stops.length?ride.stops.filter(stop=>String(stop?.location||stop?.stopLocation||'').trim()).map(stop=>({location:String(stop.location||stop.stopLocation).trim(),time:String(stop.time||stop.stopTime||'')})):ride?.stopLocation?[{location:String(ride.stopLocation).trim(),time:String(ride.stopTime||'')}]:[];}
let pendingCardImages = [];
const selectedCardVariantIds = Object.create(null);
const CARD_CART_KEY = 'jg-card-cart';
let cardVariantRowCounter = 0;
const cardPhotoIndexes = {};
let previewCardId = '';
const CARD_ARTIST_GROUPS = {
  '韓國男團': ['BTS 防彈少年團','SEVENTEEN','Stray Kids','ENHYPEN','TXT TOMORROW X TOGETHER','NCT 127','NCT DREAM','WayV 威神V','EXO','SHINee','SUPER JUNIOR','BIGBANG','GOT7','ATEEZ','TREASURE','ZEROBASEONE ZB1','RIIZE','BOYNEXTDOOR','TWS','THE BOYZ','MONSTA X','ASTRO','BTOB','2PM','WINNER','iKON','P1Harmony','Xdinary Heroes','DAY6','&TEAM','CORTIS','KickFlip','CLOSE YOUR EYES','ALPHA DRIVE ONE'],
  '韓國女團': ['BLACKPINK','TWICE','Red Velvet','aespa','IVE','LE SSERAFIM','NewJeans','ITZY','(G)I-DLE i-dle','NMIXX','STAYC','BABYMONSTER','KISS OF LIFE','ILLIT','KATSEYE','OH MY GIRL','MAMAMOO','少女時代 Girls Generation','2NE1','Apink','fromis_9','Kep1er','tripleS','FIFTY FIFTY','Hearts2Hearts','MEOVV','izna','KiiiKiii','RESCENE','SAY MY NAME'],
  '韓國混合團體': ['ALLDAY PROJECT','KARD'],
  '韓國 Solo／樂團': ['IU','太妍 TAEYEON','JENNIE','LISA','ROSÉ','JISOO','太陽 TAEYANG','G-DRAGON','李泳知 Lee Youngji','AKMU','QWER','FTISLAND','CNBLUE','N.Flying','Rolling Quartz'],
  '日本團體／偶像': ['嵐 ARASHI','Snow Man','SixTONES','なにわ男子','King & Prince','Hey! Say! JUMP','WEST.','Travis Japan','JO1','INI','BE:FIRST','Number_i','NiziU','ME:I','HANA','乃木坂46','櫻坂46','日向坂46','AKB48','FRUITS ZIPPER','CANDY TUNE','Perfume','BABYMETAL','YOASOBI','Mrs. GREEN APPLE','Official髭男dism','King Gnu'],
  '華語團體／樂團': ['五月天','告五人','理想混蛋','草東沒有派對','蘇打綠','動力火車','Energy','S.H.E','F4','飛輪海','5566','Ozone','FEniX','原子少年','AcQUA源少年','VERA','U:NUS','GX','宇宙人','麋先生','八三夭','TFBOYS','時代少年團','INTO1','R1SE','UNINE','BOY STORY','PANTHEPACK','SNH48','SING女團','A-SOUL'],
  '歐美／國際團體': ['One Direction','Little Mix','Fifth Harmony','BINI','SB19','Now United','The Rose','XG','VCHA']
};
const CARD_ARTISTS = [...new Set(Object.values(CARD_ARTIST_GROUPS).flat())];
function renderCardArtistFilter() {
  const select = $('#card-artist-filter'); if (!select) return;
  const current = cardFilter || '全部';
  const allKnown = new Set(CARD_ARTISTS);
  const extraArtists = [...new Set((state.cards || []).map(c => String(c.artist || '').trim()).filter(a => a && !allKnown.has(a)))];
  select.innerHTML = `<option value="全部">全部小卡</option>${Object.entries(CARD_ARTIST_GROUPS).map(([group,names]) => `<optgroup label="${esc(group)}">${names.map(name => `<option value="${esc(name)}">${esc(name)}</option>`).join('')}</optgroup>`).join('')}${extraArtists.length ? `<optgroup label="市集其他團體">${extraArtists.map(name => `<option value="${esc(name)}">${esc(name)}</option>`).join('')}</optgroup>` : ''}`;
  select.value = [...select.options].some(option => option.value === current) ? current : '全部';
  if (select.value !== current) cardFilter = select.value;
}
filterCards = function(artist) { cardFilter = artist || '全部'; const select=$('#card-artist-filter'); if(select)select.value=cardFilter; renderCards(); };
function cardPhotos(card) { return Array.isArray(card.imageUrls)&&card.imageUrls.length?card.imageUrls:(card.imageUrl?[card.imageUrl]:[]); }
function renderCardGallery(card,detail=false) {
  const photos=cardPhotos(card),index=photos.length?((cardPhotoIndexes[card.id]||0)%photos.length):0;
  const frameClass=detail?'card-detail-art card-gallery':'card-art card-gallery';
  const image=photos.length?`<img src="${esc(photos[index])}" alt="${esc(card.title)} 的小卡照片 ${index+1}" loading="lazy">`:`<span class="gallery-placeholder">${esc(card.emoji||'🌟')}</span>`;
  const controls=photos.length>1?`<button type="button" class="gallery-arrow previous" aria-label="上一張照片" onclick="event.stopPropagation();changeCardPhoto('${esc(card.id)}',-1)">‹</button><span class="gallery-count">${index+1} / ${photos.length}</span><button type="button" class="gallery-arrow next" aria-label="下一張照片" onclick="event.stopPropagation();changeCardPhoto('${esc(card.id)}',1)">›</button>`:'';
  return `<div class="${frameClass}">${image}${controls}</div>`;
}
function changeCardPhoto(id,step) {
  const card=(state.cards||[]).find(item=>item.id===id);if(!card)return;
  const count=cardPhotos(card).length;if(count<2)return;
  cardPhotoIndexes[id]=((cardPhotoIndexes[id]||0)+step+count)%count;
  renderCards();
  const detail=$('#modal-content').querySelector('.card-detail-art');
  if(previewCardId===id&&detail)detail.outerHTML=renderCardGallery(card,true);
}
renderCards = function() {
  renderCardArtistFilter();
  const arr = state.cards || [];
  $('#cards').innerHTML = arr.filter(c => cardFilter === '全部' || c.artist === cardFilter).map(c => {
    const minPrice=c.productKind==='member-set'&&c.variants?.length?Math.min(...c.variants.map(v=>Number(v.price)||0)):Number(c.price||0);
    const stock=c.productKind==='member-set'?c.variants?.reduce((sum,v)=>sum+Number(v.stock||0),0):c.stock;
    const stockLabel=Number.isInteger(Number(stock))?`庫存 ${Number(stock)}`:'';
    return `<article class="card"><div class="card-preview-wrap" onclick="viewCard('${esc(c.id)}')" role="button" tabindex="0" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();viewCard('${esc(c.id)}')}">${renderCardGallery(c)}<span class="preview-badge">查看預覽 ↗</span></div><div class="card-body"><span class="tag">${esc(c.artist)}</span><h3><button type="button" class="card-title-link" onclick="viewCard('${esc(c.id)}')">${esc(c.title)}</button></h3><div class="sub">${esc(c.condition || '收藏好物')} · ${esc(c.productStatus||'現貨')} · ${stockLabel}</div><div class="seller-trust"><b>✦ ${Number(c.demoTrustScore || 0)} Demo 信用分</b><span>★ ${Number(c.demoRating || 0).toFixed(1)} 模擬評價</span><small>${esc(c.demoKyc || 'Demo 驗證狀態未知')}</small></div><div class="card-foot"><span class="price"><small>NT$</small> ${minPrice.toLocaleString()}${c.productKind==='member-set'?' 起':''}</span><button class="buy" onclick="viewCard('${esc(c.id)}')">查看小卡　→</button></div></div></article>`;
  }).join('') || '<div class="empty">目前沒有符合的小卡。</div>';
};
function selectedCardVariant(card){return (card.variants||[]).find(v=>v.id===selectedCardVariantIds[card.id])||null;}
function renderCardMemberPicker(card){
  if(card.productKind!=='member-set'||!Array.isArray(card.variants))return '';
  const chosen=selectedCardVariant(card);
  return `<section class="card-member-select"><div class="card-member-heading"><div><b>選擇成員</b><small>${chosen?`目前選擇：${esc(chosen.name)}`:'左右滑動挑選成員'}</small></div>${chosen?`<b class="card-member-current-price">NT$ ${Number(chosen.price).toLocaleString()}</b>`:''}</div><div class="card-member-options" role="listbox" aria-label="選擇小卡成員">${card.variants.map(v=>{const sold=Number(v.stock)<=0,active=chosen?.id===v.id;return `<button type="button" role="option" aria-selected="${active}" class="card-member-option${active?' selected':''}${sold?' sold-out':''}" ${sold?'disabled':''} onclick="selectCardVariant('${esc(card.id)}','${esc(v.id)}')">${v.imageUrl?`<img src="${esc(v.imageUrl)}" alt="">`:'<span class="member-avatar">✦</span>'}<b>${esc(v.name)}</b><span>${sold?'售完':`NT$ ${Number(v.price).toLocaleString()} · 剩 ${Number(v.stock)}`}</span></button>`;}).join('')}</div></section>`;
}
function selectCardVariant(cardId,variantId){selectedCardVariantIds[cardId]=variantId;const card=(state.cards||[]).find(item=>item.id===cardId);if(card)viewCard(cardId);}
function renderCardProductInfo(card){
  const info=[['狀態',card.productStatus||'現貨'],['分類',card.category||'小卡'],['子分類',card.subcategory||'—'],['藝人／團體',card.artist||'—'],['運送方式',card.shippingMethod||'請洽賣家'],['預計出貨',card.shippingTime||'請洽賣家'],['付款方式',card.paymentMethod||'平台 Mock 付款']];
  return `<section class="card-product-info"><h3>商品資訊 <span>✧</span></h3><dl>${info.map(([label,value])=>`<div><dt>${label}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl></section>`;
}
function viewCard(id) {
  const card=(state.cards||[]).find(item=>item.id===id); if(!card)return;
  previewCardId=id;
  const variant=selectedCardVariant(card),unitPrice=variant?Number(variant.price):Number(card.price||0),stock=variant?Number(variant.stock):Number(card.stock);
  $('#modal-content').innerHTML=`<div class="eyebrow">CARD PREVIEW · 商品預覽</div>${renderCardGallery(card,true)}<span class="tag">${esc(card.artist)}</span><h2>${esc(card.title)}</h2><div class="card-detail-price">NT$ ${unitPrice.toLocaleString()}</div>${renderCardMemberPicker(card)}<div class="card-detail-info"><span>商品狀況</span><b>${esc(card.condition||'收藏好物')}</b><span>賣家</span><b>${esc(card.seller||'星星會員')}</b><span>信用分</span><b>${Number(card.demoTrustScore||0)}（Demo）</b>${card.productKind==='member-set'?`<span>成員庫存</span><b>${variant?`${Number(variant.stock)} 件`:'請先選擇成員'}</b>`:`<span>庫存</span><b>${Number.isInteger(stock)?`${stock} 件`:'請洽賣家'}</b>`}</div>${renderCardProductInfo(card)}${card.evidence?`<a class="evidence-link" href="${esc(card.evidence)}" target="_blank" rel="noreferrer">查看賣家補充的商品資訊 ↗</a>`:''}${card.isMine?'<p class="modal-note">這是你刊登的小卡。</p>':card.canChat?`<button type="button" class="btn outline chat-action" onclick="startCardChat('${esc(card.id)}')">💬 我想了解，跟賣家聊聊</button>`:'<p class="modal-note">此示範商品尚未設定可登入的賣家帳號，目前無法使用聊聊。</p>'}<p class="modal-note">這是商品預覽，尚未建立訂單。付款僅為 Mock 模擬，不會實際扣款。</p><div class="card-purchase-actions"><button type="button" class="btn outline" onclick="addCardToCart('${esc(card.id)}')">加入購物車</button><button type="button" class="btn primary" ${card.productKind==='member-set'&&!variant||variant&&variant.stock<1||Number.isInteger(stock)&&stock<1?'disabled':''} onclick="buyCard('${esc(card.id)}')">立即購買</button></div>`;
  if(!$('#modal').open)$('#modal').showModal();
}
renderEvents = function(type) {
  const arr = (state[type] || []).filter(item => !item.archived), isRide = type === 'rides', target = isRide ? '#rides-list' : '#groups-list';
  $(target).innerHTML = arr.map(item => {
    const peoplePercent = Math.min(100, Math.round((item.joined || 0) / Math.max(1, item.capacity || 1) * 100));
    const moneyPercent = item.targetAmount ? Math.min(100, Math.round((item.paidAmount || 0) / item.targetAmount * 100)) : 0;
    const canDelete = !isRide && user && (user.role === 'admin' || item.isOwner || item.email === user.email || item.hostEmail === user.email);
    const canEditRide = isRide && user && (user.role === 'admin' || item.isOwner || item.email === user.email || item.hostEmail === user.email);
    const ccy = item.currency || 'TWD';
    const displayMoney = amount => ccy === 'TWD' ? money(amount) : `${ccy} ${Number(amount || 0).toLocaleString()}`;
    const deadline = isRide
      ? `成團截止 ${esc(item.groupDeadline || '未設定')} · 付款截止 ${esc(item.paymentDeadline || '未設定')}`
      : `成團截止 ${esc(item.groupDeadline || item.paymentDeadline || '未設定')} · 付款截止 ${esc(item.paymentDeadline || '未設定')}`;
    const schedule = isRide ? `📅 ${esc(rideDateLabel(item.date))}${item.departureTime?`　🕒 ${esc(item.departureTime)}`:''}` : `📦 ${item.deliveryDays?`預計 ${Number(item.deliveryDays)} 天出貨／到貨`:item.date?`預計到貨 ${esc(item.date)}`:'出貨時間待團主確認'}`;
    const rideRoute = isRide
      ? item.boardingLocation && item.arrivalLocation
        ? [esc(item.boardingLocation),...getRideStops(item).map(stop=>`${esc(stop.location)}${stop.time?`（${esc(stop.time)}）`:''}`),esc(item.arrivalLocation)].join(' → ')
        : esc(item.departure || item.title || '')
      : '';
    return `<article class="event-card"><div class="event-top"><div class="event-icon">${isRide ? '🚌' : '✦'}</div><span class="tag">${esc(item.status)}</span></div>
      <h3>${esc(item.title)}</h3><div class="event-sub">${esc(isRide ? item.event : item.artist)}<br>${isRide?`<span class="ride-route-summary">📍 ${rideRoute}</span><br>`:`📍 ${esc(item.location)}　·　`}${schedule}</div>
      <div class="event-meta"><span>${isRide ? '每人車資' : '團主 / 參與分攤'}</span><b>${isRide ? displayMoney(item.price) : esc(item.host || '星星會員')}</b></div>
      ${!isRide && item.targetAmount ? `<div class="fund-caption">揪團總金額 ${displayMoney(item.targetAmount)}　·　目前已記錄 ${displayMoney(item.paidAmount || 0)}</div><div class="progress"><span style="width:${moneyPercent}%"></span></div>` : ''}
      <div class="progress people-progress"><span style="width:${peoplePercent}%"></span></div>
      <div class="event-bottom"><small>♡ ${item.joined || 0} / ${item.capacity || '—'} 人　·　${esc(deadline)}</small><div class="event-actions">${canEditRide?`<button class="cancel-group" onclick="openForm('ride','${esc(item.id)}')">編輯包車</button>`:''}<button class="btn pale" onclick="join('${type}','${esc(item.id)}')">${isRide ? '查看包車資訊' : '查看條件並加入'} →</button>${canDelete?`<button class="cancel-group" onclick="cancelGroup('${esc(item.id)}')">取消揪團</button>`:''}</div></div>
      ${isRide ? `<div class="demo-insurance">🛡 乘客險 / 旅平險資訊：${esc(item.insuranceInfo || '由業者提供，尚未合作或投保')} · Demo</div>` : `<div class="demo-insurance">付款：${esc(item.paymentMethod||'方式待確認')}　·　取貨／運送：${esc(item.shippingMethod||item.fulfillment||'方式待確認')}<br>條件：至少 ${Number(item.minMembers || 2)} 人${item.targetAmount ? `、揪團總金額 ${displayMoney(item.targetAmount)}` : ''}　·　${esc(item.refundRule || '未達門檻依規則自動建立 Demo 退款')}</div>`}
    </article>`;
  }).join('') || '<div class="empty">目前沒有招募中的項目，歡迎發起新揪團。</div>';
};

openForm = function(kind, rideId = '') {
  if (!user) { openAuth(); toast('請先登入再繼續'); return; }
  pendingCardImages = [];
  const editingRide = kind === 'ride' && rideId ? (state.rides || []).find(item => item.id === rideId) : null;
  if (rideId && !editingRide) { toast('找不到這筆包車資料'); return; }
  if (editingRide && !(user.role === 'admin' || editingRide.isOwner || editingRide.email === user.email || editingRide.hostEmail === user.email)) { toast('只有發起人可以編輯這筆包車'); return; }
  const titles = { card: '上架一張小卡', group: '發起團購 / 揪團專案', ride: '發起演唱會包車共乘', refund: '申請退款', dispute: '提出交易申訴' };
  const field = (name,label,type='text',attrs='',value='') => `<div class="form-field"><label for="${name}">${label}</label><input id="${name}" name="${name}" type="${type}" ${attrs} value="${esc(value)}"></div>`;
  const today = new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  let html = `<div class="eyebrow">STAR COMMUNITY · DEMO</div><h2>${editingRide ? '編輯包車資訊' : titles[kind]}</h2>`;
  if (kind === 'group') html += `<p>分別設定招募截止與付款截止，並填寫預計出貨時間及取貨方式。</p>
    ${field('title','揪團名稱','text','required placeholder="例：SEVENTEEN 專輯團購"')}${field('artist','藝人 / 商品','text','required')}${field('deliveryDays','預計幾天出貨或到貨','number','min="1" required placeholder="例如：7"','7')}${field('groupDeadline','成團截止日','date',`min="${today}" required`)}${field('paymentDeadline','付款截止日','date',`min="${today}" required`)}${field('location','取貨 / 集合資訊','text','required')}
    <div class="form-row">${field('targetAmount','揪團總金額','number','min="1" required')}${field('contribution','每人預計金額','number','min="1" required')}</div>
    <div class="form-row">${field('minMembers','最低成團人數','number','min="2" required','3')}${field('capacity','參與人數上限','number','min="2" required','10')}</div>
    <div class="form-row"><div class="form-field"><label for="currency">費用幣別</label><select id="currency" name="currency"><option value="TWD">TWD 新台幣</option><option value="JPY">JPY 日圓（報價參考 Demo）</option><option value="USD">USD 美元（報價參考 Demo）</option></select></div><div class="form-field"><label for="fulfillment">履約方式</label><select id="fulfillment" name="fulfillment"><option>國內商品</option><option>海外代購 / 國際運送</option><option>活動應援</option></select></div></div>
    <div class="form-row"><div class="form-field"><label for="paymentMethod">付款方式（Mock）</label><select id="paymentMethod" name="paymentMethod"><option>匯款 / 轉帳（Mock）</option><option>貨到付款（Mock）</option><option>全家取貨付款（Mock）</option><option>7-ELEVEN 取貨付款（Mock）</option><option>賣貨便取貨付款（Mock）</option><option>面交付款（Mock）</option></select></div><div class="form-field"><label for="shippingMethod">出貨／取貨方式</label><select id="shippingMethod" name="shippingMethod"><option>全家店到店</option><option>7-ELEVEN 店到店</option><option>賣貨便</option><option>郵局／宅配</option><option>面交取貨</option><option>電子商品／活動，不需出貨</option></select></div></div>
    ${field('extraFees','海外運費 / 追加費用備註（選填）')}${field('refundRule','未達標退款規則','text','','截止日未達門檻，建立全額 Demo 退款')}
    <p class="modal-note">付款方式只供揪團資訊展示，平台不會連接超商、賣貨便或物流服務；所有付款仍是 Mock 模擬，不會實際扣款。</p>`;
  else if (kind === 'ride') html += `<p>依照路線順序新增停靠站；每站需填地點及預計停靠時間。不停靠時可直接略過。</p>
    ${field('title','包車名稱 / 路線簡稱','text','required placeholder="例：台中到高雄演唱會包車"',editingRide?.title||'')}${field('event','演唱會 / 場次','text','required',editingRide?.event||'')}${field('boardingLocation','上車地點','text','required placeholder="例：台北車站東三門"',editingRide?.boardingLocation||editingRide?.departure||'')}${field('departureTime','出發時間','time','required',editingRide?.departureTime||'')}${field('date','出發日期','date',`min="${today}" required`,editingRide?.date||'')}${field('groupDeadline','成團截止日','date',`min="${today}" required`,editingRide?.groupDeadline||'')}${field('paymentDeadline','付款截止日','date',`min="${today}" required`,editingRide?.paymentDeadline||'')}
    <section class="ride-stops-editor"><div class="ride-stops-heading"><div><b>沿途停靠站</b><small>可新增多站，時間需晚於出發且依順序遞增。</small></div><button type="button" class="btn outline" onclick="addRideStop()">＋ 新增停靠站</button></div><div id="ride-stops-list" class="ride-stops-list"></div></section>
    ${field('arrivalLocation','下車地點','text','required placeholder="例：高雄巨蛋"',editingRide?.arrivalLocation||'')}
    <div class="form-row">${field('price','每人車資（NT$）','number','min="1" required',editingRide?.price??'')}${field('minMembers','最低成團人數','number','min="2" required',editingRide?.minMembers??8)}</div>
    ${field('capacity','座位數','number','min="2" required',editingRide?.capacity??20)}${field('insuranceInfo','乘客險 / 旅平險資訊','text','placeholder="業者、保單或洽詢資訊；未確認請填待確認"',editingRide?.insuranceInfo||'待業者確認，平台尚未串接')}
    <p class="modal-note">Demo 座位分攤不是真實付款；車行、乘客險及旅平險均未實際合作或承保。</p>`;
  else if (kind === 'card') html += `${field('title','商品名稱','text','required placeholder="例：CORTIS 滿額卡套組"')}${field('artist','藝人 / 團體（可輸入關鍵字搜尋，也可自行輸入）','text','list="card-artist-options" required placeholder="例如：SEVENTEEN、五月天"')}<datalist id="card-artist-options">${CARD_ARTISTS.map(name=>`<option value="${esc(name)}"></option>`).join('')}</datalist><p class="field-hint">已整理韓國男團、女團、日團、華語團體與國際團體；找不到時可直接輸入。</p>
    <div class="form-field"><label for="productKind">販售方式</label><select id="productKind" name="productKind" onchange="toggleCardProductKind()"><option value="single">一般單張小卡</option><option value="member-set">整套小卡，可選擇成員</option></select></div>
    <div id="single-card-fields"><div class="form-row">${field('price','價格（NT$）','number','min="1" required','100')}${field('stock','庫存數量','number','min="0" step="1" required','1')}</div></div>
    <div id="member-set-fields" class="member-set-fields" hidden><p class="field-hint">每位成員的價格與庫存會分開儲存；成員圖片可選填。至少新增一位成員。</p><div id="member-variant-list" class="member-variant-list"></div><button type="button" class="btn outline add-member-button" onclick="addCardMemberVariant()">＋ 新增成員</button></div>
    ${field('condition','商品狀況','text','required')}
    <div class="form-row"><div class="form-field"><label for="productStatus">商品狀態</label><select id="productStatus" name="productStatus"><option>現貨</option><option>預購</option></select></div><div class="form-field"><label for="category">商品分類</label><select id="category" name="category"><option>小卡</option><option>福袋</option><option>專輯</option><option>周邊</option><option>其他</option></select></div></div>
    ${field('subcategory','商品子分類','text','placeholder="例：滿額卡、專輯福袋（選填）"')}
    <div class="form-row"><div class="form-field"><label for="shippingMethod">運送方式</label><select id="shippingMethod" name="shippingMethod"><option>7-ELEVEN 店到店</option><option>全家店到店</option><option>賣貨便</option><option>郵局／宅配</option><option>面交取貨</option></select></div>${field('shippingTime','預計出貨時間','text','required placeholder="例：現貨 3–5 天內出貨"','現貨 3–5 天內出貨')}</div>
    <div class="form-field"><label for="paymentMethod">付款方式</label><select id="paymentMethod" name="paymentMethod"><option>平台 Mock 付款</option><option>賣貨便取貨付款（Demo）</option><option>全家取貨付款（Demo）</option><option>7-ELEVEN 取貨付款（Demo）</option><option>面交付款（Demo）</option></select></div>
    <label for="card-photo">商品照片（必填，可一次選多張，最多 10 張）</label><input id="card-photo" type="file" accept="image/jpeg,image/png,image/webp" multiple required onchange="handleCardPhotos(this)"><div id="card-photo-preview" class="photo-preview" aria-live="polite"><span>請至少選擇一張商品照片。</span></div>${field('evidence','商品補充資訊連結（選填）','url')}`;
  else if (kind === 'refund') html += `<p>依事先公開的成團或交易條件建立退款申請紀錄。</p>${field('orderId','訂單 / 專案編號','text','required')}${field('amount','退款金額（NT$）','number','min="1" required')}${field('reason','退款原因','text','required')}<p class="modal-note">退款只新增 Demo 紀錄，不會向支付業者提出請款。</p>`;
  else html += `<p>可提供商品照片、開箱影片或付款等交易紀錄，協助管理員依據資料處理。</p>${field('orderId','訂單 / 專案編號','text','required')}${field('reason','申訴說明','text','required')}${field('evidence','照片 / 影片 / 交易紀錄連結（選填）','url')}<p class="modal-note">請勿在公開連結放置身分證字號、地址或其他敏感資料。</p>`;
  html += `<button type="button" class="btn primary submit" onclick="submitEnhanced('${kind}'${editingRide ? `,'${esc(editingRide.id)}'` : ''})">${editingRide ? '儲存包車修改' : kind === 'dispute' ? '送出申訴' : kind === 'refund' ? '送出退款申請' : kind === 'card' ? '上架小卡' : '建立 Demo 紀錄'}</button>`;
  $('#modal').showModal(); $('#modal-content').innerHTML = html;
  if (kind === 'ride') initializeRideStops(editingRide);
  if (kind === 'card') toggleCardProductKind();
};

let rideStopRowCounter=0;
function legacyRideStops(ride){
  if(Array.isArray(ride?.stops)&&ride.stops.length)return ride.stops.map(stop=>({location:stop.location||stop.stopLocation||'',time:stop.time||stop.stopTime||''}));
  return ride?.stopLocation?[{location:ride.stopLocation,time:ride.stopTime||''}]:[];
}
function initializeRideStops(ride){
  rideStopRowCounter=0;const list=document.querySelector('#ride-stops-list');if(!list)return;
  legacyRideStops(ride).forEach(stop=>addRideStop(stop));refreshRideStopRows();
}
function addRideStop(stop={}){
  const list=document.querySelector('#ride-stops-list');if(!list)return;
  if(list.children.length>=20){toast('停靠站最多可新增 20 站');return;}
  const rowId=++rideStopRowCounter,row=document.createElement('div');row.className='ride-stop-row';row.dataset.rowId=String(rowId);
  row.innerHTML=`<div class="ride-stop-row-head"><b>停靠站</b><div><button type="button" class="ride-stop-move" aria-label="停靠站上移" onclick="moveRideStop(${rowId},-1)">↑</button><button type="button" class="ride-stop-move" aria-label="停靠站下移" onclick="moveRideStop(${rowId},1)">↓</button><button type="button" class="ride-stop-remove" onclick="removeRideStop(${rowId})">刪除</button></div></div><div class="form-row"><div class="form-field"><label for="ride-stop-location-${rowId}">停靠地點</label><input id="ride-stop-location-${rowId}" data-ride-stop-location maxlength="120" placeholder="例如：新竹轉運站" value="${esc(stop.location||'')}" oninput="refreshRideStopRows()"></div><div class="form-field"><label for="ride-stop-time-${rowId}">預計停靠時間</label><input id="ride-stop-time-${rowId}" data-ride-stop-time type="time" value="${esc(stop.time||'')}" oninput="refreshRideStopRows()"></div></div>`;
  list.append(row);refreshRideStopRows();
}
function removeRideStop(rowId){document.querySelector(`.ride-stop-row[data-row-id="${Number(rowId)}"]`)?.remove();refreshRideStopRows();}
function moveRideStop(rowId,direction){
  const list=document.querySelector('#ride-stops-list'),row=list?.querySelector(`.ride-stop-row[data-row-id="${Number(rowId)}"]`);if(!list||!row)return;
  const rows=[...list.children],index=rows.indexOf(row),next=index+direction;if(next<0||next>=rows.length)return;
  if(direction<0)list.insertBefore(row,rows[next]);else list.insertBefore(rows[next],row);refreshRideStopRows();
}
function refreshRideStopRows(){
  const rows=[...document.querySelectorAll('#ride-stops-list .ride-stop-row')];
  rows.forEach((row,index)=>{row.querySelector('.ride-stop-row-head>b').textContent=`停靠站 ${index+1}`;row.querySelectorAll('.ride-stop-move').forEach((button,buttonIndex)=>button.disabled=buttonIndex===0?index===0:index===rows.length-1);});
}
function collectRideStops(){
  return [...document.querySelectorAll('#ride-stops-list .ride-stop-row')].map(row=>({location:row.querySelector('[data-ride-stop-location]').value.trim(),time:row.querySelector('[data-ride-stop-time]').value}));
}
function validateRideStops(stops,departureTime){
  let previous=Number(String(departureTime||'').slice(0,2))*60+Number(String(departureTime||'').slice(3,5));
  for(const stop of stops){if(!stop.location&&!stop.time)continue;if(!stop.location||!stop.time){toast('每個停靠站都需同時填寫停靠地點與預計停靠時間');return false;}const minutes=Number(stop.time.slice(0,2))*60+Number(stop.time.slice(3,5));if(minutes<=previous){toast('停靠時間需晚於出發時間，並依停靠站順序逐站遞增');return false;}previous=minutes;}
  return true;
}

function toggleCardProductKind() {
  const kind=document.querySelector('#productKind')?.value||'single';
  const single=document.querySelector('#single-card-fields'),set=document.querySelector('#member-set-fields');
  if(!single||!set)return;
  const isSet=kind==='member-set';single.hidden=isSet;set.hidden=!isSet;
  single.querySelectorAll('input').forEach(input=>{input.disabled=isSet;});
  if(isSet&&!document.querySelector('#member-variant-list .member-variant-row'))addCardMemberVariant();
}
function addCardMemberVariant() {
  const list=document.querySelector('#member-variant-list');if(!list)return;
  const rowId=++cardVariantRowCounter;
  const row=document.createElement('div');row.className='member-variant-row';row.dataset.imageData='';row.dataset.rowId=String(rowId);
  row.innerHTML=`<div class="member-variant-heading"><b>成員選項 ${list.children.length+1}</b><button type="button" class="remove-member-button" aria-label="移除成員選項" onclick="removeCardMemberVariant(${rowId})">移除</button></div><label for="member-name-${rowId}">成員名稱</label><input id="member-name-${rowId}" data-variant-name type="text" required placeholder="例：KEONHO"><div class="form-row"><div class="form-field"><label for="member-price-${rowId}">成員價格（NT$）</label><input id="member-price-${rowId}" data-variant-price type="number" min="1" step="1" required placeholder="例：800"></div><div class="form-field"><label for="member-stock-${rowId}">成員庫存</label><input id="member-stock-${rowId}" data-variant-stock type="number" min="0" step="1" required value="1"></div></div><label for="member-image-${rowId}">成員圖片（選填）</label><input id="member-image-${rowId}" type="file" accept="image/jpeg,image/png,image/webp" onchange="handleCardMemberImage(this)"><div class="member-image-preview" aria-live="polite">尚未選擇成員圖片</div>`;
  list.append(row);
}
function removeCardMemberVariant(rowId) {
  const row=document.querySelector(`.member-variant-row[data-row-id="${Number(rowId)}"]`);row?.remove();
  document.querySelectorAll('#member-variant-list .member-variant-heading b').forEach((label,index)=>{label.textContent=`成員選項 ${index+1}`;});
}
async function compressCardImage(file) {
  if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('請選擇 JPG、PNG 或 WebP 圖片。');
  if(file.size>10*1024*1024)throw Error('單張原始照片請小於 10 MB。');
  const localUrl=URL.createObjectURL(file);
  try{
    const image=new Image();image.src=localUrl;await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=reject;});
    const scale=Math.min(1,1200/Math.max(image.naturalWidth,image.naturalHeight)),canvas=document.createElement('canvas');
    canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
    const context=canvas.getContext('2d');context.fillStyle='#ffffff';context.fillRect(0,0,canvas.width,canvas.height);context.drawImage(image,0,0,canvas.width,canvas.height);
    let data='';for(const quality of [0.82,0.72,0.62,0.52,0.42]){data=canvas.toDataURL('image/jpeg',quality);if(data.length<=600000)break;}
    if(data.length>600000)throw Error('照片壓縮後仍太大，請改選較小的圖片。');return data;
  }finally{URL.revokeObjectURL(localUrl);}
}
async function handleCardMemberImage(input) {
  const row=input.closest('.member-variant-row'),preview=row?.querySelector('.member-image-preview'),file=input.files?.[0];if(!row||!preview||!file)return;
  preview.textContent='圖片處理中…';
  try{row.dataset.imageData=await compressCardImage(file);preview.innerHTML=`<img src="${row.dataset.imageData}" alt="成員照片預覽">`;}catch(error){row.dataset.imageData='';input.value='';preview.textContent=error.message||'無法讀取圖片';toast(preview.textContent);}
}

async function submitEnhanced(kind, rideId = '') {
  const body = Object.fromEntries([...$('#modal-content').querySelectorAll('input,select')].filter(el=>el.name).map(el => [el.name, el.value]));
  if(kind==='ride'){
    body.stops=collectRideStops();
    if(!validateRideStops(body.stops,body.departureTime))return;
    body.stopLocation=body.stops[0]?.location||'';body.stopTime=body.stops[0]?.time||'';
  }
  if (kind === 'card') {
    if (!body.title?.trim() || !body.artist?.trim() || !body.condition?.trim()) { toast('請填寫商品名稱、藝人／團體與商品狀況'); return; }
    if (!pendingCardImages.length) { toast('小卡照片為必填，請至少新增一張'); return; }
    body.imageDatas = pendingCardImages;
    if(body.productKind==='member-set'){
      const rows=[...document.querySelectorAll('#member-variant-list .member-variant-row')];
      body.variants=rows.map(row=>({name:row.querySelector('[data-variant-name]')?.value.trim()||'',price:Number(row.querySelector('[data-variant-price]')?.value),stock:Number(row.querySelector('[data-variant-stock]')?.value),imageData:row.dataset.imageData||''}));
      if(!body.variants.length||body.variants.some(variant=>!variant.name||!Number.isFinite(variant.price)||variant.price<1||!Number.isInteger(variant.stock)||variant.stock<0)){toast('請為每位成員填寫名稱、有效價格及 0 以上整數庫存');return;}
      body.price='';body.stock=body.variants.reduce((sum,variant)=>sum+variant.stock,0);
    }else if(!Number.isFinite(Number(body.price))||Number(body.price)<1||!Number.isInteger(Number(body.stock))||Number(body.stock)<0){toast('請填寫有效價格與 0 以上整數庫存');return;}
  }
  for (const key of ['price','capacity','minMembers','targetAmount','contribution','deliveryDays','amount']) if (body[key]) body[key] = Number(body[key]);
  body.seller = body.seller || user.name; body.host = user.name; body.email = user.email;
  try { await api(rideId ? `/rides/${encodeURIComponent(rideId)}` : ({card:'/cards',group:'/groups',ride:'/rides',refund:'/refunds',dispute:'/disputes'})[kind], body);
    $('#modal').close(); await load(); toast(kind==='group'?'揪團已發布，列表已更新。付款仍為 Demo 模擬。':'已建立 Demo 紀錄。所有付款、退款及合作保障皆未實際執行。');
  } catch (error) { toast(error.message); }
}
submitForm = submitEnhanced;
buyCard = async function(id) {
  const card=(state.cards||[]).find(item=>item.id===id); if(!card)return;
  if(!user){$('#modal').close();openAuth();toast('登入後才能建立訂單');return;}
  const variant=selectedCardVariant(card);
  if(card.productKind==='member-set'&&!variant){toast('請先選擇要購買的成員');return;}
  if(variant&&Number(variant.stock)<1||!variant&&Number.isInteger(Number(card.stock))&&Number(card.stock)<1){toast('此商品目前已售完');return;}
  const unitPrice=variant?Number(variant.price):Number(card.price),quantity=1;
  if(!confirm(`要建立「${card.title}${variant?`｜${variant.name}`:''}」的 Demo 訂單嗎？\n數量 ${quantity}，金額 ${money(unitPrice*quantity)}。此步驟不會扣款。`))return;
  try {
    const order=await api('/orders',{cardId:card.id,...(variant?{variantId:variant.id}:{}),quantity});
    $('#modal').close();
    if(confirm(`訂單 ${order.id} 已建立。要進行 Mock 模擬付款嗎？\n不會產生真實扣款。`)){await api('/pay/'+order.id,{});toast('Mock 付款完成，沒有真實扣款。');}
    else toast('已建立待付款 Demo 訂單。');
    activeTab='orders';await load();document.querySelector('#ledger').scrollIntoView({behavior:'smooth'});
  } catch(error) { toast(error.message); }
};

function readCardCart(){try{return JSON.parse(localStorage.getItem(CARD_CART_KEY)||'[]').filter(line=>line&&line.cardId);}catch{return [];}}
function saveCardCart(lines){localStorage.setItem(CARD_CART_KEY,JSON.stringify(lines));renderCartBadge();}
function renderCartBadge(){const button=$('#card-cart-button');if(!button)return;const count=readCardCart().reduce((sum,line)=>sum+Number(line.quantity||0),0);button.innerHTML=`🛒 購物車 <span class="cart-count">${count}</span>`;}
function addCardToCart(cardId){
  const card=(state.cards||[]).find(item=>item.id===cardId);if(!card)return;
  const variant=selectedCardVariant(card);if(card.productKind==='member-set'&&!variant){toast('請先選擇要加入購物車的成員');return;}
  if(variant&&Number(variant.stock)<1||!variant&&Number.isInteger(Number(card.stock))&&Number(card.stock)<1){toast('此商品目前已售完');return;}
  const lines=readCardCart(),variantId=variant?.id||'';const existing=lines.find(line=>line.cardId===cardId&&(line.variantId||'')===variantId);
  if(existing)existing.quantity=Number(existing.quantity||1)+1;else lines.push({cardId,variantId,quantity:1});
  saveCardCart(lines);toast(`已加入購物車：${variant?.name||card.title}`);
}
function updateCartQuantity(cardId,variantId,change){const lines=readCardCart(),line=lines.find(item=>item.cardId===cardId&&(item.variantId||'')===(variantId||''));if(!line)return;line.quantity=Number(line.quantity||1)+change;if(line.quantity<1)return removeCartItem(cardId,variantId);saveCardCart(lines);openCart();}
function removeCartItem(cardId,variantId){saveCardCart(readCardCart().filter(item=>!(item.cardId===cardId&&(item.variantId||'')===(variantId||''))));openCart();}
function openCart(){
  const lines=readCardCart(),details=lines.map(line=>{const card=(state.cards||[]).find(item=>item.id===line.cardId);const variant=card?.productKind==='member-set'?(card.variants||[]).find(item=>item.id===line.variantId):null;const available=!!card&&(card.productKind!=='member-set'||!!variant);const price=variant?Number(variant.price):Number(card?.price||0),stock=variant?Number(variant.stock):Number(card?.stock);return {line,card,variant,available,price,stock};});
  const total=details.reduce((sum,item)=>sum+(item.available?item.price*Number(item.line.quantity||1):0),0);
  $('#modal-content').innerHTML=`<div class="eyebrow">STAR CART · Demo 購物車</div><h2>我的購物車</h2><p>購物車資料只保存在此瀏覽器；送出時會再次向伺服器確認價格與庫存。</p>${details.length?`<div class="card-cart-lines">${details.map(({line,card,variant,available,price,stock})=>`<article class="card-cart-line"><div class="cart-line-title"><b>${esc(card?.title||'商品已不存在')}</b><small>${esc(variant?.name||'單張商品')} · ${available?`NT$ ${price.toLocaleString()}`:'選項已不可用'} · ${available&&Number.isInteger(stock)?`庫存 ${stock}`:''}</small></div><div class="cart-line-controls"><button type="button" aria-label="減少數量" onclick="updateCartQuantity('${esc(line.cardId)}','${esc(line.variantId||'')}',-1)">−</button><span>${Number(line.quantity||1)}</span><button type="button" aria-label="增加數量" onclick="updateCartQuantity('${esc(line.cardId)}','${esc(line.variantId||'')}',1)">＋</button><button type="button" class="cart-remove" onclick="removeCartItem('${esc(line.cardId)}','${esc(line.variantId||'')}')">移除</button></div></article>`).join('')}</div><div class="cart-total"><b>合計</b><strong>NT$ ${total.toLocaleString()}</strong></div><button type="button" class="btn primary submit" ${details.some(item=>!item.available||Number.isInteger(item.stock)&&item.stock<Number(item.line.quantity))?'disabled':''} onclick="checkoutCardCart()">送出訂單（Mock）</button>`:'<div class="empty">購物車目前是空的。</div>'}<button type="button" class="btn outline cart-continue" onclick="$('#modal').close()">繼續逛小卡</button>`;
  if(!$('#modal').open)$('#modal').showModal();
}
async function checkoutCardCart(){
  if(!user){$('#modal').close();openAuth();toast('登入後即可送出購物車訂單');return;}
  const lines=readCardCart();if(!lines.length)return;
  try{
    const result=await api('/orders/batch',{items:lines.map(line=>({cardId:line.cardId,...(line.variantId?{variantId:line.variantId}:{}),quantity:Number(line.quantity||1)}))});
    saveCardCart([]);$('#modal').close();
    if(confirm(`已建立 ${result.orders.length} 筆 Demo 訂單，總額 ${money(result.totalAmount)}。要逐筆進行 Mock 模擬付款嗎？\n不會產生真實扣款。`)){for(const order of result.orders)await api('/pay/'+order.id,{});toast('Mock 付款完成，沒有真實扣款。');}else toast('已建立待付款 Demo 訂單。');
    activeTab='orders';await load();document.querySelector('#ledger').scrollIntoView({behavior:'smooth'});
  }catch(error){toast(error.message);await load();openCart();}
}

async function handleCardPhotos(input) {
  const files = [...(input.files || [])];
  pendingCardImages = [];
  const preview = $('#card-photo-preview');
  if (!preview || !files.length) return;
  if (files.length > 10) { input.value = ''; preview.innerHTML = '<span>一次最多選擇 10 張照片。</span>'; toast('每張小卡最多可上傳 10 張照片'); return; }
  try {
    for (const file of files) pendingCardImages.push(await compressCardImage(file));
    renderPendingCardPhotos();
  } catch (error) {
    input.value = '';pendingCardImages=[];
    preview.innerHTML = `<span>${esc(error.message || '無法讀取這張圖片，請換一張再試。')}</span>`;
    toast(error.message || '無法讀取圖片');
  }
}
function renderPendingCardPhotos(){
  const preview=$('#card-photo-preview');if(!preview)return;
  preview.innerHTML=pendingCardImages.length?`${pendingCardImages.map((data,index)=>`<div class="pending-photo"><img src="${data}" alt="小卡照片 ${index+1} 預覽"><button type="button" class="remove-photo" aria-label="移除第 ${index+1} 張照片" onclick="removePendingCardPhoto(${index})">移除</button></div>`).join('')}<span class="photo-count-note">已選 ${pendingCardImages.length} / 10 張；上架後可逐張切換瀏覽。</span>`:'<span>請至少選擇一張小卡照片。</span>';
}
function removePendingCardPhoto(index){pendingCardImages.splice(index,1);renderPendingCardPhotos();}
function clearCardPhoto() {
  pendingCardImages = [];
  const input = $('#card-photo'); if (input) input.value = '';
  const preview = $('#card-photo-preview'); if (preview) preview.innerHTML = '<span>選取 JPG、PNG 或 WebP 照片即可預覽。</span>';
}

join = async function(type, id) {
  if (!user) { openAuth(); toast('請先登入再繼續'); return; }
  if (type === 'rides') {
    const ride = state.rides.find(x => x.id === id); if (!ride) return;
    const stops=getRideStops(ride),structuredRoute=Boolean(ride.boardingLocation&&ride.arrivalLocation);
    const route=structuredRoute
      ? `<div class="ride-route-info"><div class="ride-route-point"><small>上車地點</small><b>${esc(ride.boardingLocation)}</b></div>${stops.map((stop,index)=>`<span class="ride-route-arrow" aria-hidden="true">↓</span><div class="ride-route-point"><small>停靠站 ${index+1}</small><b>${esc(stop.location)}</b><small>預計停靠時間 ${esc(stop.time)}</small></div>`).join('')}<span class="ride-route-arrow" aria-hidden="true">↓</span><div class="ride-route-point"><small>下車地點</small><b>${esc(ride.arrivalLocation)}</b></div></div>`
      : `<div class="ride-route-info"><div class="ride-route-point"><small>既有路線</small><b>${esc(ride.title)}</b>${ride.departure?`<small>上車地點 ${esc(ride.departure)}</small>`:''}</div></div>`;
    $('#modal-content').innerHTML=`<div class="eyebrow">RIDE DETAILS · DEMO</div><h2>${esc(ride.title)}</h2><p>${esc(ride.event)}</p>${route}<div class="ride-schedule-info"><span>出發日期</span><b>${esc(rideDateLabel(ride.date))}</b>${ride.departureTime?`<span>出發時間</span><b>${esc(ride.departureTime)}</b>`:''}${ride.groupDeadline?`<span>成團截止日</span><b>${esc(rideDateLabel(ride.groupDeadline))}</b>`:''}${ride.paymentDeadline?`<span>付款截止日</span><b>${esc(rideDateLabel(ride.paymentDeadline))}</b>`:''}<span>每人車資（Mock）</span><b>${money(ride.price)}</b><span>座位</span><b>${Number(ride.joined||0)} / ${Number(ride.capacity||0)} 人</b></div><p class="modal-note">保留座位只會建立 Demo 紀錄，不會扣款；車行與保險尚未實際合作。</p><button type="button" class="btn primary submit" onclick="reserveRide('${esc(ride.id)}')">保留座位（Demo）</button>`;
    $('#modal').showModal();
    return;
  }
  const group = state.groups.find(x => x.id === id); if (!group) return;
  const defaultAmount = Math.ceil(Number(group.targetAmount || 0) / Math.max(1, Number(group.minMembers || 1)));
  const suggested = Math.min(Number(group.contribution || defaultAmount), Number(group.targetAmount || 999999));
  const groupMoney = amount => group.currency === 'TWD' || !group.currency ? money(amount) : `${esc(group.currency)} ${Number(amount || 0).toLocaleString()}`;
  const delivery=group.deliveryDays?`預計 ${Number(group.deliveryDays)} 天出貨／到貨`:group.date?`預計到貨 ${esc(group.date)}`:'待團主確認';
  $('#modal-content').innerHTML = `<div class="eyebrow">GROUP PROJECT · DEMO</div><h2>${esc(group.title)}</h2><p>${esc(group.refundRule || '未達成門檻，依預先設定條件建立退款紀錄。')}</p><div class="project-conditions"><span>最低人數</span><b>${Number(group.minMembers || 2)} 人</b><span>揪團總金額</span><b>${groupMoney(group.targetAmount || 0)}</b><span>目前已記錄金額</span><b>${groupMoney(group.paidAmount || 0)}</b><span>預計出貨／到貨</span><b>${delivery}</b><span>成團截止日</span><b>${esc(group.groupDeadline||group.paymentDeadline||'未設定')}</b><span>付款截止日</span><b>${esc(group.paymentDeadline||'未設定')}</b><span>付款方式</span><b>${esc(group.paymentMethod||'方式待確認')}</b><span>取貨／運送</span><b>${esc(group.shippingMethod||group.fulfillment||'方式待確認')}</b><span>幣別</span><b>${esc(group.currency || 'TWD')}（匯率不即時）</b></div><label>你的預計分攤金額（Mock）</label><input id="join-amount" type="number" min="1" value="${suggested}" required><p class="modal-note">按下加入只會建立本機 Mock 付款及帳本資料；平台不會串接付款、超商或物流服務，也不會扣款。</p><button class="btn primary submit" type="button" onclick="contribute('${esc(id)}')">加入並記錄 Mock 分攤</button>`;
  $('#modal').showModal();
};

async function reserveRide(id) {
  try { await api(`/rides/${encodeURIComponent(id)}/reserve`, {}); $('#modal').close(); await load(); toast('座位已建立 Mock 紀錄，沒有真實扣款。'); }
  catch(e) { toast(e.message); }
}

async function contribute(id) {
  try { await api(`/groups/${id}/contribute`, { amount: Number($('#join-amount').value) }); $('#modal').close(); await load(); toast('分攤已記入專案 Demo 帳本，沒有真實扣款。'); }
  catch(e) { toast(e.message); }
}
async function cancelGroup(id) {
  const group = (state.groups || []).find(x => x.id === id); if (!group) return;
  const paid = (group.contributions || []).filter(x => String(x.status).startsWith('Mock 已付款')).length;
  const message = paid
    ? `取消「${group.title}」？目前有 ${paid} 筆 Mock 分攤，系統會建立 Demo 退款紀錄（不會執行真實退款）。`
    : `取消「${group.title}」？取消後會從招募列表移除。`;
  if (!confirm(message)) return;
  try { const result = await api(`/groups/${id}/delete`, {}); await load(); toast(result.refundRecords ? `揪團已取消，已建立 ${result.refundRecords} 筆 Demo 退款紀錄。` : '揪團已取消並從列表移除。'); }
  catch(e) { toast(e.message); }
}

const oldCreditRender = renderCredit;
renderCredit = function() {
  oldCreditRender(); if (!user) return;
  const me = (state.users || []).find(x => x.email === user.email) || user;
  let verify = document.querySelector('#demo-verify');
  if (!verify) { verify = document.createElement('button'); verify.id = 'demo-verify'; verify.className = 'verify-btn'; $('#score-name').after(verify); }
  verify.textContent = me.kyc && me.kyc.includes('完成') ? '✓ ' + me.kyc : '完成 Demo 身分驗證';
  verify.disabled = Boolean(me.kyc && me.kyc.includes('完成'));
  verify.onclick = async () => { try { await api('/verify-demo', {}); await load(); toast('Demo 驗證完成；未核對或保存真實身分資料。'); } catch(e) { toast(e.message); } };
  const risk = [];
  if (me.score < 70) risk.push('信用分低於 70');
  if (!me.kyc || !me.kyc.includes('完成')) risk.push('Demo 身分驗證尚未完成');
  if ((state.disputes || []).some(d => d.email === me.email && !String(d.status).includes('已處理'))) risk.push('有未結申訴');
  $('#risk').textContent = '✦ AI 風險預警：' + (risk.length ? risk.join('、') + '。請依平台流程補充資料或留意交易。' : '目前未命中規則；此為可解釋的 Demo 規則引擎。');
};

// Orders and project ledger entries share one order-management tab, grouped by transaction type.
let orderCategory='cards';
function setOrderCategory(category) { orderCategory=category; renderLedger(); }
function getProjectLedgerEntries(category) {
  const groupIds=new Set((state.groups||[]).map(project=>project.id));
  const rideIds=new Set((state.rides||[]).map(project=>project.id));
  return (state.ledgerEntries||[]).filter(row=>{
    const id=String(row.projectId||''),type=String(row.type||'');
    const isGroup=groupIds.has(id)||id.startsWith('GROUP-')||type.includes('揪團')||type.includes('團員分攤');
    const isRide=rideIds.has(id)||id.startsWith('RIDE-')||type.includes('共乘');
    return category==='groups'?isGroup:category==='rides'?isRide:false;
  }).sort((a,b)=>new Date(b.createdAt||0)-new Date(a.createdAt||0));
}
function renderProjectOrderRow(row,category) {
  const projects=category==='groups'?(state.groups||[]):(state.rides||[]);
  const project=projects.find(item=>item.id===row.projectId);
  const amount=row.currency&&row.currency!=='TWD'?`${esc(row.currency)} ${Math.abs(Number(row.amount||0)).toLocaleString()}`:money(Math.abs(Number(row.amount||0)));
  const date=row.createdAt?new Date(row.createdAt).toLocaleDateString('zh-TW'):'日期未記錄';
  return `<div class="order"><div><b>${esc(row.project||project?.title||row.type||'專案交易')}</b><small>${esc(row.id)} · ${esc(row.type||'Demo 紀錄')} · ${date}${row.note?` · ${esc(row.note)}`:''}</small></div><div><b>${Number(row.amount||0)<0?'-':''}${amount}</b><span class="status">${esc(project?.status||'Demo 帳務紀錄')}</span></div></div>`;
}

renderAdmin = function() {
  if (!user || user.role !== 'admin') { $('#admin').classList.add('hidden'); return; }
  $('#admin').classList.remove('hidden');
  const cases = [...(state.disputes || []).map(x => ({...x,kind:'disputes'})), ...(state.refunds || []).map(x => ({...x,kind:'refunds'}))];
  const groups = state.groups || [], pendingUsers = (state.users || []).filter(x => !String(x.kyc).includes('完成'));
  $('#admin-content').innerHTML = `<div class="metric-grid" id="metric-grid"><div class="metric"><small>註冊會員</small><b>${state.users.length}</b></div><div class="metric"><small>進行中揪團</small><b>${groups.filter(g=>!String(g.status).includes('完成')&&!String(g.status).includes('退款')).length}</b></div><div class="metric"><small>模擬訂單</small><b>${state.orders.length}</b></div><div class="metric"><small>待處理案件</small><b>${cases.filter(x=>!String(x.status).includes('已處理')).length}</b></div></div>
    <div class="admin-block"><h3>待處理申訴與退款</h3><table class="admin-table"><thead><tr><th>案件</th><th>訂單 / 原因</th><th>會員</th><th>證據</th><th>狀態 / 操作</th></tr></thead><tbody>${cases.map(x=>`<tr><td>${esc(x.id)}</td><td>${esc(x.reason||x.orderId)}</td><td>${esc(x.email)}</td><td>${x.evidence?`<a target="_blank" rel="noreferrer" href="${esc(x.evidence)}">查看證據</a>`:'未附連結'}</td><td>${esc(x.status)} ${!String(x.status).includes('已處理')?`<button onclick="resolveCase('${x.kind}','${esc(x.id)}')">標記完成</button>`:''}</td></tr>`).join('')||'<tr><td colspan="5">目前沒有申訴或退款案件。</td></tr>'}</tbody></table></div>
    <div class="admin-block"><h3>揪團管理與分階段履約</h3><table class="admin-table"><thead><tr><th>揪團名稱</th><th>人數門檻 / 已收分攤</th><th>履約階段</th><th>狀態 / 操作</th></tr></thead><tbody>${groups.map(g=>`<tr><td>${esc(g.title)}</td><td>${g.joined||0}/${g.minMembers||2} 人 · ${money(g.paidAmount||0)}/${money(g.targetAmount||0)}</td><td>${(g.milestoneHistory||[]).map(x=>esc(x.phase)).join(' → ')||'尚未開始'}</td><td>${esc(g.status)} ${String(g.status).startsWith('達標')||String(g.status).startsWith('履約進度')?`<button onclick="advanceProject('${esc(g.id)}')">記錄下一階段</button>`:''} ${!g.archived?`<button onclick="cancelGroup('${esc(g.id)}')">取消揪團</button>`:''}</td></tr>`).join('')||'<tr><td colspan="4">目前沒有揪團。</td></tr>'}</tbody></table></div>
    <div class="admin-block"><h3>Demo 會員驗證狀態</h3><table class="admin-table"><thead><tr><th>會員</th><th>Email</th><th>驗證狀態</th><th>操作</th></tr></thead><tbody>${pendingUsers.map(m=>`<tr><td>${esc(m.name)}</td><td>${esc(m.email)}</td><td>${esc(m.kyc)}</td><td><button onclick="adminVerify('${esc(m.id)}')">標記 Demo 已審核</button></td></tr>`).join('')||'<tr><td colspan="4">所有 Demo 帳號已完成模擬驗證。</td></tr>'}</tbody></table></div>
    <div class="admin-block"><h3>營運指標與收益規劃</h3><div id="admin-revenue" class="partner-grid">載入指標中…</div></div>`;
  api('/admin/metrics').then(m => {
    const el = $('#admin-revenue'); if (!el) return;
    el.innerHTML = `<div class="metric"><small>近 30 日活躍會員</small><b>${m.activeMembers}</b><small>30 日留存率 ${m.retention30d===null?'資料累積中':m.retention30d+'%'}</small></div><div class="metric"><small>成功揪團（含履約中）</small><b>${m.successfulGroups}</b><small>交易完成率 ${m.completionRate}% · Demo</small></div><div class="metric"><small>模擬金流量</small><b>${money(m.mockVolume)}</b><small>無實際收款；僅帳面紀錄</small></div>${m.revenueStreams.map(v=>`<div class="partner"><b>${esc(v)}</b><small>收入模式規劃，尚未實際收費</small></div>`).join('')}${m.partners.map(p=>`<div class="partner"><b>${esc(p.name)}</b><small>${esc(p.scope)}</small><small class="tag">${esc(p.status)}</small></div>`).join('')}`;
  }).catch(e=>{const el=$('#admin-revenue');if(el)el.textContent=e.message;});
};

async function resolveCase(type,id) { try { await api(`/admin/resolve/${type}/${id}`, {status:'已處理（Demo）'}); await load(); toast('案件已更新 Demo 狀態。'); } catch(e) { toast(e.message); } }
async function advanceProject(id) { try { await api(`/groups/${id}/advance`, {}); await load(); toast('已記錄下一個履約階段；這不代表真實撥款。'); } catch(e) { toast(e.message); } }
async function adminVerify(id) { try { await api(`/admin/verify/${id}`, {}); await load(); toast('已標記 Demo 審核，不代表真實 KYC。'); } catch(e) { toast(e.message); } }

const loadWithEnhancements = load;
load = async function() {
  platformConfig = await api('/config');
  state = await api('/state');
  if (user && !(state.users || []).some(member => member.email === user.email)) { user=null;localStorage.removeItem('jg-user'); }
  render();
  renderCartBadge();
};
renderCartBadge();
renderAccount = function() {
  const account=$('#account');
  if(!user){account.innerHTML='<button class="btn pale" onclick="openAuth()">登入 / 註冊</button>';return;}
  account.innerHTML=`<button class="user-pill profile-trigger" type="button" onclick="openProfile()">✦ ${esc(user.name)} <small>個人資料⌄</small></button><button class="btn pale" onclick="logout()">登出</button>`;
};
function openProfile() {
  if(!user){openAuth();toast('登入後即可查看個人資料與智慧帳本');return;}
  const member=(state.users||[]).find(item=>item.email===user.email)||user;
  $('#modal-content').innerHTML=`<div class="eyebrow">MY STAR PROFILE · 個人資料</div><h2>${esc(member.name||user.name)} 的星星帳號</h2><div class="profile-details"><span>會員 Email</span><b>${esc(member.email||user.email)}</b><span>信用評分</span><b>${Number(member.score??user.score??0)} / 100（Demo）</b><span>身分驗證</span><b>${esc(member.kyc||'未驗證（Demo）')}</b></div><p class="modal-note">個人資料與驗證狀態只供平台 Demo 顯示；KYC 不會收集或核對證件。</p><button type="button" class="btn outline profile-chat-link" onclick="openChats()">💬 開啟我的聊聊</button><button type="button" class="btn primary submit profile-ledger-link" onclick="openLedgerFromProfile()">☁ 開啟我的智慧帳本　→</button>`;
  $('#modal').showModal();
}
function openLedgerFromProfile() {
  $('#modal').close();
  activeTab='orders';
  document.querySelectorAll('.ledger-main .tab').forEach((button,index)=>button.classList.toggle('active',index===0));
  renderLedger();
  document.querySelector('#ledger').scrollIntoView({behavior:'smooth',block:'start'});
}
logout = async function() {
  try { await api('/logout', {}); } catch(e) { /* Expired local Demo session; still clear the browser profile. */ }
  user=null;localStorage.removeItem('jg-user');await load();toast('已登出');
};
function closeModal() { const modal = document.querySelector('#modal'); if (modal?.open) modal.close(); }
document.querySelector('#modal').addEventListener('click', event => {
  if (event.target === event.currentTarget) closeModal();
});
renderLedger = function() {
  const entries = state[activeTab] || [];
  if (activeTab === 'orders') {
    const groupEntries=getProjectLedgerEntries('groups'),rideEntries=getProjectLedgerEntries('rides');
    const counts={cards:entries.length,groups:groupEntries.length,rides:rideEntries.length};
    const categories=[['cards','小卡'],['groups','揪團'],['rides','包車']];
    let rows=[];
    if(orderCategory==='cards') rows=entries.map(o=>`<div class="order"><div><b>${esc(o.title)}</b><small>${esc(o.id)} · ${new Date(o.createdAt || Date.now()).toLocaleDateString('zh-TW')} · 賣家 ${esc(o.seller)}</small></div><div><b>${money(o.amount)}</b>　<span class="status">${esc(o.status)}</span>${orderReviewAction(o)}</div></div>`);
    else { const categoryEntries=orderCategory==='groups'?groupEntries:rideEntries; rows=categoryEntries.map(row=>renderProjectOrderRow(row,orderCategory)); }
    $('#ledger-content').innerHTML=`<div class="order-categories" role="tablist" aria-label="訂單類別">${categories.map(([key,label])=>`<button type="button" role="tab" aria-selected="${orderCategory===key}" class="order-category${orderCategory===key?' active':''}" onclick="setOrderCategory('${key}')">${label}<span>${counts[key]}</span></button>`).join('')}</div>${rows.length?rows.join(''):`<div class="empty">${orderCategory==='cards'?'小卡訂單會整理在這裡。':orderCategory==='groups'?'揪團分攤與履約帳務會整理在這裡。':'包車共乘車資紀錄會整理在這裡。'}</div>`}`;
    return;
  }
  $('#ledger-content').innerHTML = entries.length ? entries.map(x => `<div class="order"><div><b>${esc(x.title || x.project || x.type || x.orderId || x.reason || x.id)}</b><small>${esc(x.id)} · ${esc(x.note || x.email || '')} · ${new Date(x.createdAt || Date.now()).toLocaleDateString('zh-TW')}</small></div><div>${x.amount!==undefined?`<b>${x.amount<0?'-':''}${money(Math.abs(x.amount))}</b>　`:''}<span class="status">${esc(x.status || (x.projectId?'Demo 帳務紀錄':''))}</span></div></div>`).join('') : '<div class="empty">目前沒有紀錄。</div>';
};
function orderReviewAction(order) {
  const status=String(order.status||'');
  if (status.includes('付款') && !status.includes('完成')) return `<button class="inline-action" onclick="completeOrder('${esc(order.id)}')">確認完成</button>`;
  if (status.includes('完成') && !order.reviewed) return `<button class="inline-action" onclick="openReview('${esc(order.id)}')">留下評價</button>`;
  if (order.reviewed) return '<span class="reviewed-label">✦ 已完成評價</span>';
  return '';
}
let pendingReviewOrderId='', selectedReviewRating=0;
function openReview(id) {
  const order=(state.orders||[]).find(item=>item.id===id); if(!order)return;
  if(order.reviewed){toast('這筆訂單已完成評價');return;}
  if(!String(order.status||'').includes('完成')){toast('請先確認訂單完成');return;}
  pendingReviewOrderId=id;selectedReviewRating=0;
  $('#modal-content').innerHTML=`<div class="eyebrow">STAR REVIEW · 交易評價</div><h2>為這次收藏留下評價</h2><p>訂單：${esc(order.title)} · 賣家：${esc(order.seller)}</p><label>整體體驗（必填）</label><div class="rating-picker" role="group" aria-label="選擇一至五顆星">${[1,2,3,4,5].map(n=>`<button type="button" class="rating-star" aria-label="${n} 星" aria-pressed="false" onclick="selectReviewRating(${n})">★</button>`).join('')}</div><div id="rating-caption" class="rating-caption">請選擇 1 至 5 顆星</div><label for="review-note">評價內容（選填）</label><textarea id="review-note" maxlength="300" placeholder="分享商品狀況、溝通或寄送體驗"></textarea><p class="modal-note">評價將用於 Demo 信用評分，不會產生真實金融交易。</p><div class="review-actions"><button type="button" class="btn outline" onclick="closeModal()">稍後再評價</button><button type="button" class="btn primary" id="submit-review" disabled onclick="submitReview()">送出評價</button></div>`;
  $('#modal').showModal();
}
function selectReviewRating(rating) {
  selectedReviewRating=Math.max(1,Math.min(5,Number(rating)||0));
  document.querySelectorAll('.rating-star').forEach((button,index)=>{button.classList.toggle('selected',index<selectedReviewRating);button.setAttribute('aria-pressed',String(index+1===selectedReviewRating));});
  $('#rating-caption').textContent=`${selectedReviewRating} 顆星 · ${['','不滿意','尚可','普通','滿意','非常滿意'][selectedReviewRating]}`;
  $('#submit-review').disabled=false;
}
async function submitReview() {
  if(!pendingReviewOrderId||!selectedReviewRating){toast('請先選擇星等');return;}
  const note=$('#review-note').value.trim();
  try { await api(`/orders/${pendingReviewOrderId}/review`,{rating:selectedReviewRating,note});pendingReviewOrderId='';$('#modal').close();await load();toast('評價已送出，謝謝你的分享！'); }
  catch(error){toast(error.message);}
}
async function completeOrder(id) {
  if (!confirm('確認交易已完成？這只更新 Demo 訂單與信用分，沒有真實付款或出貨。')) return;
  try { await api(`/orders/${id}/complete`, {}); await load(); openReview(id); }
  catch(e) { toast(e.message); }
}
let cardOrderStatusFilter='all',cardOrderRoleFilter='all',cardOrderSearch='',cardOrderSort='newest';
function cardOrderStatus(order){const status=String(order.status||'');if(status.includes('取消')||status.includes('退款'))return 'cancelled';if(status.includes('完成'))return 'completed';if(status.includes('待收貨')||status.includes('已出貨'))return 'receiving';if(status.includes('已付款')||status.includes('待出貨'))return 'shipping';return 'payment';}
function setCardOrderStatus(value){cardOrderStatusFilter=value;renderLedger();}
function setCardOrderRole(value){cardOrderRoleFilter=value;renderLedger();}
function setCardOrderSort(value){cardOrderSort=value;renderLedger();}
function setCardOrderSearch(value){const field=$('#card-order-search'),position=field?.selectionStart;cardOrderSearch=value;renderLedger();const next=$('#card-order-search');if(next){next.focus();next.setSelectionRange(position??value.length,position??value.length);}}
function cardOrderImage(order){const card=(state.cards||[]).find(item=>item.id===order.cardId);return (card?.imageUrls||[])[0]||card?.imageUrl||'';}
function renderCardOrderRow(order){
  const image=cardOrderImage(order),person=order.isSeller?order.buyerName||'買家會員':order.seller||'賣家會員',role=order.isSeller?'我售出的':'我購買的';
  return `<button type="button" class="managed-order" onclick="openOrderDetails('${esc(order.id)}')"><span class="managed-order-image">${image?`<img src="${esc(image)}" alt="">`:'✦'}</span><span class="managed-order-copy"><b>${esc(order.title||'小卡商品')}</b><small>${esc(order.id)} · ${role} · 對方：${esc(person)}</small><small>${new Date(order.createdAt||Date.now()).toLocaleString('zh-TW',{dateStyle:'medium',timeStyle:'short'})} · ${Number(order.quantity||1)} 件</small></span><span class="managed-order-side"><b>${money(order.amount)}</b><span class="status">${esc(order.status||'—')}</span></span><span class="managed-order-arrow">›</span></button>`;
}
const renderLedgerBeforeManagedOrders=renderLedger;
renderLedger=function(){
  if(activeTab!=='orders')return renderLedgerBeforeManagedOrders();
  const all=(state.orders||[]).filter(order=>order.isBuyer||order.isSeller||!user?.email);
  const roleRows=all.filter(order=>cardOrderRoleFilter==='all'||(cardOrderRoleFilter==='buying'?order.isBuyer:order.isSeller));
  const counts={all:roleRows.length,payment:roleRows.filter(order=>cardOrderStatus(order)==='payment').length,shipping:roleRows.filter(order=>cardOrderStatus(order)==='shipping').length,receiving:roleRows.filter(order=>cardOrderStatus(order)==='receiving').length,completed:roleRows.filter(order=>cardOrderStatus(order)==='completed').length,cancelled:roleRows.filter(order=>cardOrderStatus(order)==='cancelled').length};
  const query=cardOrderSearch.trim().toLocaleLowerCase();let rows=roleRows.filter(order=>(cardOrderStatusFilter==='all'||cardOrderStatus(order)===cardOrderStatusFilter)&&(!query||[order.id,order.title,order.seller,order.buyerName].some(value=>String(value||'').toLocaleLowerCase().includes(query))));
  rows.sort((a,b)=>cardOrderSort==='oldest'?new Date(a.createdAt||0)-new Date(b.createdAt||0):new Date(b.createdAt||0)-new Date(a.createdAt||0));
  const tabs=[['all','全部'],['payment','待付款'],['shipping','待出貨'],['receiving','待收貨'],['completed','已完成'],['cancelled','已取消']];
  const groups=getProjectLedgerEntries('groups'),rides=getProjectLedgerEntries('rides');
  const projectCounts={cards:roleRows.length,groups:groups.length,rides:rides.length};
  $('#ledger-content').innerHTML=`<div class="order-categories" role="tablist" aria-label="訂單類別">${[['cards','小卡'],['groups','揪團'],['rides','包車']].map(([key,label])=>`<button type="button" role="tab" aria-selected="${orderCategory===key}" class="order-category${orderCategory===key?' active':''}" onclick="setOrderCategory('${key}')">${label}<span>${projectCounts[key]}</span></button>`).join('')}</div>${orderCategory!=='cards'?`<div class="managed-project-orders">${(orderCategory==='groups'?groups:rides).length?(orderCategory==='groups'?groups:rides).map(row=>renderProjectOrderRow(row,orderCategory)).join(''):`<div class="empty">${orderCategory==='groups'?'目前沒有揪團帳務紀錄。':'目前沒有包車帳務紀錄。'}</div>`}</div>`:`<div class="order-role-tabs"><button type="button" class="${cardOrderRoleFilter==='all'?'active':''}" onclick="setCardOrderRole('all')">全部訂單</button><button type="button" class="${cardOrderRoleFilter==='buying'?'active':''}" onclick="setCardOrderRole('buying')">我購買的</button><button type="button" class="${cardOrderRoleFilter==='selling'?'active':''}" onclick="setCardOrderRole('selling')">我售出的</button></div><div class="order-status-tabs">${tabs.map(([key,label])=>`<button type="button" class="order-status-tab${cardOrderStatusFilter===key?' active':''}" onclick="setCardOrderStatus('${key}')">${label}<span>${counts[key]}</span></button>`).join('')}</div><div class="order-tools"><input id="card-order-search" type="search" value="${esc(cardOrderSearch)}" placeholder="搜尋商品、訂單編號或對方" oninput="setCardOrderSearch(this.value)"><select aria-label="訂單時間排序" onchange="setCardOrderSort(this.value)"><option value="newest" ${cardOrderSort==='newest'?'selected':''}>最新建立</option><option value="oldest" ${cardOrderSort==='oldest'?'selected':''}>最早建立</option></select></div><div class="managed-order-list">${rows.length?rows.map(renderCardOrderRow).join(''):`<div class="order-empty"><span>☁</span><b>目前沒有符合條件的訂單</b><small>調整狀態或搜尋條件，也可以去市集看看 ✧</small></div>`}</div>`}`;
};
async function openOrderDetails(id){
  const order=(state.orders||[]).find(item=>item.id===id);if(!order)return;
  const card=(state.cards||[]).find(item=>item.id===order.cardId),image=cardOrderImage(order),buyerName=order.buyerName||'買家會員',sellerName=order.seller||'賣家會員';
  const actions=[];
  if(order.isBuyer&&order.status==='待付款')actions.push(`<button type="button" class="btn primary" onclick="payManagedOrder('${esc(id)}')">Mock 模擬付款</button><button type="button" class="btn outline" onclick="cancelManagedOrder('${esc(id)}')">取消訂單</button>`);
  if(order.isSeller&&String(order.status||'').includes('已付款'))actions.push(`<button type="button" class="btn primary" onclick="shipManagedOrder('${esc(id)}')">標記已出貨</button>`);
  if(order.isBuyer&&(String(order.status||'').includes('待收貨')||String(order.status||'').includes('已付款')))actions.push(`<button type="button" class="btn primary" onclick="completeOrder('${esc(id)}')">確認收貨並完成</button>`);
  if(order.isBuyer&&String(order.status||'').includes('完成')&&!order.reviewed)actions.push(`<button type="button" class="btn outline" onclick="openReview('${esc(id)}')">撰寫評價</button>`);
  $('#modal-content').innerHTML=`<div class="eyebrow">ORDER DETAIL · 訂單明細</div><h2>${esc(order.title||'小卡商品')}</h2><div class="order-detail-hero">${image?`<img src="${esc(image)}" alt="商品照片">`:'<span>✦</span>'}<div><span class="status">${esc(order.status||'—')}</span><b>${money(order.amount)}</b><small>${esc(order.id)}</small></div></div><div class="profile-details"><span>商品／成員</span><b>${esc(order.title||'小卡商品')}${order.memberName?` · ${esc(order.memberName)}`:''}</b><span>數量與單價</span><b>${Number(order.quantity||1)} 件 · ${money(order.unitPrice||order.amount)}</b><span>買家</span><b>${esc(buyerName)}</b><span>賣家</span><b>${card?.sellerId?`<button class="seller-inline-link" onclick="openSellerPage('${esc(card.sellerId)}')">${esc(sellerName)} · 查看賣家主頁</button>`:esc(sellerName)}</b><span>建立時間</span><b>${new Date(order.createdAt||Date.now()).toLocaleString('zh-TW')}</b>${order.paidAt?`<span>付款時間</span><b>${new Date(order.paidAt).toLocaleString('zh-TW')}（Mock）</b>`:''}${order.shippedAt?`<span>出貨時間</span><b>${new Date(order.shippedAt).toLocaleString('zh-TW')}</b>`:''}${card?.shippingMethod?`<span>運送方式</span><b>${esc(card.shippingMethod)}</b>`:''}${card?.shippingTime?`<span>預計出貨</span><b>${esc(card.shippingTime)}</b>`:''}${card?.paymentMethod?`<span>付款方式</span><b>${esc(card.paymentMethod)}</b>`:''}</div><p class="modal-note">付款與訂單皆為 Demo 模擬；不會發生真實扣款或物流託運。</p><div class="order-detail-actions">${actions.join('')||'<button type="button" class="btn outline" onclick="closeModal()">關閉</button>'}</div>`;
  if(!$('#modal').open)$('#modal').showModal();
}
async function payManagedOrder(id){try{await api('/pay/'+encodeURIComponent(id),{});await load();openOrderDetails(id);toast('Mock 付款完成，沒有真實扣款。');}catch(error){toast(error.message);}}
async function cancelManagedOrder(id){if(!confirm('確定取消此待付款訂單？系統會釋出預留庫存。'))return;try{await api(`/orders/${encodeURIComponent(id)}/cancel`,{});await load();openOrderDetails(id);toast('訂單已取消，庫存已釋出。');}catch(error){toast(error.message);}}
async function shipManagedOrder(id){try{await api(`/orders/${encodeURIComponent(id)}/ship`,{});await load();openOrderDetails(id);toast('訂單已更新為待收貨。');}catch(error){toast(error.message);}}
function sellerLastSeenLabel(value){if(!value)return '尚無上線紀錄';const minutes=Math.max(0,Math.floor((Date.now()-new Date(value).getTime())/60000));if(!Number.isFinite(minutes))return '尚無上線紀錄';if(minutes<1)return '剛剛上線';if(minutes<60)return `${minutes} 分鐘前`;const hours=Math.floor(minutes/60);if(hours<24)return `${hours} 小時前`;const days=Math.floor(hours/24);return `${days} 天前`;}
function sellerAvatarMarkup(src,name='賣家'){return src?`<img class="seller-avatar" src="${esc(src)}" alt="${esc(name)} 頭像">`:`<span class="seller-avatar seller-avatar-fallback" aria-label="預設頭像">✦</span>`;}
function sellerMetric(value,suffix='%'){return value===null||value===undefined?'尚無資料':`${Number(value).toLocaleString()}${suffix}`;}
let sellerPageData=null;
function setSellerProductFilter(value){if(!sellerPageData)return;sellerPageData.filter=value;renderSellerPage();}
function setSellerProductSort(value){if(!sellerPageData)return;sellerPageData.sort=value;renderSellerPage();}
function renderSellerPage(){
  const data=sellerPageData;if(!data)return;const {seller,stats,reviews}=data;let products=(data.products||[]).slice();
  if(sellerPageData.filter!=='all')products=products.filter(item=>(item.category||'小卡')===sellerPageData.filter);
  products.sort((a,b)=>sellerPageData.sort==='price-asc'?Number(a.price)-Number(b.price):sellerPageData.sort==='price-desc'?Number(b.price)-Number(a.price):sellerPageData.sort==='oldest'?new Date(a.createdAt||0)-new Date(b.createdAt||0):new Date(b.createdAt||0)-new Date(a.createdAt||0));
  const categories=[...new Set((data.products||[]).map(item=>item.category||'小卡'))];
  const avg=stats.averageRating===null?'尚無評價':`${stats.averageRating} / 5（${stats.reviewCount} 則）`;
  $('#modal-content').innerHTML=`<div class="seller-home"><div class="eyebrow">STAR SELLER · 賣家主頁</div><header class="seller-home-head">${sellerAvatarMarkup(seller.avatar,seller.name)}<div class="seller-home-identity"><h2>${esc(seller.name)}</h2><span>${esc(seller.handle)}</span><small>最近上線：${sellerLastSeenLabel(seller.lastActiveAt)}</small></div>${seller.id===user?.id?'<button type="button" class="btn outline" onclick="openSellerProfileEditor()">編輯主頁</button>':'<button type="button" class="btn outline" onclick="openChats()">查看聊聊</button>'}</header>${seller.announcement?`<div class="seller-announcement"><b>賣場公告</b><p>${esc(seller.announcement)}</p></div>`:''}<p class="seller-bio">${esc(seller.bio||'這位賣家尚未填寫個人簡介。')}</p><div class="seller-stat-grid"><div><small>近 30 天已售出</small><b>${Number(stats.recentSold||0)} 件</b></div><div><small>賣場好評率</small><b>${stats.positiveRate===null?'尚無資料':`${stats.positiveRate}%`}</b><span>${avg}</span></div><div><small>訂單出貨率</small><b>${sellerMetric(stats.shippingRate)}</b><span>${stats.paidOrders?`${stats.shippedOrders} / ${stats.paidOrders} 筆已付款訂單`: '尚無已付款訂單'}</span></div></div><div class="seller-info-lines"><div><span>運送說明</span><p>${esc(seller.shippingInfo||'賣家尚未提供運送說明。')}</p></div><div><span>付款說明</span><p>${esc(seller.paymentInfo||'賣家尚未提供付款說明。')}</p></div></div><section class="seller-reviews"><div class="seller-section-heading"><h3>賣家評價</h3><span>${stats.reviewCount} 則實際評價</span></div>${reviews.length?reviews.map(review=>`<article class="seller-review"><div><b>${esc(review.from)}</b><span>${'★'.repeat(Math.max(0,Math.min(5,review.rating)))}${'☆'.repeat(5-Math.max(0,Math.min(5,review.rating)))}</span><small>${review.createdAt?new Date(review.createdAt).toLocaleDateString('zh-TW'):''}</small></div>${review.note?`<p>${esc(review.note)}</p>`:'<p class="muted">未附文字內容</p>'}</article>`).join(''):'<div class="seller-no-reviews">目前還沒有已送出的評價。</div>'}</section><section class="seller-products"><div class="seller-section-heading"><div><h3>目前上架商品</h3><span>${(data.products||[]).length} 件商品</span></div></div><div class="seller-product-tools"><select aria-label="商品分類篩選" onchange="setSellerProductFilter(this.value)"><option value="all">全部分類</option>${categories.map(item=>`<option value="${esc(item)}" ${sellerPageData.filter===item?'selected':''}>${esc(item)}</option>`).join('')}</select><select aria-label="商品排序" onchange="setSellerProductSort(this.value)"><option value="newest" ${sellerPageData.sort==='newest'?'selected':''}>最新上架</option><option value="oldest" ${sellerPageData.sort==='oldest'?'selected':''}>最早上架</option><option value="price-asc" ${sellerPageData.sort==='price-asc'?'selected':''}>價格由低至高</option><option value="price-desc" ${sellerPageData.sort==='price-desc'?'selected':''}>價格由高至低</option></select></div><div class="seller-product-grid">${products.map(product=>{const image=(product.imageUrls||[])[0]||product.imageUrl;return `<button type="button" class="seller-product-card" onclick="openSellerProduct('${esc(product.id)}')">${image?`<img src="${esc(image)}" alt="">`:'<span class="seller-product-placeholder">✦</span>'}<b>${esc(product.title)}</b><small>${esc(product.category||'小卡')} · ${esc(product.productStatus||'現貨')}</small><strong>NT$ ${Number(product.price||0).toLocaleString()}${product.productKind==='member-set'?' 起':''}</strong></button>`;}).join('')||'<div class="order-empty"><span>☁</span><b>目前沒有符合的商品</b></div>'}</div></section></div>`;
  const tradeRecord=document.createElement('p');tradeRecord.className='seller-trade-record';tradeRecord.textContent='累計完成交易 ' + Number(stats.completedOrders||0) + ' 筆｜全部訂單 ' + Number(stats.totalOrders||0) + ' 筆（以 Demo 訂單資料計算）';document.querySelector('.seller-stat-grid')?.after(tradeRecord);
}
async function openSellerProduct(id){$('#modal').close();viewCard(id);}
async function openSellerPage(id){
  if(!id){toast('這項商品尚無可連結的賣家帳號');return;}
  if($('#modal').open)$('#modal').close();
  try{const data=await api(`/sellers/${encodeURIComponent(id)}`);sellerPageData={...data,filter:'all',sort:'newest'};renderSellerPage();$('#modal').showModal();}
  catch(error){toast(error.message||'無法載入賣家主頁');}
}
async function openSellerProfileEditor(){
  if(!user){openAuth();return;}
  try{
    const profile=await api('/seller-profile');let avatarData='';
    $('#modal-content').innerHTML=`<div class="eyebrow">EDIT STAR SELLER · 編輯賣家主頁</div><h2>整理你的賣家資訊</h2><p>顯示名稱與介紹會公開在你的賣家主頁；帳號以平台代碼顯示，不公開 Email。</p><div class="seller-editor-avatar">${sellerAvatarMarkup(profile.avatar,user.name)}<label class="btn outline" for="seller-avatar-input">更換頭像</label><input id="seller-avatar-input" type="file" accept="image/jpeg,image/png,image/webp" hidden></div><div class="form-field"><label for="seller-display-name">賣家顯示名稱</label><input id="seller-display-name" maxlength="40" required value="${esc(profile.displayName||user.name)}"></div><div class="form-field"><label for="seller-bio">個人簡介</label><textarea id="seller-bio" maxlength="600" rows="3" placeholder="介紹你的收藏或賣場特色">${esc(profile.bio||'')}</textarea></div><div class="form-field"><label for="seller-announcement">賣場公告</label><textarea id="seller-announcement" maxlength="600" rows="3" placeholder="可說明預購進度、包裝方式或近期公告">${esc(profile.announcement||'')}</textarea></div><div class="form-field"><label for="seller-shipping-info">運送說明</label><textarea id="seller-shipping-info" maxlength="500" rows="3" placeholder="例如：每週二、五寄出；支援全家及 7-ELEVEN 店到店">${esc(profile.shippingInfo||'')}</textarea></div><div class="form-field"><label for="seller-payment-info">付款說明</label><textarea id="seller-payment-info" maxlength="500" rows="3" placeholder="請註明可用方式；平台付款僅為 Demo 模擬">${esc(profile.paymentInfo||'')}</textarea></div><label class="seller-avatar-remove"><input id="seller-remove-avatar" type="checkbox"> 移除目前頭像</label><p class="modal-note">頭像只接受 JPG、PNG、WebP，壓縮後上限 350 KB。付款與 KYC 不會在此進行真實驗證。</p><div class="order-detail-actions"><button type="button" class="btn outline" onclick="closeModal();openProfile()">取消</button><button type="button" class="btn primary" onclick="saveSellerProfile()">儲存主頁資料</button></div>`;
    $('#seller-avatar-input').onchange=async event=>{const file=event.target.files?.[0];if(!file)return;try{avatarData=await compressSellerAvatar(file);document.querySelector('.seller-editor-avatar .seller-avatar')?.remove();document.querySelector('.seller-editor-avatar').insertAdjacentHTML('afterbegin',sellerAvatarMarkup(avatarData,user.name));$('#seller-remove-avatar').checked=false;}catch(error){toast(error.message);}};
    window.saveSellerProfile=async function(){const body={displayName:$('#seller-display-name').value,bio:$('#seller-bio').value,announcement:$('#seller-announcement').value,shippingInfo:$('#seller-shipping-info').value,paymentInfo:$('#seller-payment-info').value,removeAvatar:$('#seller-remove-avatar').checked};if(avatarData)body.avatarData=avatarData;try{await api('/seller-profile',body);await load();$('#modal').close();toast('賣家主頁資料已儲存。');}catch(error){toast(error.message);}};
    if(!$('#modal').open)$('#modal').showModal();
  }catch(error){toast(error.message||'無法載入賣家資料');}
}
async function compressSellerAvatar(file){
  if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('請選擇 JPG、PNG 或 WebP 頭像。');
  if(file.size>10*1024*1024)throw Error('原始頭像需小於 10 MB。');
  const src=URL.createObjectURL(file);try{const image=new Image();image.src=src;await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=reject;});const scale=Math.min(1,600/Math.max(image.naturalWidth,image.naturalHeight)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);for(const quality of [.8,.68,.56,.44,.32]){const data=canvas.toDataURL('image/jpeg',quality);if(data.length<=460000)return data;}throw Error('頭像檔案仍過大，請換一張圖片。');}finally{URL.revokeObjectURL(src);}
}
const originalOpenProfile=openProfile;
openProfile=function(){originalOpenProfile();const content=$('#modal-content');if(content&&!content.querySelector('.seller-profile-edit-entry'))content.insertAdjacentHTML('beforeend','<button type="button" class="btn outline seller-profile-edit-entry" onclick="openSellerProfileEditor()">✦ 編輯我的賣家主頁</button>');};
const originalViewCard=viewCard;
viewCard=function(id){originalViewCard(id);const card=(state.cards||[]).find(item=>item.id===id);if(!card?.sellerId)return;const sellerRow=[...$('#modal-content').querySelectorAll('.card-detail-info span')].find(label=>label.textContent==='賣家')?.nextElementSibling;if(sellerRow)sellerRow.innerHTML=`<button type="button" class="seller-inline-link" onclick="openSellerPage('${esc(card.sellerId)}')">${esc(card.seller)} · 賣家主頁 ↗</button>`;};
load().catch(error => toast(error.message));
