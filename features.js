module.exports = function addPlatformFeatures(app, { read, write, id, score }) {
  const getUser = req => req.authUser || null;
  const requireMember = (req, res, next) => {
    const u = getUser(req);
    if (!u) return res.status(401).json({ error: '請先登入 Demo 帳戶' });
    req.demoUser = u; next();
  };
  const requireAdmin = (req, res, next) => {
    const u = getUser(req);
    if (!u || u.role !== 'admin') return res.status(403).json({ error: '此操作限管理員 Demo 帳戶' });
    req.demoUser = u; next();
  };
  const list = (db, key) => db[key] || (db[key] = []);

  app.get('/api/seller-profile', requireMember, (req, res) => {
    const db=read(),member=db.users.find(item=>item.email===req.demoUser.email);
    res.json(member?.sellerProfile||{displayName:member?.name||'',avatar:'',bio:'',announcement:'',shippingInfo:'',paymentInfo:''});
  });
  app.post('/api/seller-profile', requireMember, (req, res) => {
    const db=read(),member=db.users.find(item=>item.email===req.demoUser.email);
    const displayName=String(req.body.displayName||'').trim(),bio=String(req.body.bio||'').trim(),announcement=String(req.body.announcement||'').trim(),shippingInfo=String(req.body.shippingInfo||'').trim(),paymentInfo=String(req.body.paymentInfo||'').trim();
    if(displayName.length<1||displayName.length>40||bio.length>600||announcement.length>600||shippingInfo.length>500||paymentInfo.length>500)return res.status(400).json({error:'請確認顯示名稱，並將簡介及說明控制在欄位字數內。'});
    const profile={...(member.sellerProfile||{}),displayName,bio,announcement,shippingInfo,paymentInfo};
    if(req.body.removeAvatar)profile.avatar='';
    else if(req.body.avatarData){
      const match=String(req.body.avatarData).match(/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/);
      if(!match)return res.status(400).json({error:'頭像請使用 JPG、PNG 或 WebP 圖片。'});
      const bytes=Buffer.from(match[2],'base64');
      const valid=match[1]==='jpeg'?bytes[0]===0xff&&bytes[1]===0xd8&&bytes[2]===0xff:match[1]==='png'?bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP';
      if(!valid||!bytes.length||bytes.length>350*1024)return res.status(400).json({error:'頭像格式無效，且壓縮後需小於 350 KB。'});
      profile.avatar=req.body.avatarData;
    }
    member.sellerProfile=profile;write(db);res.json(profile);
  });

  // Give the starter listings explicit case-study conditions and ledger fields.
  const seed = read(); let seeded = false;
  (seed.users || []).forEach(u => { if (!u.createdAt) { u.createdAt = new Date().toISOString(); seeded = true; } });
  (seed.groups || []).forEach((g, i) => {
    if (g.targetAmount) return;
    Object.assign(g, { minMembers: i ? 5 : 10, targetAmount: i ? 1800 : 7200, contribution: i ? 450 : 900,
      paymentDeadline: i ? '2026-12-03' : '2026-12-15', currency: 'TWD', paidAmount: 0, fulfillment: '周邊商品',
      refundRule: '截止日未達最低成團人數與目標金額，依規則建立全額 Demo 退款紀錄' }); seeded = true;
  });
  (seed.rides || []).forEach((r, i) => {
    if (r.minMembers) return;
    Object.assign(r, { minMembers: i ? 6 : 12, paymentDeadline: i ? '2026-12-03' : '2026-12-15',
      insuranceInfo: '待業者確認；平台未合作、未核保、未承保' }); seeded = true;
  });
  (seed.cards || []).forEach((c, i) => {
    if (c.demoTrustScore) return;
    Object.assign(c, { demoTrustScore: [95, 91, 88][i % 3], demoRating: [4.9, 4.8, 4.7][i % 3],
      demoKyc: '模擬驗證標記（非真實 KYC）' }); seeded = true;
  });
  if (!seed.ledgerEntries) { seed.ledgerEntries = []; seeded = true; }
  if (seeded) write(seed);

  // New workflow endpoints. Every financial-like state below is only a local Demo record.
  app.post('/api/verify-demo', requireMember, (req, res) => {
    const db = read(), u = db.users.find(x => x.email === req.demoUser.email);
    u.kyc = 'Demo 驗證完成（未驗證真實身分）';
    u.kycDemoAt = new Date().toISOString(); write(db);
    res.json({ status: u.kyc });
  });

  app.post('/api/groups/:id/contribute', requireMember, (req, res) => {
    const db = read(), group = list(db, 'groups').find(x => x.id === req.params.id);
    if (!group) return res.status(404).json({ error: '找不到揪團' });
    if (['條件未達（Demo 已退款）', '履約完成'].includes(group.status)) return res.status(409).json({ error: '此團已結束' });
    const amount = Number(req.body.amount !== undefined ? req.body.amount : group.contribution || 0);
    if (!Number.isFinite(amount) || amount < 1) return res.status(400).json({ error: '請輸入有效的分攤金額' });
    if (group.targetAmount && Number(group.paidAmount || 0) + amount > Number(group.targetAmount)) return res.status(409).json({ error: `本團尚差 NT$ ${Math.max(0, Number(group.targetAmount) - Number(group.paidAmount || 0)).toLocaleString()}，請調整分攤金額` });
    group.contributions = group.contributions || [];
    let payment = group.contributions.find(x => x.email === req.demoUser.email);
    if (payment) return res.status(409).json({ error: '你已加入此團；每位會員 Demo 僅記一筆分攤' });
    payment = { id: id('GP'), email: req.demoUser.email, name: req.demoUser.name, amount, currency: group.currency || 'TWD',
      status: 'Mock 已付款（無真實扣款）', createdAt: new Date().toISOString() };
    group.contributions.push(payment); group.joined = Math.max(group.joined || 0, 0) + 1;
    group.paidAmount = group.contributions.reduce((n, p) => n + (p.status.startsWith('Mock 已付款') ? p.amount : 0), 0);
    const minMembers = Number(group.minMembers || 2), targetAmount = Number(group.targetAmount || 0);
    if (group.joined >= minMembers && (!targetAmount || group.paidAmount >= targetAmount)) group.status = '達標，等待團主履約（Demo）';
    list(db, 'ledgerEntries').unshift({ id: id('LED'), projectId: group.id, project: group.title,
      type: '團員分攤（Mock）', amount, currency: group.currency || 'TWD', member: req.demoUser.email, note: 'Demo 帳務紀錄；非信託或實際收款', createdAt: payment.createdAt });
    write(db); res.json({ group, payment });
  });

  app.post('/api/groups/:id/delete', requireMember, (req, res) => {
    const db = read(), group = list(db, 'groups').find(x => x.id === req.params.id);
    if (!group) return res.status(404).json({ error: '找不到揪團' });
    if (req.demoUser.role !== 'admin' && group.email !== req.demoUser.email && group.hostEmail !== req.demoUser.email) {
      return res.status(403).json({ error: '只有揪團發起人可以取消此團' });
    }
    if (group.archived) return res.status(409).json({ error: '此揪團已取消' });
    const payments = (group.contributions || []).filter(x => x.status.startsWith('Mock 已付款'));
    for (const payment of payments) {
      payment.status = '發起人取消，Demo 退款已記錄';
      list(db, 'refunds').unshift({ id: id('RF'), orderId: group.id, email: payment.email, amount: payment.amount,
        reason: '揪團發起人取消，依平台 Demo 流程建立退款紀錄', status: 'Demo 已記錄退款（未執行真實退款）', createdAt: new Date().toISOString() });
      list(db, 'ledgerEntries').unshift({ id: id('LED'), projectId: group.id, project: group.title, type: '取消揪團退款（Mock）',
        amount: -Number(payment.amount || 0), currency: payment.currency || group.currency || 'TWD', member: payment.email,
        note: '發起人取消；Demo 退款紀錄，沒有真實金流', createdAt: new Date().toISOString() });
    }
    group.archived = true; group.cancelledAt = new Date().toISOString(); group.cancelledBy = req.demoUser.email;
    group.status = payments.length ? '已取消（Demo 退款紀錄）' : '已取消';
    write(db); res.json({ id: group.id, status: group.status, refundRecords: payments.length });
  });

  app.post('/api/rides/:id/reserve', requireMember, (req, res) => {
    const db = read(), ride = list(db, 'rides').find(x => x.id === req.params.id);
    if (!ride) return res.status(404).json({ error: '找不到共乘' });
    if (!['招募中', '最低人數已達（Demo）'].includes(ride.status)) return res.status(409).json({ error: '此共乘已停止招募' });
    ride.reservations = ride.reservations || [];
    if (ride.reservations.some(x => x.email === req.demoUser.email)) return res.status(409).json({ error: '你已保留座位' });
    if ((ride.joined || 0) >= Number(ride.capacity || 99)) return res.status(409).json({ error: '座位已滿' });
    const record = { id: id('RSV'), email: req.demoUser.email, name: req.demoUser.name, amount: Number(ride.price || 0),
      status: 'Mock 已付款（無真實扣款）', createdAt: new Date().toISOString() };
    ride.reservations.push(record); ride.joined = (ride.joined || 0) + 1;
    ride.paidAmount = (ride.paidAmount || 0) + record.amount;
    if (ride.joined >= Number(ride.minMembers || 2)) ride.status = '最低人數已達（Demo）';
    list(db, 'ledgerEntries').unshift({ id: id('LED'), projectId: ride.id, project: ride.title, type: '共乘車資（Mock）',
      amount: record.amount, member: req.demoUser.email, note: 'Demo 帳務紀錄；業者與保險尚未串接', createdAt: record.createdAt });
    write(db); res.json({ ride, reservation: record });
  });

  app.post('/api/orders/:id/ship', requireMember, (req, res) => {
    const db=read(),order=list(db,'orders').find(item=>item.id===req.params.id);
    const seller=order&&(order.sellerEmail===req.demoUser.email||(!order.sellerEmail&&order.seller===req.demoUser.name));
    if(!order||!seller)return res.status(404).json({error:'找不到你可管理的訂單'});
    if(!String(order.status||'').includes('已付款'))return res.status(409).json({error:'只有已完成 Mock 付款的訂單可以標記出貨。'});
    order.status='待收貨';order.shippedAt=new Date().toISOString();write(db);res.json(order);
  });

  app.post('/api/orders/:id/complete', requireMember, (req, res) => {
    const db = read(), order = list(db, 'orders').find(x => x.id === req.params.id);
    if (!order || order.buyer !== req.demoUser.email) return res.status(404).json({ error: '找不到你的訂單' });
    if (!String(order.status).includes('\u5df2\u4ed8\u6b3e') && !String(order.status).includes('\u5f85\u6536\u8ca8')) return res.status(409).json({ error: '\u8a02\u55ae\u5c1a\u672a\u4ed8\u6b3e\u6216\u51fa\u8ca8\uff0c\u7121\u6cd5\u78ba\u8a8d\u5b8c\u6210\u3002' });
    order.status = '交易完成（Demo）'; order.completedAt = new Date().toISOString();
    const buyer = db.users.find(x => x.email === req.demoUser.email); buyer.credit.completion = Math.min(100, (Number(buyer.credit.completion || 0) + 100) / 2); buyer.credit.punctual = Math.min(100, (Number(buyer.credit.punctual || 0) + 100) / 2);
    write(db); res.json(order);
  });

  app.post('/api/orders/:id/review', requireMember, (req, res) => {
    const db = read(), order = list(db, 'orders').find(x => x.id === req.params.id);
    if (!order || order.buyer !== req.demoUser.email) return res.status(404).json({ error: '找不到你的訂單' });
    if (!String(order.status).includes('完成')) return res.status(409).json({ error: '請先確認完成交易' });
    if (order.reviewed) return res.status(409).json({ error: '此訂單已提交評價' });
    const rating = Math.max(1, Math.min(5, Number(req.body.rating || 5)));
    list(db, 'reviews').unshift({ id: id('REV'), orderId: order.id, from: req.demoUser.email, to: order.seller, toEmail: order.sellerEmail || '', rating, note: req.body.note || '', createdAt: new Date().toISOString() });
    const seller = db.users.find(x => x.email === order.sellerEmail) || db.users.find(x => x.name === order.seller);
    if (seller) seller.credit.review = Math.round((Number(seller.credit.review || 80) + rating * 20) / 2);
    order.reviewed = true; write(db); res.json({ order, rating });
  });

  app.post('/api/groups/:id/advance', requireAdmin, (req, res) => {
    const db = read(), group = list(db, 'groups').find(x => x.id === req.params.id);
    if (!group) return res.status(404).json({ error: '找不到專案' });
    if (!String(group.status).startsWith('達標') && !String(group.status).startsWith('履約進度')) return res.status(409).json({ error: '先達成成團門檻，才可更新履約階段' });
    const phases = ['訂購確認', '海外／供應商運送', '國內出貨', '履約完成'];
    group.milestone = Math.min(Number(group.milestone || 0) + 1, phases.length);
    const phase = phases[group.milestone - 1];
    group.status = phase === '履約完成' ? '履約完成' : `履約進度：${phase}`;
    group.milestoneHistory = group.milestoneHistory || [];
    const percentages = [0.3, 0.3, 0.3, 0.1];
    const entry = { id: id('LED'), projectId: group.id, project: group.title, type: `階段履約紀錄：${phase}`,
      amount: Math.round(Number(group.paidAmount || 0) * percentages[group.milestone - 1]),
      note: '模擬分階段撥款紀錄；沒有實際撥款或信託款項', createdAt: new Date().toISOString() };
    group.milestoneHistory.push({ phase, at: entry.createdAt }); list(db, 'ledgerEntries').unshift(entry);
    write(db); res.json({ group, entry });
  });

  app.post('/api/admin/resolve/:type/:id', requireAdmin, (req, res) => {
    const db = read(), key = req.params.type === 'refunds' ? 'refunds' : 'disputes';
    const item = list(db, key).find(x => x.id === req.params.id);
    if (!item) return res.status(404).json({ error: '找不到案件' });
    item.status = req.body.status || '已處理（Demo）'; item.resolvedAt = new Date().toISOString();
    item.adminNote = req.body.note || '管理員已檢視 Demo 紀錄'; write(db); res.json(item);
  });

  app.post('/api/admin/verify/:id', requireAdmin, (req, res) => {
    const db = read(), u = db.users.find(x => x.id === req.params.id);
    if (!u) return res.status(404).json({ error: '找不到會員' });
    u.kyc = '管理員 Demo 審核完成（非真實 KYC）'; u.kycDemoAt = new Date().toISOString(); write(db); res.json({ status: u.kyc });
  });

  app.get('/api/admin/metrics', requireAdmin, (req, res) => {
    const db = read(), now = Date.now(), done = db.orders.filter(x => String(x.status).includes('完成')).length;
    const openGroups = db.groups.filter(x => !String(x.status).includes('完成') && !String(x.status).includes('退款')).length;
    const mockVolume = [...(db.orders || []), ...(db.groupPayments || [])].reduce((n, x) => n + Number(x.amount || 0), 0)
      + (db.groups || []).reduce((n, x) => n + Number(x.paidAmount || 0), 0) + (db.rides || []).reduce((n, x) => n + Number(x.paidAmount || 0), 0);
    const activeMembers = db.users.filter(x => x.lastActiveAt && now - new Date(x.lastActiveAt).getTime() < 30*86400000).length;
    const matureUsers = db.users.filter(x => x.createdAt && now - new Date(x.createdAt).getTime() >= 30*86400000);
    const retention30d = matureUsers.length ? Math.round(matureUsers.filter(x=>x.lastActiveAt&&now-new Date(x.lastActiveAt).getTime()<30*86400000).length*100/matureUsers.length) : null;
    res.json({ members: db.users.length, activeMembers, retention30d, activeGroups: openGroups, successfulGroups: db.groups.filter(x => String(x.status).startsWith('達標') || String(x.status).includes('履約')).length,
      completionRate: db.orders.length ? Math.round(done * 100 / db.orders.length) : 0, disputesOpen: db.disputes.filter(x => !String(x.status).includes('已處理')).length,
      refundsOpen: db.refunds.filter(x => !String(x.status).includes('已處理')).length, mockVolume, measuredAt: new Date(now).toISOString(),
      revenueStreams: ['揪團服務費（規劃）', '進階會員訂閱（Demo）', '支付合作分潤（規劃）', '商家合作與品牌曝光（規劃）'],
      partners: [{ name: '數位支付／信託業者', scope: '付款驗證、專案款項區隔、退款流程', status: '合作規劃，尚未串接' },
        { name: '周邊與專輯商家', scope: '商品資訊、團購折扣與導購', status: '合作規劃' },
        { name: '交通與旅宿業者', scope: '演唱會接駁、包車、住宿及乘客險資訊', status: '合作規劃，保險未承保' },
        { name: '粉絲社群', scope: '揪團資訊分享與會員導流', status: '合作規劃' }] });
  });
};
