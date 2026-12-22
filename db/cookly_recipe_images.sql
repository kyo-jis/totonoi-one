-- Cookly: レシピの画像を置く Storage バケット（2026-12）
--
-- Instagram・TikTok の画像 URL は期限つきで切れるので、アプリが共有で受け取った
-- 画像を幅 480px の JPEG に小さくしてここへ入れ直す（expo の lib/recipeImage.ts）。
-- YouTube のサムネイルは期限が無いので入れない。
--
-- 置き場所: recipe-images/{auth.uid()}/{時刻}-{乱数}.jpg
-- 読む:   公開（<img> や React Native の Image で URL をそのまま出すため）。
--         一覧（list）は許さないので、URL を知らない人が中身を辿ることはできない
-- 書く・消す: ログインした本人が、自分のフォルダにだけ
--
-- Supabase の SQL Editor で1回実行する。2回実行しても壊れない。

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('recipe-images', 'recipe-images', true, 1048576, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "recipe-images: insert own folder" on storage.objects;
create policy "recipe-images: insert own folder"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'recipe-images' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "recipe-images: delete own folder" on storage.objects;
create policy "recipe-images: delete own folder"
  on storage.objects for delete to authenticated
  using (bucket_id = 'recipe-images' and (storage.foldername(name))[1] = auth.uid()::text);

-- 消す（remove）には SELECT の許可も要る（Storage の仕様）。自分のフォルダだけ
drop policy if exists "recipe-images: select own folder" on storage.objects;
create policy "recipe-images: select own folder"
  on storage.objects for select to authenticated
  using (bucket_id = 'recipe-images' and (storage.foldername(name))[1] = auth.uid()::text);
