function waLink(doc, label) {
  const sent = (S.waSent || {})[doc.id];
  return `<button class="btn sm primary" title="Merr faturën fiskale nga easyPos (Self Care) dhe jepe për WhatsApp — skedari nuk vizatohet këtu kur easyPos e ka dokumentin" onclick="waSendDoc('${doc.id}',event)">📲 ${label || 'WhatsApp'}</button><a class="btn sm ghost" target="_blank" rel="noopener" title="Pa dokument, vetëm mesazhi" href="${waHref(doc)}" onclick="waMark('${doc.id}','${waEsc(doc.counterparty.name)}')">✉️ Vetëm tekst</a>${sent ? `<span class="mini muted">hapur ${sent}</span>` : ''}`;
}
