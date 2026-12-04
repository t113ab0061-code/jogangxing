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
let pendingCardImages = [];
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
  $('#cards').innerHTML = arr.filter(c => cardFilter === '全部' || c.artist === cardFilter).map(c => `<article class="card"><div class="card-preview-wrap" onclick="viewCard('${esc(c.id)}')" role="button" tabindex="0" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();viewCard('${esc(c.id)}')}">${renderCardGallery(c)}<span class="preview-badge">查看預覽 ↗</span></div><div class="card-body"><span class="tag">${esc(c.artist)}</span><h3><button type="button" class="card-title-link" onclick="viewCard('${esc(c.id)}')">${esc(c.title)}</button></h3><div class="sub">${esc(c.condition || '收藏好物')} · 賣家 ${esc(c.seller)}</div><div class="seller-trust"><b>✦ ${Number(c.demoTrustScore || 0)} Demo 信用分</b><span>★ ${Number(c.demoRating || 0).toFixed(1)} 模擬評價</span><small>${esc(c.demoKyc || 'Demo 驗證狀態未知')}</small></div><div class="card-foot"><span class="price"><small>NT$</small> ${Number(c.price).toLocaleString()}</span><button class="buy" onclick="viewCard('${esc(c.id)}')">查看小卡　→</button></div></div></article>`).join('') || '<div class="empty">目前沒有符合的小卡。</div>';
};
function viewCard(id) {
  const card=(state.cards||[]).find(item=>item.id===id); if(!card)return;
  previewCardId=id;
  $('#modal-content').innerHTML=`<div class="eyebrow">CARD PREVIEW · 商品預覽</div>${renderCardGallery(card,true)}<span class="tag">${esc(card.artist)}</span><h2>${esc(card.title)}</h2><div class="card-detail-price">NT$ ${Number(card.price).toLocaleString()}</div><div class="card-detail-info"><span>商品狀況</span><b>${esc(card.condition||'收藏好物')}</b><span>賣家</span><b>${esc(card.seller||'星星會員')}</b><span>信用分</span><b>${Number(card.demoTrustScore||0)}（Demo）</b></div>${card.evidence?`<a class="evidence-link" href="${esc(card.evidence)}" target="_blank" rel="noreferrer">查看賣家補充的商品資訊 ↗</a>`:''}${card.isMine?'<p class="modal-note">這是你刊登的小卡。</p>':card.canChat?`<button type="button" class="btn outline chat-action" onclick="startCardChat('${esc(card.id)}')">💬 我想了解，跟賣家聊聊</button>`:'<p class="modal-note">此示範商品尚未設定可登入的賣家帳號，目前無法使用聊聊。</p>'}<p class="modal-note">這是商品預覽，尚未建立訂單。按下方按鈕後才會進入訂單確認；付款僅為 Mock 模擬，不會實際扣款。</p><button type="button" class="btn primary submit" onclick="buyCard('${esc(card.id)}')">想收藏，再建立 Demo 訂單</button>`;
  $('#modal').showModal();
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
      ? item.boardingLocation && item.arrivalLocation && (!item.stopLocation || item.stopTime)
        ? `${esc(item.boardingLocation)}${item.stopLocation?` → ${esc(item.stopLocation)}${item.stopTime?`（預計停靠 ${esc(item.stopTime)}）`:''}`:''} → ${esc(item.arrivalLocation)}`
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
  else if (kind === 'ride') html += `<p>分別設定出發、停靠及下車位置；不需中途停靠時，停靠欄位可留空。</p>
    ${field('title','包車名稱 / 路線簡稱','text','required placeholder="例：台中到高雄演唱會包車"',editingRide?.title||'')}${field('event','演唱會 / 場次','text','required',editingRide?.event||'')}${field('boardingLocation','上車地點','text','required placeholder="例：台北車站東三門"',editingRide?.boardingLocation||editingRide?.departure||'')}${field('departureTime','出發時間','time','required',editingRide?.departureTime||'')}${field('date','出發日期','date',`min="${today}" required`,editingRide?.date||'')}${field('groupDeadline','成團截止日','date',`min="${today}" required`,editingRide?.groupDeadline||'')}${field('paymentDeadline','付款截止日','date',`min="${today}" required`,editingRide?.paymentDeadline||'')}${field('stopLocation','停靠地點（選填）','text','placeholder="例如：台中朝馬站；沒有停靠可留空" oninput="updateRideStopFields()"',editingRide?.stopLocation||'')}
    <div class="form-field ride-stop-time-field" id="ride-stop-time-field" ${editingRide?.stopLocation?'':'hidden'}><label for="stopTime">預計停靠時間</label><input id="stopTime" name="stopTime" type="time" ${editingRide?.stopLocation?'required':''} value="${esc(editingRide?.stopTime||'')}"></div>
    ${field('arrivalLocation','下車地點','text','required placeholder="例：高雄巨蛋"',editingRide?.arrivalLocation||'')}
    <div class="form-row">${field('price','每人車資（NT$）','number','min="1" required',editingRide?.price??'')}${field('minMembers','最低成團人數','number','min="2" required',editingRide?.minMembers??8)}</div>
    ${field('capacity','座位數','number','min="2" required',editingRide?.capacity??20)}${field('insuranceInfo','乘客險 / 旅平險資訊','text','placeholder="業者、保單或洽詢資訊；未確認請填待確認"',editingRide?.insuranceInfo||'待業者確認，平台尚未串接')}
    <p class="modal-note">Demo 座位分攤不是真實付款；車行、乘客險及旅平險均未實際合作或承保。</p>`;
  else if (kind === 'card') html += `${field('title','小卡名稱','text','required')}${field('artist','藝人 / 團體（可輸入關鍵字搜尋，也可自行輸入）','text','list="card-artist-options" required placeholder="例如：SEVENTEEN、五月天"')}<datalist id="card-artist-options">${CARD_ARTISTS.map(name=>`<option value="${esc(name)}"></option>`).join('')}</datalist><p class="field-hint">已整理韓國男團、女團、日團、華語團體與國際團體；找不到時可直接輸入。</p>${field('price','價格（NT$）','number','min="1" required')}${field('condition','商品狀況','text','required')}<label for="card-photo">小卡照片（必填，可一次選多張，最多 10 張）</label><input id="card-photo" type="file" accept="image/jpeg,image/png,image/webp" multiple required onchange="handleCardPhotos(this)"><div id="card-photo-preview" class="photo-preview" aria-live="polite"><span>請至少選擇一張小卡照片。</span></div>${field('evidence','商品補充資訊連結（選填）','url')}`;
  else if (kind === 'refund') html += `<p>依事先公開的成團或交易條件建立退款申請紀錄。</p>${field('orderId','訂單 / 專案編號','text','required')}${field('amount','退款金額（NT$）','number','min="1" required')}${field('reason','退款原因','text','required')}<p class="modal-note">退款只新增 Demo 紀錄，不會向支付業者提出請款。</p>`;
  else html += `<p>可提供商品照片、開箱影片或付款等交易紀錄，協助管理員依據資料處理。</p>${field('orderId','訂單 / 專案編號','text','required')}${field('reason','申訴說明','text','required')}${field('evidence','照片 / 影片 / 交易紀錄連結（選填）','url')}<p class="modal-note">請勿在公開連結放置身分證字號、地址或其他敏感資料。</p>`;
  html += `<button type="button" class="btn primary submit" onclick="submitEnhanced('${kind}'${editingRide ? `,'${esc(editingRide.id)}'` : ''})">${editingRide ? '儲存包車修改' : kind === 'dispute' ? '送出申訴' : kind === 'refund' ? '送出退款申請' : '建立 Demo 紀錄'}</button>`;
  $('#modal').showModal(); $('#modal-content').innerHTML = html;
  if (kind === 'ride') updateRideStopFields();
};

