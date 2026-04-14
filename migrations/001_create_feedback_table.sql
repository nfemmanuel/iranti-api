-- Iranti feedback table
-- Run this in your Supabase SQL editor (Database > SQL Editor > New query)

create table if not exists feedback (
    id            bigserial primary key,
    feedback_id   text        not null unique,
    rating        smallint    not null check (rating between 1 and 5),
    comment       text,
    type          text        not null check (type in ('bug','praise','suggestion','general')),
    version       text        not null default 'unknown',
    os            text        not null default 'unknown',
    arch          text        not null default 'unknown',
    node_version  text        not null default 'unknown',
    session_count integer,
    fact_count    integer,
    instance_id   text        not null,
    milestone_context text,
    submitted_at  timestamptz not null,
    received_at   timestamptz not null default now()
);

-- Index for querying by time and type (most common access patterns)
create index if not exists feedback_received_at_idx on feedback (received_at desc);
create index if not exists feedback_type_idx        on feedback (type);
create index if not exists feedback_rating_idx      on feedback (rating);

-- Row-level security: service key bypasses; anon key gets nothing
alter table feedback enable row level security;

-- No public read/write — only the service key (used by the API) can insert
-- No RLS policy needed for service key (it bypasses RLS by default)
