'use strict';
function validateBank(bank) {
  if (!bank || typeof bank.version !== 'string' || !/^\d+\.\d+\.\d+$/.test(bank.version))
    throw Error('題庫 version 應為三段數字，例如 1.0.0');
  if (!bank.sources || typeof bank.sources !== 'object' || Array.isArray(bank.sources))
    throw Error('找不到來源表 sources');
  return checkBank(bank.questions,bank.sources);
}
function checkBank(cards, sources) {
  const ids = new Set(), counts = new Map();
  if (!Array.isArray(cards)) throw Error('找不到 QUESTIONS 題庫');
  cards.forEach((card, i) => {
    const fail = msg => { throw Error(((typeof card?.id==='string' && card.id) || '第 ' + (i+1) + ' 筆') + '　' + msg) };
    for (const key of ['id','topic','type','question','left','right','answer','why','source'])
      if (typeof card?.[key] !== 'string' || !card[key].trim()) fail('缺少文字欄位 ' + key);
    if (card.id.trim() !== card.id || card.topic.trim() !== card.topic) fail('題號或主題前後有空白');
    if (ids.has(card.id)) fail('題號重複');
    if (card.law !== undefined && (typeof card.law !== 'string' || !card.law.trim())) fail('law 需為非空白的審定說明');
    ids.add(card.id);
    counts.set(card.topic, (counts.get(card.topic)||0)+1);
    if (!['L','R'].includes(card.answer)) fail('answer 須為 L 或 R');
    if (!['ox','choice'].includes(card.type) || card.left.trim() === card.right.trim()) fail('題型或選項錯誤');
    if (card.type === 'ox' && (card.left !== '○' || card.right !== '×')) fail('是非題須左 ○ 右 ×');
    const src = sources?.[card.source];
    if (typeof src?.url !== 'string' || typeof src?.name !== 'string' || !src.name.trim() || !/^https:\/\/\S+$/.test(src.url)) fail('來源名稱或網址錯誤');
    const slots = card.missingSlots === undefined ? [] : card.missingSlots;
    if (!Array.isArray(slots)) fail('missingSlots 須為陣列');
    let previous = -1;
    for (const slot of slots) {
      const {at} = slot || {};
      const target = [...card.question][at];
      if (!Number.isInteger(at) || at <= previous || !target || !target.trim()) fail('missingSlots.at 須依序指向題目中的字');
      // Legacy choices are accepted but never used to spawn coins.
      previous = at;
    }
  });
  if (counts.size < 3) throw Error('綜合挑戰需至少三個主題');
  for (const [name,n] of counts) if (n<5) throw Error(name+' 只有 '+n+' 題，至少需 5 題');
  return [...counts.keys()];
}
