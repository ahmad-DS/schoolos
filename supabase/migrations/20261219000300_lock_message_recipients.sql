-- A parent may update their own recipient row, and could repoint message_id at
-- another family's message, which messages_select would then show them.
-- The only field anyone needs to change from the app is the read receipt.
revoke update on public.message_recipients from authenticated;
grant update (read_at) on public.message_recipients to authenticated;
