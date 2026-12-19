-- Linhas de cada tabela, contadas uma a uma (count exato, não a estimativa do pg_class).
-- Uso: psql -X -A -F ' ' -t -f contar-linhas.sql   (saída "esquema.tabela linhas", ordenada)
select
    format('%I.%I', table_schema, table_name) as tabela,
    (xpath('/row/total/text()',
        query_to_xml(format('select count(*) as total from %I.%I', table_schema, table_name), false, true, '')
    ))[1]::text::bigint as linhas
from information_schema.tables
where table_type = 'BASE TABLE'
    and table_schema not in ('pg_catalog', 'information_schema')
order by 1;
