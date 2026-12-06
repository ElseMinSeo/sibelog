-- ⚠️ 초안: 분류와 태그 목록 (SPEC §15 "Phase 1 전에 정해야 함")
-- 아직 확정되지 않았다. 사용자 목업(맛 평가 시트)의 태그를 바탕으로 만든 시작용 목록이다.
-- 운영 DB에 처음 올리기(db push) 전에 이 파일을 고치면 된다. 올린 뒤에는 새 마이그레이션으로 고친다.

-- 분류 (2단계)
with top (name, sort_order) as (
  values ('한식', 10), ('중식', 20), ('일식', 30), ('양식', 40), ('아시아', 50), ('분식', 60), ('카페·디저트', 70)
)
insert into public.categories (name, sort_order) select name, sort_order from top;

with child (parent, name, sort_order) as (
  values
    ('한식', '국밥·탕', 1), ('한식', '냉면·국수', 2), ('한식', '만두', 3), ('한식', '고기구이', 4),
    ('한식', '찌개·백반', 5), ('한식', '족발·보쌈', 6), ('한식', '해산물', 7), ('한식', '치킨', 8),
    ('중식', '짜장·짬뽕', 1), ('중식', '중식 요리', 2),
    ('일식', '초밥·회', 1), ('일식', '라멘', 2), ('일식', '돈가스', 3), ('일식', '덮밥·우동', 4),
    ('양식', '파스타·피자', 1), ('양식', '버거', 2), ('양식', '스테이크', 3),
    ('아시아', '쌀국수', 1), ('아시아', '태국 음식', 2), ('아시아', '인도 음식', 3),
    ('분식', '떡볶이', 1), ('분식', '김밥', 2),
    ('카페·디저트', '빵', 1), ('카페·디저트', '디저트', 2)
)
insert into public.categories (name, parent_id, sort_order)
select c.name, p.id, c.sort_order
from child c join public.categories p on p.name = c.parent and p.parent_id is null;

-- 공통 맛 태그. is_reason = 0점(부정)·5점(긍정)을 줄 때 이유로 고를 수 있는 태그
insert into public.tags (label, axis, polarity, is_reason, sort_order) values
  ('재료가 좋음',         'ingredient', 'positive', true,  10),
  ('간이 정확함',         'seasoning',  'positive', true,  20),
  ('조리가 정확함',       'cooking',    'positive', true,  30),
  ('처음 먹어보는 맛',    'flavor',     'positive', true,  40),
  ('간이 센 편',          'seasoning',  'neutral',  false, 50),
  ('간이 약한 편',        'seasoning',  'neutral',  false, 60),
  ('간이 안 맞음',        'seasoning',  'negative', true,  70),
  ('재료가 신선하지 않음', 'ingredient', 'negative', true,  80),
  ('덜 익거나 탐',        'cooking',    'negative', true,  90),
  ('잡내가 남',           'flavor',     'negative', true, 100);

-- 맛 말고: 점수에 들어가지 않고 따로 보여 주는 태그
insert into public.tags (label, axis, polarity, is_reason, sort_order) values
  ('든든함',      'portion',    'neutral',  false, 210),
  ('친절함',      'service',    'positive', false, 220),
  ('불친절함',    'service',    'negative', false, 230),
  ('웨이팅 김',   'wait',       'neutral',  false, 240),
  ('바로 들어감', 'wait',       'neutral',  false, 250),
  ('분위기 좋음', 'atmosphere', 'positive', false, 260),
  ('시끄러움',    'atmosphere', 'negative', false, 270);

-- 분류 전용 태그 (예시)
insert into public.tags (label, axis, polarity, is_reason, sort_order, category_id)
select t.label, t.axis, t.polarity, false, t.sort_order, c.id
from (values
  ('만두', '만두피가 얇음', 'texture', 'positive', 110),
  ('만두', '속이 꽉 참',   'ingredient', 'positive', 120),
  ('국밥·탕', '국물이 진함', 'flavor', 'positive', 110)
) as t (category, label, axis, polarity, sort_order)
join public.categories c on c.name = t.category and c.parent_id is not null;
