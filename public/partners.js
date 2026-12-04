// 編輯此清單即可更新廣告。最多四則；圖片可用 /partners/xxx.jpg 或 HTTPS 圖片網址。
// 範例：{ name:'品牌名稱', description:'簡短品牌介紹', image:'/partners/brand.jpg', href:'https://brand.example' }
const PARTNER_ADS = [];
const PARTNER_AD_LIMIT = 4;
let partnerSlideIndex = 0;
let partnerTouchStartX = 0;

function partnerEscape(value='') {
  return String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
}
function partnerExternalUrl(value) {
  try { const url=new URL(String(value||'')); return ['http:','https:'].includes(url.protocol)?url.href:''; }
  catch { return ''; }
}
function partnerImageUrl(value) {
  const image=String(value||'').trim();
  if(/^https:\/\//i.test(image)||/^\/(?!\/)/.test(image))return image;
  return '';
}
function renderPartnerAds() {
  const root=document.querySelector('#partner-ads'); if(!root)return;
  const ads=PARTNER_ADS.filter(ad=>ad&&ad.name).slice(0,PARTNER_AD_LIMIT);
  if(partnerSlideIndex>=ads.length)partnerSlideIndex=Math.max(0,ads.length-1);
  if(!ads.length) {
    root.innerHTML=`<div class="partner-carousel partner-empty-carousel"><button type="button" class="partner-arrow" aria-label="上一則合作廣告" disabled>‹</button><div class="partner-viewport"><div class="partner-empty-state"><span class="partner-sparkle">✦</span><div><span class="partner-kicker">PARTNER WITH US</span><h3>歡迎洽談異業合作</h3><p>合作品牌圖片、簡介與外部連結，可直接新增至首頁輪播設定。</p><small>預留 ${PARTNER_AD_LIMIT} 個合作展示位置</small></div><span class="partner-heart">♡</span></div></div><button type="button" class="partner-arrow" aria-label="下一則合作廣告" disabled>›</button></div><div class="partner-dots" aria-label="目前沒有合作廣告"><span class="partner-dot active"></span></div>`;
    return;
  }
  const ad=ads[partnerSlideIndex],name=partnerEscape(ad.name),description=partnerEscape(ad.description||''),image=partnerImageUrl(ad.image),href=partnerExternalUrl(ad.href);
  const art=image?`<img src="${partnerEscape(image)}" alt="${name} 合作品牌圖片" loading="lazy">`:`<div class="partner-art-placeholder"><span>✦</span><b>${name}</b></div>`;
  const linkedArt=href?`<a class="partner-image-link" href="${partnerEscape(href)}" target="_blank" rel="noopener noreferrer" aria-label="前往 ${name} 官方網站">${art}</a>`:art;
  const action=href?`<a class="partner-link" href="${partnerEscape(href)}" target="_blank" rel="noopener noreferrer">前往品牌網站 <span>↗</span></a>`:'';
  root.innerHTML=`<div class="partner-carousel"><button type="button" class="partner-arrow" aria-label="上一則合作廣告" onclick="changePartnerSlide(-1)" ${ads.length<2?'disabled':''}>‹</button><div class="partner-viewport" id="partner-viewport" role="region" aria-roledescription="輪播" aria-label="異業合作品牌"><article class="partner-slide" aria-live="polite">${linkedArt}<div class="partner-copy"><span class="tag">合作夥伴 ${partnerSlideIndex+1} / ${ads.length}</span><h3>${name}</h3><p>${description}</p>${action}</div></article></div><button type="button" class="partner-arrow" aria-label="下一則合作廣告" onclick="changePartnerSlide(1)" ${ads.length<2?'disabled':''}>›</button></div><div class="partner-dots" aria-label="選擇合作品牌">${ads.map((item,index)=>`<button type="button" class="partner-dot${index===partnerSlideIndex?' active':''}" aria-label="第 ${index+1} 則：${partnerEscape(item.name)}" aria-current="${index===partnerSlideIndex?'true':'false'}" onclick="showPartnerSlide(${index})"></button>`).join('')}</div>`;
  const viewport=document.querySelector('#partner-viewport');
  if(viewport){
    viewport.addEventListener('touchstart',event=>{partnerTouchStartX=event.changedTouches[0].clientX;},{passive:true});
    viewport.addEventListener('touchend',event=>{const delta=event.changedTouches[0].clientX-partnerTouchStartX;if(Math.abs(delta)>45)changePartnerSlide(delta<0?1:-1);},{passive:true});
  }
}
function showPartnerSlide(index) { partnerSlideIndex=index;renderPartnerAds(); }
function changePartnerSlide(offset) {
  const count=PARTNER_ADS.filter(ad=>ad&&ad.name).slice(0,PARTNER_AD_LIMIT).length;
  if(count<2)return;
  partnerSlideIndex=(partnerSlideIndex+offset+count)%count;
  renderPartnerAds();
}
renderPartnerAds();
