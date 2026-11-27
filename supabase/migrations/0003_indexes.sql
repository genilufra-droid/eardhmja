-- 0003 · Indeksit për shtegjet reale të raporteve (grupim + filtrat)

create index on stock_movements (warehouse_id, article_id, occurred_on);

create index on articles (company_id, category);

create index on articles (barcode) where barcode is not null;

create index on stock_batches (warehouse_id, expiry);

create index on production_orders (company_id, produced_on);

create index on production_orders (output_article_id);

create index on campaigns (company_id, start_date);

create index on wa_messages (company_id, sent_at desc);

create index on wa_messages (document_id) where document_id is not null;

create index on export_log (company_id, made_at desc);
