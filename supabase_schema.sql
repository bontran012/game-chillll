-- ============================================================================
-- COZY ISLAND 3D - FULL SUPABASE SCHEMA MIGRATION
-- Chạy file SQL này 1 lần trong Supabase Dashboard -> SQL Editor -> Run
-- để lưu TOÀN BỘ nhân vật, bộ đồ, phòng riêng, giỏ cá, skin cần câu,
-- điểm học tập, phụ kiện đã mở khóa và bộ Flashcard lên Supabase Cloud.
-- ============================================================================

ALTER TABLE public.users
  ALTER COLUMN last_room TYPE text,
  ADD COLUMN IF NOT EXISTS gender text DEFAULT 'female',
  ADD COLUMN IF NOT EXISTS last_space text DEFAULT 'study',
  ADD COLUMN IF NOT EXISTS rooms jsonb DEFAULT '{"island": null, "study": null, "lounge": null}'::jsonb,
  ADD COLUMN IF NOT EXISTS species text,
  ADD COLUMN IF NOT EXISTS outfit_type text,
  ADD COLUMN IF NOT EXISTS avatar_model text,
  ADD COLUMN IF NOT EXISTS hair_style text,
  ADD COLUMN IF NOT EXISTS hair_color text,
  ADD COLUMN IF NOT EXISTS outfit_color text,
  ADD COLUMN IF NOT EXISTS pants_color text,
  ADD COLUMN IF NOT EXISTS skin_color text,
  ADD COLUMN IF NOT EXISTS study_time integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS active_rod_skin text DEFAULT 'bamboo',
  ADD COLUMN IF NOT EXISTS fish_inventory jsonb DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS fish_records jsonb DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS study_points integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS study_tomatoes integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS study_streak integer DEFAULT 1,
  ADD COLUMN IF NOT EXISTS study_last_date text,
  ADD COLUMN IF NOT EXISTS study_unlocked jsonb DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS custom_decks jsonb DEFAULT '[]'::jsonb;
