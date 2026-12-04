(() => {
  let pendingCardId='',activeChatId='',activeConversation=null,chatList=[],pollTimer=null,pollBusy=false;
  const dialog=()=>document.querySelector('#modal');
  const shell=()=>document.querySelector('#modal .modal-shell');
  const chatEscape=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const formatTime=value=>value?new Date(value).toLocaleString('zh-TW',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}):'';
  const firstPhoto=product=>(product?.imageUrls||[])[0]||'';
  const photoMarkup=(product,extra='')=>firstPhoto(product)?`<img class="${extra}" src="${chatEscape(firstPhoto(product))}" alt="${chatEscape(product.title)} 商品照片">`:`<span class="chat-product-placeholder ${extra}">✦</span>`;

  function ensureChatDialog(){shell()?.classList.add('chat-shell');if(!dialog()?.open)dialog()?.showModal();}
  function stopPolling(){if(pollTimer){clearInterval(pollTimer);pollTimer=null;}pollBusy=false;}
  function emptyPane(){return '<div class="chat-empty"><span>✉</span><b>選擇一個商品對話</b><small>你的訊息只會顯示給該商品的買家與賣家。</small></div>';}
  function renderCenter(){
    const unread=chatList.reduce((sum,item)=>sum+Number(item.unreadCount||0),0);
    $('#modal-content').innerHTML=`<div class="chat-center" id="chat-center"><aside class="chat-list-pane"><div class="chat-list-head"><div><span class="eyebrow">STAR CHAT</span><h2>我的聊聊</h2></div>${unread?`<span class="chat-total-unread">${unread} 則未讀</span>`:''}</div><p class="chat-list-note">每件小卡各自保留一個對話</p><div class="chat-list-items" id="chat-list-items">${renderChatList()}</div></aside><section class="chat-pane" id="chat-pane">${activeConversation?renderConversation(activeConversation):emptyPane()}</section></div>`;
  }
  function renderChatList(){
    if(!chatList.length)return '<div class="chat-list-empty">還沒有聊聊紀錄。<br>到小卡商品預覽按「跟賣家聊聊」即可開始。</div>';
    return chatList.map(item=>`<button type="button" class="chat-list-item${item.id===activeChatId?' active':''}" onclick="openChatConversation('${chatEscape(item.id)}')">${photoMarkup(item.product,'chat-list-photo')}<span class="chat-list-copy"><b>${chatEscape(item.otherName)}</b><strong>${chatEscape(item.product?.title||'小卡商品')}</strong><small>${chatEscape(item.lastMessage||'對話已建立')} · ${formatTime(item.lastMessageAt)}</small></span>${item.unreadCount?`<span class="chat-unread">${Number(item.unreadCount)>99?'99+':Number(item.unreadCount)}</span>`:''}</button>`).join('');
  }
  function renderConversation(conversation){
    const product=conversation.product||{};
    return `<div class="chat-conversation"><header class="chat-product-head"><button type="button" class="chat-back" onclick="backToChatList()">‹ <span>聊聊列表</span></button>${photoMarkup(product,'chat-head-photo')}<div class="chat-product-copy"><small>正在洽詢商品</small><b>${chatEscape(product.title||'小卡')}</b><span>NT$ ${Number(product.price||0).toLocaleString()}</span></div></header><div class="chat-partner-name">\u8207 ${chatEscape(conversation.otherName)}${conversation.viewerIsBuyer&&conversation.sellerId?`<button type="button" class="chat-seller-link" onclick="openSellerPage('${chatEscape(conversation.sellerId)}')">\u67e5\u770b\u8ce3\u5bb6\u4e3b\u9801 -&gt;</button>`:''}</div><div class="chat-messages" id="chat-messages" aria-live="polite">${renderMessages(conversation.messages||[])}</div><div class="chat-composer"><textarea id="chat-message-input" maxlength="2000" rows="2" placeholder="輸入訊息，最多 2000 字" onkeydown="if(event.key==='Enter'&&!event.shiftKey){event.preventDefault();sendChatMessage()}"></textarea><button type="button" class="btn primary" onclick="sendChatMessage()">傳送</button></div><small class="chat-demo-note">站內訊息會儲存在平台；請勿傳送密碼、驗證碼或付款資料。</small></div>`;
  }
  function renderMessages(messages){
    if(!messages.length)return '<div class="chat-first-note">可以詢問商品狀況、照片細節或寄送方式 ✦</div>';
    return messages.map(message=>`<div class="chat-message-row${message.isMine?' mine':''}"><span class="chat-message-sender">${message.isMine?'我':chatEscape(message.senderName)}</span><div class="chat-bubble">${chatEscape(message.text)}</div><time>${formatTime(message.createdAt)}</time></div>`).join('');
  }
  function renderMessagesOnly(messages){
    const area=document.querySelector('#chat-messages');if(!area)return;
    const nearBottom=area.scrollHeight-area.scrollTop-area.clientHeight<70;
    area.innerHTML=renderMessages(messages);
    if(nearBottom)area.scrollTop=area.scrollHeight;
  }
  function renderListOnly(){const area=document.querySelector('#chat-list-items');if(area)area.innerHTML=renderChatList();const head=document.querySelector('.chat-total-unread'),unread=chatList.reduce((sum,item)=>sum+Number(item.unreadCount||0),0),container=document.querySelector('.chat-list-head');if(container){if(unread){if(head)head.textContent=`${unread} 則未讀`;else container.insertAdjacentHTML('beforeend',`<span class="chat-total-unread">${unread} 則未讀</span>`);}else head?.remove();}}

  async function fetchChatList(){const result=await api('/chats');chatList=result.conversations||[];renderListOnly();}
  async function refreshChatCenter(){
    if(pollBusy||!dialog()?.open||!shell()?.classList.contains('chat-shell')||!user)return;
    pollBusy=true;
    try {
      if(activeChatId){activeConversation=await api(`/chats/${encodeURIComponent(activeChatId)}`);renderMessagesOnly(activeConversation.messages||[]);}
      await fetchChatList();
    } catch(error){stopPolling();if(dialog()?.open&&shell()?.classList.contains('chat-shell'))toast(error.message||'聊聊暫時無法更新');}
    finally{pollBusy=false;}
  }
  function beginPolling(){stopPolling();pollTimer=setInterval(refreshChatCenter,4000);}

  window.openChats=async function(selectId=''){
    if(!user){openAuth();toast('登入後即可使用我的聊聊');return;}
    stopPolling();activeChatId='';activeConversation=null;
    try{const result=await api('/chats');chatList=result.conversations||[];ensureChatDialog();renderCenter();if(selectId)await window.openChatConversation(selectId);beginPolling();}
    catch(error){toast(error.message||'無法載入聊聊');}
  };
  window.startCardChat=async function(cardId){
    if(!user){pendingCardId=cardId;dialog()?.close();openAuth();toast('登入後即可向賣家傳送訊息');return;}
    try{const result=await api('/chats/open',{cardId});await window.openChats(result.id);}
    catch(error){toast(error.message||'無法開啟商品對話');}
  };
  window.openChatConversation=async function(id){
    activeChatId=id;activeConversation=null;
    const center=document.querySelector('#chat-center');center?.classList.add('mobile-chat-open');
    const pane=document.querySelector('#chat-pane');if(pane)pane.innerHTML='<div class="chat-loading">載入對話中…</div>';
    try{activeConversation=await api(`/chats/${encodeURIComponent(id)}`);renderCenter();document.querySelector('#chat-center')?.classList.add('mobile-chat-open');const area=document.querySelector('#chat-messages');if(area)area.scrollTop=area.scrollHeight;await fetchChatList();}
    catch(error){activeChatId='';toast(error.message||'找不到此對話');}
  };
  window.backToChatList=function(){document.querySelector('#chat-center')?.classList.remove('mobile-chat-open');};
  window.sendChatMessage=async function(){
    const input=document.querySelector('#chat-message-input'),text=String(input?.value||'').trim();
    if(!activeChatId||!text)return;
    const button=document.querySelector('.chat-composer .btn');if(button)button.disabled=true;
    try{await api(`/chats/${encodeURIComponent(activeChatId)}/messages`,{text});if(input)input.value='';activeConversation=await api(`/chats/${encodeURIComponent(activeChatId)}`);renderMessagesOnly(activeConversation.messages||[]);await fetchChatList();}
    catch(error){toast(error.message||'訊息傳送失敗');}
    finally{if(button)button.disabled=false;input?.focus();}
  };

  const originalAuth=window.auth;
  window.auth=async function(mode){
    await originalAuth(mode);
    if(user&&pendingCardId){const cardId=pendingCardId;pendingCardId='';await window.startCardChat(cardId);}
  };
  dialog()?.addEventListener('close',()=>{stopPolling();activeChatId='';activeConversation=null;shell()?.classList.remove('chat-shell');});
})();
