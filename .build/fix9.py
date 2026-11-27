p='/home/user/.build/feat3.js'
s=open(p,encoding='utf-8').read()
add = """function waStatementHref(name) {
  const docs = scopeDocs({}).filter(d => d.counterparty.name === name && !d.paid);
  const cid = S.companyId === 'all' ? (docs[0] ? docs[0].company_id : 'c1') : S.companyId;
  const c = co(cid) || { name: '—', nipt: '' };
  const tot = docs.reduce((t, d) => t + d.total, 0);
  const L = [`Përshëndetje, ${name}!`, `Përmbledhje e faturave të paarkëtuara (${docs.length}):`];
  docs.slice(0, 8).forEach(d => L.push(`· ${d.inv_num} · ${d.date} · ${fmt(d.total)}${d.pay_deadline ? ' · afati ' + d.pay_deadline + (d.pay_deadline < TODAY ? ' (VONË)' : '') : ''}`));
  if (docs.length > 8) L.push(`· +${docs.length - 8} të tjera`);
  L.push(`Totali: ${fmt(tot)}`);
  const iban = (S.iban || {})[cid]; if (iban) L.push(`Pagesa në ${iban}`);
  L.push(`${c.name}${c.nipt ? ' · NIPT ' + c.nipt : ''}`);
  return `https://wa.me/${waPhone(name) || ''}?text=${encodeURIComponent(L.filter(x => x !== '').join('\\n'))}`;
}
"""
open(p,'w',encoding='utf-8').write(s.rstrip('\n')+'\n'+add)
print('feat3.js: waStatementHref shtuar')
