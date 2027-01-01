-- When somebody first finished a record: checked a statement, mailed a letter, or matched a state lease to one of their own.
-- The mark stays when that is taken back. Only an owner can delete what has it.
alter table statement add column finished_at text;
alter table letter add column finished_at text;
alter table state_lease add column finished_at text;
-- Deleting a payer or a lease would take its mailed letters along.
alter table payer add column finished_at text;
alter table lease add column finished_at text;

create trigger statement_checked after update of state on statement when new.state = 'checked' and new.finished_at is null begin
  update statement set finished_at = coalesce(new.checked_at, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) where id = new.id;
end;
create trigger statement_added after insert on statement when new.state = 'checked' begin
  update statement set finished_at = coalesce(new.checked_at, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) where id = new.id;
end;
create trigger letter_mailed after update of mailed_on on letter when new.mailed_on is not null begin
  update letter set finished_at = coalesce(finished_at, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) where id = new.id;
  update payer set finished_at = coalesce(finished_at, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) where id = new.payer_id;
  update lease set finished_at = coalesce(finished_at, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) where id = new.lease_id;
end;
create trigger letter_added after insert on letter when new.mailed_on is not null begin
  update letter set finished_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') where id = new.id;
  update payer set finished_at = coalesce(finished_at, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) where id = new.payer_id;
  update lease set finished_at = coalesce(finished_at, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) where id = new.lease_id;
end;
create trigger lease_matched after update of state_lease_id on lease when new.state_lease_id is not null begin
  update state_lease set finished_at = coalesce(finished_at, new.confirmed_at, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) where id = new.state_lease_id;
end;

-- A statement as somebody checked it, kept when other figures are saved over it.
create table checked_statement (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  statement_id text not null references statement(id) on delete cascade,
  said text not null,
  checked_by text not null,
  checked_at text not null,
  changed_by text not null,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index checked_statement_statement on checked_statement (workspace_id, statement_id, created_at);

-- A letter as it was mailed, kept when somebody takes the mailing date back.
create table mailed_letter (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  letter_id text not null references letter(id) on delete cascade,
  body text not null,
  mailed_on text not null,
  tracking text not null,
  received_on text,
  answered_on text,
  answer_note text not null,
  back_by text not null,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index mailed_letter_letter on mailed_letter (workspace_id, letter_id, created_at);

-- records from before this change
update statement set state = state where state = 'checked';
update letter set mailed_on = mailed_on where mailed_on is not null;
update lease set state_lease_id = state_lease_id where state_lease_id is not null;
