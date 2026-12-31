-- A company that sends checks. `charges` remembers what its own charge names mean: {"printed name": {"kind","code"}}.
create table payer (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  name text not null,
  address text not null default '',
  owner_no text not null default '',
  charges text not null default '{}',
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index payer_workspace on payer (workspace_id, name);

-- A lease or production file. `state` is the two letters of the state it is in.
create table state_lease (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  source text not null check (source in ('file', 'typed')),
  code text not null default '',
  name text not null,
  api text not null default '',
  field text not null default '',
  operator text not null default '',
  county text not null default '',
  legal text not null default '',
  file_name text not null default '',
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index state_lease_workspace on state_lease (workspace_id, created_at);
create table state_figure (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  state_lease_id text not null references state_lease(id) on delete cascade,
  month text not null,
  product text not null check (product in ('oil', 'gas')),
  volume real not null
);
create unique index state_figure_one on state_figure (state_lease_id, month, product);
create index state_figure_workspace on state_figure (workspace_id);

create table lease (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  name text not null,
  number text not null default '',
  county text not null default '',
  state text not null default 'KS',
  legal text not null default '',
  -- What the owner's own lease says about deductions, in its own words.
  clause text not null default '',
  state_lease_id text references state_lease(id) on delete set null,
  confirmed_by text,
  confirmed_at text,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index lease_workspace on lease (workspace_id, name);

-- What each payer calls each lease, so the next statement needs no answer.
create table lease_name (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  payer_id text not null references payer(id) on delete cascade,
  lease_id text not null references lease(id) on delete cascade,
  printed text not null
);
create unique index lease_name_one on lease_name (payer_id, printed);
create index lease_name_workspace on lease_name (workspace_id);

create table statement (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  payer_id text references payer(id) on delete cascade,
  state text not null check (state in ('draft', 'checked')),
  how text not null check (how in ('text', 'picture', 'table', 'typed')),
  file_id text,
  file_name text not null default '',
  file_hash text not null default '',
  check_no text not null default '',
  check_date text not null default '',
  total real,
  other text not null default '[]',
  -- What the app read, before anybody corrected it.
  reading text not null default '{}',
  pages text not null default '[]',
  checked_by text,
  checked_at text,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index statement_workspace on statement (workspace_id, check_date);

create table sale (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  statement_id text not null references statement(id) on delete cascade,
  lease_id text not null references lease(id),
  position integer not null,
  printed text not null default '',
  month text not null,
  product text not null check (product in ('oil', 'gas', 'ngl', 'other')),
  volume real, price real, gross real, decimal real, owner_gross real, owner_net real,
  charges text not null default '[]',
  sums text not null default '{}',
  place text
);
create index sale_workspace on sale (workspace_id, statement_id, position);
create index sale_lease on sale (lease_id);

-- What the owner did about a question.
create table answer (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  key text not null,
  status text not null check (status in ('asked', 'settled')),
  title text not null default '',
  note text not null default '',
  by_name text not null default '',
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create unique index answer_one on answer (workspace_id, key);

create table letter (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  payer_id text not null references payer(id) on delete cascade,
  lease_id text not null references lease(id) on delete cascade,
  owner_name text not null default '',
  owner_address text not null default '',
  dated text not null,
  months text not null default '[]',
  asks text not null default '[]',
  note text not null default '',
  -- The words as sent. Kept from the day it is marked as mailed.
  body text not null default '',
  question_key text not null default '',
  mailed_on text,
  tracking text not null default '',
  received_on text,
  answered_on text,
  answer_note text not null default '',
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index letter_workspace on letter (workspace_id, created_at);
