-- Ajoute la catégorie de lieu « restaurant ». Rejouable.
alter table public.places drop constraint if exists places_category_check;
alter table public.places add constraint places_category_check
  check (category in ('parking','col','sommet','refuge','cabane','bivouac','priere','surf','windsurf','restaurant'));
