-- Justificatifs : bucket PRIVÉ, accessible au seul propriétaire.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('attachments', 'attachments', false, 5242880, array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do nothing;

create policy owner_attachments on storage.objects for all to authenticated
  using (bucket_id = 'attachments' and public.is_owner())
  with check (bucket_id = 'attachments' and public.is_owner());
