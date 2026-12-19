-- Optional Supabase/PostgreSQL schema for migrating beyond the local JSON demo store.
create table if not exists profiles (id text primary key, name text not null, email text unique, goal text, created_at timestamptz default now());
create table if not exists learning_topics (id text primary key, profile_id text not null references profiles(id) on delete cascade, folder text, subject text not null, subject_type text, chapter_order int, chapter text, topic_order int, topic text not null, learning_status text default 'not_started', progress_percent int default 0 check(progress_percent between 0 and 100), priority text, notes text, explanation text, learning_flow text, diagram_mermaid text, flashcard_1_front text, flashcard_1_back text, flashcard_2_front text, flashcard_2_back text, completion_note text, last_studied date);
create table if not exists revision_events (id uuid primary key default gen_random_uuid(), profile_id text not null references profiles(id), topic_id text references learning_topics(id), title text not null, scheduled_at timestamptz not null, status text default 'scheduled', created_at timestamptz default now());
create table if not exists practice_sessions (id uuid primary key default gen_random_uuid(), profile_id text not null references profiles(id), session_type text, score numeric, total numeric, duration_seconds int, subject text, created_at timestamptz default now());
-- Enable RLS before exposing Supabase directly to a browser. Keep service-role credentials server-side only.
alter table profiles enable row level security;
alter table learning_topics enable row level security;
alter table revision_events enable row level security;
alter table practice_sessions enable row level security;