function updateRideStopFields() {
  const stop = document.querySelector('#stopLocation'), time = document.querySelector('#stopTime'), wrapper = document.querySelector('#ride-stop-time-field');
  if (!stop || !time || !wrapper) return;
  const hasStop = Boolean(stop.value.trim());
  wrapper.hidden = !hasStop;
  time.required = hasStop;
  if (!hasStop) time.value = '';
}

async function submitEnhanced(kind, rideId = '') {
  const body = Object.fromEntries([...$('#modal-content').querySelectorAll('input,select')].map(el => [el.name, el.value]));
  if (kind === 'card') {
    if (!body.title?.trim() || !body.artist?.trim() || !Number.isFinite(Number(body.price)) || Number(body.price) < 1 || !body.condition?.trim()) { toast('請填寫小卡名稱、團體、有效價格與商品狀況'); return; }
    if (!pendingCardImages.length) { toast('小卡照片為必填，請至少新增一張'); return; }
    body.imageDatas = pendingCardImages;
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
  if(!confirm(`要建立「${card.title}」的 Demo 訂單嗎？\n金額 ${money(card.price)}。此步驟不會扣款。`))return;
  try {
    const order=await api('/orders',{cardId:card.id});
    $('#modal').close();
    if(confirm(`訂單 ${order.id} 已建立。要進行 Mock 模擬付款嗎？\n不會產生真實扣款。`)){await api('/pay/'+order.id,{});toast('Mock 付款完成，沒有真實扣款。');}
    else toast('已建立待付款 Demo 訂單。');
    activeTab='orders';await load();document.querySelector('#ledger').scrollIntoView({behavior:'smooth'});
  } catch(error) { toast(error.message); }
};

async function handleCardPhotos(input) {
  const files = [...(input.files || [])];
  pendingCardImages = [];
  const preview = $('#card-photo-preview');
  if (!preview || !files.length) return;
  if (files.length > 10) { input.value = ''; preview.innerHTML = '<span>一次最多選擇 10 張照片。</span>'; toast('每張小卡最多可上傳 10 張照片'); return; }
  try {
    for (const file of files) {
      if (!['image/jpeg','image/png','image/webp'].includes(file.type)) throw Error('請選擇 JPG、PNG 或 WebP 圖片。');
      if (file.size > 10 * 1024 * 1024) throw Error('單張原始照片請小於 10 MB。');
      const localUrl=URL.createObjectURL(file);
      try {
        const image=new Image();image.src=localUrl;
        await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=reject;});
        const scale=Math.min(1,1200/Math.max(image.naturalWidth,image.naturalHeight));
        const canvas=document.createElement('canvas');
        canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
        const context=canvas.getContext('2d');context.fillStyle='#ffffff';context.fillRect(0,0,canvas.width,canvas.height);context.drawImage(image,0,0,canvas.width,canvas.height);
        let data='';
        for(const quality of [0.82,0.72,0.62,0.52,0.42]){data=canvas.toDataURL('image/jpeg',quality);if(data.length<=600000)break;}
        if(data.length>600000)throw Error('照片壓縮後仍太大，請改選較小的圖片。');
        pendingCardImages.push(data);
      } finally { URL.revokeObjectURL(localUrl); }
    }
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
    const structuredRoute=Boolean(ride.boardingLocation&&ride.arrivalLocation&&(!ride.stopLocation||ride.stopTime));
    const route=structuredRoute
      ? `<div class="ride-route-info"><div class="ride-route-point"><small>上車地點</small><b>${esc(ride.boardingLocation)}</b></div>${ride.stopLocation?`<span class="ride-route-arrow" aria-hidden="true">↓</span><div class="ride-route-point"><small>停靠地點</small><b>${esc(ride.stopLocation)}</b><small>預計停靠時間 ${esc(ride.stopTime)}</small></div>`:''}<span class="ride-route-arrow" aria-hidden="true">↓</span><div class="ride-route-point"><small>下車地點</small><b>${esc(ride.arrivalLocation)}</b></div></div>`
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
};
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
load().catch(error => toast(error.message));
