-- Lets the people writing a journal together see who's on which page, and where their caret is.
-- They tell each other directly and nothing is stored. It has its own topic, so it can't be mistaken for a change to the journal.
drop policy if exists "Writers see where the others are" on realtime.messages;
create policy "Writers see where the others are" on realtime.messages for select to authenticated
  using (realtime.messages.extension = 'broadcast' and (select realtime.topic()) like 'places:%' and private.writes_in(substr((select realtime.topic()), 8)));

drop policy if exists "Writers say where they are" on realtime.messages;
create policy "Writers say where they are" on realtime.messages for insert to authenticated
  with check (realtime.messages.extension = 'broadcast' and (select realtime.topic()) like 'places:%' and private.writes_in(substr((select realtime.topic()), 8)));
