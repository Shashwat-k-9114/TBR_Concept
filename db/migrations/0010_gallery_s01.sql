-- Season 01 offer-letter day photos (from the team's Drive). Published at the founders' instruction, 19 Dec 2026.

-- Idempotent: skips any photo already in the media library.

insert into media (path, alt, width, height, variants, placeholder, credit)
select 'gallery/s01/s01-offer-01', 'Season 01 candidates, recruiters and the team seated around a long conference table on offer letter day', 3024, 4032, '[{"w": 640, "webp": "/gallery/s01/s01-offer-01-640.webp", "avif": "/gallery/s01/s01-offer-01-640.avif"}, {"w": 1280, "webp": "/gallery/s01/s01-offer-01-1280.webp", "avif": "/gallery/s01/s01-offer-01-1280.avif"}, {"w": 1920, "webp": "/gallery/s01/s01-offer-01-1920.webp", "avif": "/gallery/s01/s01-offer-01-1920.avif"}]'::jsonb, 'data:image/webp;base64,UklGRsIAAABXRUJQVlA4ILYAAACwBACdASoSABgAPu1urlIppiQiqAgBMB2JZQC7AAdMl61qNWQeT0xj9b+AQKJAAP65+LOFuxZhEnVvwjzWXI9IzYs8kR9hKs2UOagruqN6wWqwE5rJ+Be028rCbLmTFVzaIIroBzU9cBYViogiwxQAr9CRDQqsg22ieBTZEXzC/cR72kfKTdC/ALeYBI2zqG6sK3FjRCnKZyjVutWRTmmlxwg0iqMFQt1vvDzQFYUh3aNz9AAAAA==', 'The Believing Room'
where not exists (select 1 from media where path = 'gallery/s01/s01-offer-01');
insert into gallery_items (media_id, caption, album, event_id, consent_ok, published, featured, sort)
select m.id, 'Offer letter day, everyone around one table', 'Season 01', (select id from events where slug = 'season-01'), true, true, false, 0
from media m where m.path = 'gallery/s01/s01-offer-01' and not exists (select 1 from gallery_items g where g.media_id = m.id);

insert into media (path, alt, width, height, variants, placeholder, credit)
select 'gallery/s01/s01-offer-02', 'Season 01 candidates, recruiters and the team seated around a long conference table on offer letter day', 3024, 4032, '[{"w": 640, "webp": "/gallery/s01/s01-offer-02-640.webp", "avif": "/gallery/s01/s01-offer-02-640.avif"}, {"w": 1280, "webp": "/gallery/s01/s01-offer-02-1280.webp", "avif": "/gallery/s01/s01-offer-02-1280.avif"}, {"w": 1920, "webp": "/gallery/s01/s01-offer-02-1920.webp", "avif": "/gallery/s01/s01-offer-02-1920.avif"}]'::jsonb, 'data:image/webp;base64,UklGRtAAAABXRUJQVlA4IMQAAADQBACdASoSABgAPu1urlIppiQiqAgBMB2JYwCpBf/gEpJs/MoQO2Oh/8XbEW9sUAD564q74niN6JqF5It8I7tHU2I1N1iu/u3BF6JiEH6kfToPAV7RpyOI52x0rtqZNt3MbwsutMqb7XKlJ4wu8yU61u+Hl1Y64WreDzFfGLQa/5u3Jt4N2ICAYETF/o9/yOOjbxcV6fJCQvkeXX95cYS4ozJG3yIV8QAgINnwKlDbGrebzD8ZDUgFsOaGraf86sNmAAAA', 'The Believing Room'
where not exists (select 1 from media where path = 'gallery/s01/s01-offer-02');
insert into gallery_items (media_id, caption, album, event_id, consent_ok, published, featured, sort)
select m.id, 'Offer letter day, everyone around one table', 'Season 01', (select id from events where slug = 'season-01'), true, true, true, 1
from media m where m.path = 'gallery/s01/s01-offer-02' and not exists (select 1 from gallery_items g where g.media_id = m.id);

insert into media (path, alt, width, height, variants, placeholder, credit)
select 'gallery/s01/s01-offer-03', 'Season 01 candidates, recruiters and the team seated around a long conference table on offer letter day', 3024, 4032, '[{"w": 640, "webp": "/gallery/s01/s01-offer-03-640.webp", "avif": "/gallery/s01/s01-offer-03-640.avif"}, {"w": 1280, "webp": "/gallery/s01/s01-offer-03-1280.webp", "avif": "/gallery/s01/s01-offer-03-1280.avif"}, {"w": 1920, "webp": "/gallery/s01/s01-offer-03-1920.webp", "avif": "/gallery/s01/s01-offer-03-1920.avif"}]'::jsonb, 'data:image/webp;base64,UklGRsoAAABXRUJQVlA4IL4AAAAQBQCdASoSABgAPu1ur1IppiQiqAgBMB2JYwCdMuCv/gGxLnpl1taU6UWo0BoMEsgoAP0ZlKOVRrqNKevNbZCmCvbNg2eiiwPY7oqtE4WdlLxYLlzlAtgxeGgp6Shg51h7nv26QJMrnu6Ua6lmzlE8bDH4rIu/RelvPmekAzU+QkkOEw3l/KOSDSm+U7GL5tjL9kCme5pBiZg5q0+K7Gt102GfoN3UIBmri91qIe90AsmBlaOvEoUcXyMQ6AAA', 'The Believing Room'
where not exists (select 1 from media where path = 'gallery/s01/s01-offer-03');
insert into gallery_items (media_id, caption, album, event_id, consent_ok, published, featured, sort)
select m.id, 'Offer letter day, everyone around one table', 'Season 01', (select id from events where slug = 'season-01'), true, true, false, 2
from media m where m.path = 'gallery/s01/s01-offer-03' and not exists (select 1 from gallery_items g where g.media_id = m.id);

insert into media (path, alt, width, height, variants, placeholder, credit)
select 'gallery/s01/s01-offer-04', 'Season 01 candidates, recruiters and the team seated around a long conference table on offer letter day', 3024, 4032, '[{"w": 640, "webp": "/gallery/s01/s01-offer-04-640.webp", "avif": "/gallery/s01/s01-offer-04-640.avif"}, {"w": 1280, "webp": "/gallery/s01/s01-offer-04-1280.webp", "avif": "/gallery/s01/s01-offer-04-1280.avif"}, {"w": 1920, "webp": "/gallery/s01/s01-offer-04-1920.webp", "avif": "/gallery/s01/s01-offer-04-1920.avif"}]'::jsonb, 'data:image/webp;base64,UklGRtAAAABXRUJQVlA4IMQAAABwBQCdASoSABgAPu1ur1IppiQiqAgBMB2JYwCdMuI+7n/UsYJsn/l6tK5XtO4y1ZqxCrgAAP0U7CbIMx0LDSjoPh/vvo0ggLMP/ocmlSi6CGoqgla2L9+7aitYSoIgpnKjBzI1+RyoOjPMUkoc4Yvk/m0l0zOVbQmvnNfRygzB/ndfMKk1eVcuahan2vMBtTgoUFcOdVvKlnIh+753smdOHUwgPA7HE1OVClhMfb7aGJlf7StSy0lJAsj5mB2I+uDw6AAA', 'The Believing Room'
where not exists (select 1 from media where path = 'gallery/s01/s01-offer-04');
insert into gallery_items (media_id, caption, album, event_id, consent_ok, published, featured, sort)
select m.id, 'Offer letter day, everyone around one table', 'Season 01', (select id from events where slug = 'season-01'), true, true, false, 3
from media m where m.path = 'gallery/s01/s01-offer-04' and not exists (select 1 from gallery_items g where g.media_id = m.id);

insert into media (path, alt, width, height, variants, placeholder, credit)
select 'gallery/s01/s01-offer-05', 'A selected Season 01 candidate receives an offer letter beside The Believing Room''s Selected standee', 2160, 3840, '[{"w": 640, "webp": "/gallery/s01/s01-offer-05-640.webp", "avif": "/gallery/s01/s01-offer-05-640.avif"}, {"w": 1280, "webp": "/gallery/s01/s01-offer-05-1280.webp", "avif": "/gallery/s01/s01-offer-05-1280.avif"}, {"w": 1920, "webp": "/gallery/s01/s01-offer-05-1920.webp", "avif": "/gallery/s01/s01-offer-05-1920.avif"}]'::jsonb, 'data:image/webp;base64,UklGRpQAAABXRUJQVlA4IIgAAACwAwCdASoNABgAPu1iqk2ppaQiMAgBMB2JQBUegniG6jNj476BgAD6MkjtXanLOW+3IfDjENHV0s4ZHT8L1dl6vIQvtvznodK/iZApfYT/+Pv2ZuqYcCGqNBqrDzyGgbBjPDOzpjBVy2Qrl678dpcDfD7Gstx21XpzwUKLlxBTsycL3HcdogAA', 'The Believing Room'
where not exists (select 1 from media where path = 'gallery/s01/s01-offer-05');
insert into gallery_items (media_id, caption, album, event_id, consent_ok, published, featured, sort)
select m.id, 'An offer letter, handed over in person', 'Season 01', (select id from events where slug = 'season-01'), true, true, false, 14
from media m where m.path = 'gallery/s01/s01-offer-05' and not exists (select 1 from gallery_items g where g.media_id = m.id);

insert into media (path, alt, width, height, variants, placeholder, credit)
select 'gallery/s01/s01-offer-06', 'A selected Season 01 candidate receives an offer letter beside The Believing Room''s Selected standee', 2160, 3840, '[{"w": 640, "webp": "/gallery/s01/s01-offer-06-640.webp", "avif": "/gallery/s01/s01-offer-06-640.avif"}, {"w": 1280, "webp": "/gallery/s01/s01-offer-06-1280.webp", "avif": "/gallery/s01/s01-offer-06-1280.avif"}, {"w": 1920, "webp": "/gallery/s01/s01-offer-06-1920.webp", "avif": "/gallery/s01/s01-offer-06-1920.avif"}]'::jsonb, 'data:image/webp;base64,UklGRpYAAABXRUJQVlA4IIoAAAAQBACdASoNABgAPu1iqU2ppaOiMAgBMB2JQBUfbwALSWKy6vwZ3JlsAAD6LEbSH5+oFRzQmFcTygpjxlAuVHkiMhUZCpOj3rBc93sQZuUZd1jNAJpcl/lhKl/3b8AEza3dP7UqNn0fGUWU2c+siNvDkfGntiYpnv7y90yWQPG/KtUz/EjbpEZBAAA=', 'The Believing Room'
where not exists (select 1 from media where path = 'gallery/s01/s01-offer-06');
insert into gallery_items (media_id, caption, album, event_id, consent_ok, published, featured, sort)
select m.id, 'An offer letter, handed over in person', 'Season 01', (select id from events where slug = 'season-01'), true, true, false, 15
from media m where m.path = 'gallery/s01/s01-offer-06' and not exists (select 1 from gallery_items g where g.media_id = m.id);

insert into media (path, alt, width, height, variants, placeholder, credit)
select 'gallery/s01/s01-offer-07', 'A selected Season 01 candidate receives an offer letter beside The Believing Room''s Selected standee', 2160, 3840, '[{"w": 640, "webp": "/gallery/s01/s01-offer-07-640.webp", "avif": "/gallery/s01/s01-offer-07-640.avif"}, {"w": 1280, "webp": "/gallery/s01/s01-offer-07-1280.webp", "avif": "/gallery/s01/s01-offer-07-1280.avif"}, {"w": 1920, "webp": "/gallery/s01/s01-offer-07-1920.webp", "avif": "/gallery/s01/s01-offer-07-1920.avif"}]'::jsonb, 'data:image/webp;base64,UklGRpIAAABXRUJQVlA4IIYAAACwAwCdASoNABgAPu1kqU2ppaQiMAgBMB2JYwCo9BZmAmgcf7NRYAD6MkjennSmi+En1cXgQySZQSFXjE8oiedRq3YZH5iFmqfuBQ7cGeesccSiQ9+nK+QU7Y+g5NnVmtLgJ1jOvCa1yoameWX2jX7HNX7wOhE3jDmX0eNPqCxkn8p3TMvAAA==', 'The Believing Room'
where not exists (select 1 from media where path = 'gallery/s01/s01-offer-07');
insert into gallery_items (media_id, caption, album, event_id, consent_ok, published, featured, sort)
select m.id, 'An offer letter, handed over in person', 'Season 01', (select id from events where slug = 'season-01'), true, true, true, 16
from media m where m.path = 'gallery/s01/s01-offer-07' and not exists (select 1 from gallery_items g where g.media_id = m.id);

insert into media (path, alt, width, height, variants, placeholder, credit)
select 'gallery/s01/s01-offer-08', 'A selected Season 01 candidate receives an offer letter beside The Believing Room''s Selected standee', 2160, 3840, '[{"w": 640, "webp": "/gallery/s01/s01-offer-08-640.webp", "avif": "/gallery/s01/s01-offer-08-640.avif"}, {"w": 1280, "webp": "/gallery/s01/s01-offer-08-1280.webp", "avif": "/gallery/s01/s01-offer-08-1280.avif"}, {"w": 1920, "webp": "/gallery/s01/s01-offer-08-1920.webp", "avif": "/gallery/s01/s01-offer-08-1920.avif"}]'::jsonb, 'data:image/webp;base64,UklGRpYAAABXRUJQVlA4IIoAAACwAwCdASoNABgAPu1iqk2ppaQiMAgBMB2JYwCo9BuDyv7IaX3w3AD6MkjWI1bh7fUqkAhhuHPEsm07waSCgAvyTdvoKtacKv6K4vII1EA7tJ91+31Q7+XtnlwirYWrjYEva4oRILhXELhhHytIkgIQ+10ibO7bLPZr58dZUTRjFhnRX8w9SGgAAAA=', 'The Believing Room'
where not exists (select 1 from media where path = 'gallery/s01/s01-offer-08');
insert into gallery_items (media_id, caption, album, event_id, consent_ok, published, featured, sort)
select m.id, 'An offer letter, handed over in person', 'Season 01', (select id from events where slug = 'season-01'), true, true, false, 17
from media m where m.path = 'gallery/s01/s01-offer-08' and not exists (select 1 from gallery_items g where g.media_id = m.id);

insert into media (path, alt, width, height, variants, placeholder, credit)
select 'gallery/s01/s01-offer-09', 'A selected Season 01 candidate receives an offer letter beside The Believing Room''s Selected standee', 2160, 3840, '[{"w": 640, "webp": "/gallery/s01/s01-offer-09-640.webp", "avif": "/gallery/s01/s01-offer-09-640.avif"}, {"w": 1280, "webp": "/gallery/s01/s01-offer-09-1280.webp", "avif": "/gallery/s01/s01-offer-09-1280.avif"}, {"w": 1920, "webp": "/gallery/s01/s01-offer-09-1920.webp", "avif": "/gallery/s01/s01-offer-09-1920.avif"}]'::jsonb, 'data:image/webp;base64,UklGRpQAAABXRUJQVlA4IIgAAAAwBACdASoNABgAPu1kqk4ppaQiMAgBMB2JQBOgA3B+6bSO1ZoLz0iNFAAA+jO1619S26htj7LKCv6S/5EVWyyfAFrE/6YuqTeAf3rjUJrE4DDBq0h9FmCOxIyJQxwvu97jGzbZwlbJ6WFekIPwCVLvOUcxugvgoItP7T8MG2EqcCjZNQoDoAAA', 'The Believing Room'
where not exists (select 1 from media where path = 'gallery/s01/s01-offer-09');
insert into gallery_items (media_id, caption, album, event_id, consent_ok, published, featured, sort)
select m.id, 'An offer letter, handed over in person', 'Season 01', (select id from events where slug = 'season-01'), true, true, false, 18
from media m where m.path = 'gallery/s01/s01-offer-09' and not exists (select 1 from gallery_items g where g.media_id = m.id);

insert into media (path, alt, width, height, variants, placeholder, credit)
select 'gallery/s01/s01-offer-10', 'A selected Season 01 candidate receives an offer letter beside The Believing Room''s Selected standee', 2160, 3840, '[{"w": 640, "webp": "/gallery/s01/s01-offer-10-640.webp", "avif": "/gallery/s01/s01-offer-10-640.avif"}, {"w": 1280, "webp": "/gallery/s01/s01-offer-10-1280.webp", "avif": "/gallery/s01/s01-offer-10-1280.avif"}, {"w": 1920, "webp": "/gallery/s01/s01-offer-10-1920.webp", "avif": "/gallery/s01/s01-offer-10-1920.avif"}]'::jsonb, 'data:image/webp;base64,UklGRpQAAABXRUJQVlA4IIgAAAAQBACdASoNABgAPu1iqU2ppaQiMAgBMB2JQBOgA3B+UJlt3PnYCZohgAD6M7XrX1JbWOXFQ2FiMroP2NVbPyB+ZnUIL48OIKXfD9IOvyGeWnmWPbZI1axS9LsBt7e1C08aoT8G23ertsDkQZijbk6IhuNtCcwbRIittSMmRdR5ze/rQUHSvcAA', 'The Believing Room'
where not exists (select 1 from media where path = 'gallery/s01/s01-offer-10');
insert into gallery_items (media_id, caption, album, event_id, consent_ok, published, featured, sort)
select m.id, 'An offer letter, handed over in person', 'Season 01', (select id from events where slug = 'season-01'), true, true, false, 19
from media m where m.path = 'gallery/s01/s01-offer-10' and not exists (select 1 from gallery_items g where g.media_id = m.id);

insert into media (path, alt, width, height, variants, placeholder, credit)
select 'gallery/s01/s01-offer-11', 'A selected Season 01 candidate receives an offer letter beside The Believing Room''s Selected standee', 4284, 5712, '[{"w": 640, "webp": "/gallery/s01/s01-offer-11-640.webp", "avif": "/gallery/s01/s01-offer-11-640.avif"}, {"w": 1280, "webp": "/gallery/s01/s01-offer-11-1280.webp", "avif": "/gallery/s01/s01-offer-11-1280.avif"}, {"w": 1920, "webp": "/gallery/s01/s01-offer-11-1920.webp", "avif": "/gallery/s01/s01-offer-11-1920.avif"}]'::jsonb, 'data:image/webp;base64,UklGRsYAAABXRUJQVlA4ILoAAABQBQCdASoSABgAPu1osFAppaUiqAqpMB2JQBOmW0g1TTuYeXe3pHWoGaN+HF2ZXIrQGsAA/iddbSYdm3vaDRWFvMbmGrJ52jmOylzzOIQvjQuk7svJMu56CZzjIlJQZjks0pKmCoM2UiTaUe04QAChXpn0+X2tQyyXoNNtR5B5ieAkTej5b1HZZ5N+cOGEawd5T7H85XqJ3lGauyqJ0IthvJfxES+bQ7aBSLsDmBYVFyQXUR+CoUhCOAA=', 'The Believing Room'
where not exists (select 1 from media where path = 'gallery/s01/s01-offer-11');
insert into gallery_items (media_id, caption, album, event_id, consent_ok, published, featured, sort)
select m.id, 'An offer letter, handed over in person', 'Season 01', (select id from events where slug = 'season-01'), true, true, false, 20
from media m where m.path = 'gallery/s01/s01-offer-11' and not exists (select 1 from gallery_items g where g.media_id = m.id);

insert into media (path, alt, width, height, variants, placeholder, credit)
select 'gallery/s01/s01-offer-12', 'A selected Season 01 candidate receives an offer letter beside The Believing Room''s Selected standee', 4284, 5712, '[{"w": 640, "webp": "/gallery/s01/s01-offer-12-640.webp", "avif": "/gallery/s01/s01-offer-12-640.avif"}, {"w": 1280, "webp": "/gallery/s01/s01-offer-12-1280.webp", "avif": "/gallery/s01/s01-offer-12-1280.avif"}, {"w": 1920, "webp": "/gallery/s01/s01-offer-12-1920.webp", "avif": "/gallery/s01/s01-offer-12-1920.avif"}]'::jsonb, 'data:image/webp;base64,UklGRswAAABXRUJQVlA4IMAAAACQBQCdASoSABgAPu1qr1AppiSiqAqpMB2JYwCdL8CAzaIGO1HvjJAHJCeUlkdwe2QE3xZWgAD+vHMl9J9xKGhmTOnhPCyZEkJ82AM4yok9NHV2H22GVi9ZHgn0PSr1WX/2HJm+xTtINuH6JvVxJCOt4JhMplTLoF/ViWTfKSwpWeTQIz2USDGWsaKzSB8g7syNrEC93WO/0nSxyRrVC+Be2Gojxf5ZEib8BBAA+4Rm0xCVS/5o4xURzG7kRiMVjgA=', 'The Believing Room'
where not exists (select 1 from media where path = 'gallery/s01/s01-offer-12');
insert into gallery_items (media_id, caption, album, event_id, consent_ok, published, featured, sort)
select m.id, 'An offer letter, handed over in person', 'Season 01', (select id from events where slug = 'season-01'), true, true, false, 21
from media m where m.path = 'gallery/s01/s01-offer-12' and not exists (select 1 from gallery_items g where g.media_id = m.id);

insert into media (path, alt, width, height, variants, placeholder, credit)
select 'gallery/s01/s01-offer-13', 'A selected Season 01 candidate receives an offer letter beside The Believing Room''s Selected standee', 2160, 3840, '[{"w": 640, "webp": "/gallery/s01/s01-offer-13-640.webp", "avif": "/gallery/s01/s01-offer-13-640.avif"}, {"w": 1280, "webp": "/gallery/s01/s01-offer-13-1280.webp", "avif": "/gallery/s01/s01-offer-13-1280.avif"}, {"w": 1920, "webp": "/gallery/s01/s01-offer-13-1920.webp", "avif": "/gallery/s01/s01-offer-13-1920.avif"}]'::jsonb, 'data:image/webp;base64,UklGRpoAAABXRUJQVlA4II4AAAAwBACdASoNABgAPu1orU2ppqSiMAgBMB2JQBdmUAE1AisMJr0yboTF0QAA/pGf1jum5LidY/RF+uMKhTMj06amTP/byEZn7AX+/yqUMfNhDSmiH1welzmIg5zEGT6V5T1T4jZznWaFXMLiU5Cg9iRJdv6QSFR5blfRw3YQCeKvlS0VFdbKI8ApzB58MgAA', 'The Believing Room'
where not exists (select 1 from media where path = 'gallery/s01/s01-offer-13');
insert into gallery_items (media_id, caption, album, event_id, consent_ok, published, featured, sort)
select m.id, 'An offer letter, handed over in person', 'Season 01', (select id from events where slug = 'season-01'), true, true, false, 22
from media m where m.path = 'gallery/s01/s01-offer-13' and not exists (select 1 from gallery_items g where g.media_id = m.id);

insert into media (path, alt, width, height, variants, placeholder, credit)
select 'gallery/s01/s01-offer-14', 'A selected Season 01 candidate receives an offer letter beside The Believing Room''s Selected standee', 2160, 3840, '[{"w": 640, "webp": "/gallery/s01/s01-offer-14-640.webp", "avif": "/gallery/s01/s01-offer-14-640.avif"}, {"w": 1280, "webp": "/gallery/s01/s01-offer-14-1280.webp", "avif": "/gallery/s01/s01-offer-14-1280.avif"}, {"w": 1920, "webp": "/gallery/s01/s01-offer-14-1920.webp", "avif": "/gallery/s01/s01-offer-14-1920.avif"}]'::jsonb, 'data:image/webp;base64,UklGRo4AAABXRUJQVlA4IIIAAAAQBACdASoNABgAPu1Ct1apoqakGAEwHYlAF2ZQATPMAxwrHovCHAP8gAD94dt9/Mvn/Ne4+AlMerrfaVog2bW/L29YMp+iJbVy9D9LDydr/o4XTpg4M1xNg8vdGnKJzhNevJRhjqEsKGuGlHvjR079zH7PTMAaEy7b5AGAnL9aAAAA', 'The Believing Room'
where not exists (select 1 from media where path = 'gallery/s01/s01-offer-14');
insert into gallery_items (media_id, caption, album, event_id, consent_ok, published, featured, sort)
select m.id, 'An offer letter, handed over in person', 'Season 01', (select id from events where slug = 'season-01'), true, true, false, 23
from media m where m.path = 'gallery/s01/s01-offer-14' and not exists (select 1 from gallery_items g where g.media_id = m.id);

insert into media (path, alt, width, height, variants, placeholder, credit)
select 'gallery/s01/s01-offer-15', 'A selected Season 01 candidate receives an offer letter beside The Believing Room''s Selected standee', 2160, 3840, '[{"w": 640, "webp": "/gallery/s01/s01-offer-15-640.webp", "avif": "/gallery/s01/s01-offer-15-640.avif"}, {"w": 1280, "webp": "/gallery/s01/s01-offer-15-1280.webp", "avif": "/gallery/s01/s01-offer-15-1280.avif"}, {"w": 1920, "webp": "/gallery/s01/s01-offer-15-1920.webp", "avif": "/gallery/s01/s01-offer-15-1920.avif"}]'::jsonb, 'data:image/webp;base64,UklGRpwAAABXRUJQVlA4IJAAAADwAwCdASoNABgAPu1kqU2ppaQiMAgBMB2JQBUeg2atimIA/jBBiHBgAMsOq04iQEz1Fv+6dVcMEYCVhb3SGqNcwnmby5nLgrYOjpdOlPYtMoXV7YeFcDN6oggEpRZshAOWPSGfPaHl29+8QopMupCsz22KBXgxOw49H+fyEQDcDCdy9qa9qug9sOivGQQAAAA=', 'The Believing Room'
where not exists (select 1 from media where path = 'gallery/s01/s01-offer-15');
insert into gallery_items (media_id, caption, album, event_id, consent_ok, published, featured, sort)
select m.id, 'An offer letter, handed over in person', 'Season 01', (select id from events where slug = 'season-01'), true, true, false, 24
from media m where m.path = 'gallery/s01/s01-offer-15' and not exists (select 1 from gallery_items g where g.media_id = m.id);

insert into media (path, alt, width, height, variants, placeholder, credit)
select 'gallery/s01/s01-offer-16', 'A selected Season 01 candidate receives an offer letter beside The Believing Room''s Selected standee', 2160, 3840, '[{"w": 640, "webp": "/gallery/s01/s01-offer-16-640.webp", "avif": "/gallery/s01/s01-offer-16-640.avif"}, {"w": 1280, "webp": "/gallery/s01/s01-offer-16-1280.webp", "avif": "/gallery/s01/s01-offer-16-1280.avif"}, {"w": 1920, "webp": "/gallery/s01/s01-offer-16-1920.webp", "avif": "/gallery/s01/s01-offer-16-1920.avif"}]'::jsonb, 'data:image/webp;base64,UklGRpgAAABXRUJQVlA4IIwAAADQAwCdASoNABgAPu1mq04ppaQiMAgBMB2JQBXDgnpfGaQMvmxHhgAA3IPaViVYu0lA7hth91V59q1PbZtgQuMNYGjIduxTUxz3E0aOwiT3YC7J8G8xOd6QtxjCXMiX0SEHqKOgq7aOR079cKCgEH3PmGAZbmfxVuD5XuHtsgYUwtcyIe4uxNdF84AAAA==', 'The Believing Room'
where not exists (select 1 from media where path = 'gallery/s01/s01-offer-16');
insert into gallery_items (media_id, caption, album, event_id, consent_ok, published, featured, sort)
select m.id, 'An offer letter, handed over in person', 'Season 01', (select id from events where slug = 'season-01'), true, true, true, 25
from media m where m.path = 'gallery/s01/s01-offer-16' and not exists (select 1 from gallery_items g where g.media_id = m.id);

insert into media (path, alt, width, height, variants, placeholder, credit)
select 'gallery/s01/s01-offer-17', 'A selected Season 01 candidate receives an offer letter beside The Believing Room''s Selected standee', 2160, 3840, '[{"w": 640, "webp": "/gallery/s01/s01-offer-17-640.webp", "avif": "/gallery/s01/s01-offer-17-640.avif"}, {"w": 1280, "webp": "/gallery/s01/s01-offer-17-1280.webp", "avif": "/gallery/s01/s01-offer-17-1280.avif"}, {"w": 1920, "webp": "/gallery/s01/s01-offer-17-1920.webp", "avif": "/gallery/s01/s01-offer-17-1920.avif"}]'::jsonb, 'data:image/webp;base64,UklGRpIAAABXRUJQVlA4IIYAAAAQBACdASoNABgAPu1mqk4ppaOiMAgBMB2JQBfnBDtJQQDyXFA6wkuZ4AD9Uot8ShwsPH6rzoECXM7ZdyBJadV2vlMRhfxXhjU6JDO+Dx2xRyb/1pxFN0f9zrSb6eIsTI0NfE/ZZph3IehjGeQYu3V8jLKvMoqSNqBKf/N4ejyNi+GaPNAAAA==', 'The Believing Room'
where not exists (select 1 from media where path = 'gallery/s01/s01-offer-17');
insert into gallery_items (media_id, caption, album, event_id, consent_ok, published, featured, sort)
select m.id, 'An offer letter, handed over in person', 'Season 01', (select id from events where slug = 'season-01'), true, true, false, 26
from media m where m.path = 'gallery/s01/s01-offer-17' and not exists (select 1 from gallery_items g where g.media_id = m.id);

insert into media (path, alt, width, height, variants, placeholder, credit)
select 'gallery/s01/s01-offer-18', 'A selected Season 01 candidate receives an offer letter beside The Believing Room''s Selected standee', 2160, 3840, '[{"w": 640, "webp": "/gallery/s01/s01-offer-18-640.webp", "avif": "/gallery/s01/s01-offer-18-640.avif"}, {"w": 1280, "webp": "/gallery/s01/s01-offer-18-1280.webp", "avif": "/gallery/s01/s01-offer-18-1280.avif"}, {"w": 1920, "webp": "/gallery/s01/s01-offer-18-1920.webp", "avif": "/gallery/s01/s01-offer-18-1920.avif"}]'::jsonb, 'data:image/webp;base64,UklGRpIAAABXRUJQVlA4IIYAAAAwBACdASoNABgAPu1iqk2ppaQiMAgBMB2JQBTihDtKJuR5T/FbJro9EYAA+pwBsytqDafZQ5J6uuTIYoy4lP9zMei8eC4c6Ctbb6knhB+pwH37GQ0rEqB7JX3HLSzn+POmLI7FRG5CGXiZx08s8n6x0G09o2PepNB06XxQGO7lBCee7AAAAA==', 'The Believing Room'
where not exists (select 1 from media where path = 'gallery/s01/s01-offer-18');
insert into gallery_items (media_id, caption, album, event_id, consent_ok, published, featured, sort)
select m.id, 'An offer letter, handed over in person', 'Season 01', (select id from events where slug = 'season-01'), true, true, false, 27
from media m where m.path = 'gallery/s01/s01-offer-18' and not exists (select 1 from gallery_items g where g.media_id = m.id);

insert into media (path, alt, width, height, variants, placeholder, credit)
select 'gallery/s01/s01-offer-19', 'A selected Season 01 candidate receives an offer letter beside The Believing Room''s Selected standee', 2160, 3840, '[{"w": 640, "webp": "/gallery/s01/s01-offer-19-640.webp", "avif": "/gallery/s01/s01-offer-19-640.avif"}, {"w": 1280, "webp": "/gallery/s01/s01-offer-19-1280.webp", "avif": "/gallery/s01/s01-offer-19-1280.avif"}, {"w": 1920, "webp": "/gallery/s01/s01-offer-19-1920.webp", "avif": "/gallery/s01/s01-offer-19-1920.avif"}]'::jsonb, 'data:image/webp;base64,UklGRo4AAABXRUJQVlA4IIIAAADwAwCdASoNABgAPu1kqU4ppaOiMAgBMB2JQBTig9W/gxoOj5Nws/wQAPqcBOEIWZZYSv6QTAZkxsYsHouena0bdIfp9rjo3A/O1uX+1YwTIr4PXahT/W8N9QNBhEGkUTuv0c26aoC9x7kxlrUuaJcM4ja4P6iwulzw3rsC4vloqAAA', 'The Believing Room'
where not exists (select 1 from media where path = 'gallery/s01/s01-offer-19');
insert into gallery_items (media_id, caption, album, event_id, consent_ok, published, featured, sort)
select m.id, 'An offer letter, handed over in person', 'Season 01', (select id from events where slug = 'season-01'), true, true, false, 28
from media m where m.path = 'gallery/s01/s01-offer-19' and not exists (select 1 from gallery_items g where g.media_id = m.id);

insert into media (path, alt, width, height, variants, placeholder, credit)
select 'gallery/s01/s01-offer-20', 'A selected Season 01 candidate receives an offer letter beside The Believing Room''s Selected standee', 2160, 3840, '[{"w": 640, "webp": "/gallery/s01/s01-offer-20-640.webp", "avif": "/gallery/s01/s01-offer-20-640.avif"}, {"w": 1280, "webp": "/gallery/s01/s01-offer-20-1280.webp", "avif": "/gallery/s01/s01-offer-20-1280.avif"}, {"w": 1920, "webp": "/gallery/s01/s01-offer-20-1920.webp", "avif": "/gallery/s01/s01-offer-20-1920.avif"}]'::jsonb, 'data:image/webp;base64,UklGRo4AAABXRUJQVlA4IIIAAADQAwCdASoNABgAPu1kqk4ppaQiMAgBMB2JYwC/OBr/+wdRi02/I1gAyw5Z4qU/6RhSXWKjkG1Uuxo+GP2hhAVTjnbISx/cy3KdzC9wqtBtiLUfPKz374APvgc2WLtkNZE2eMiN9vYoA2Ad/PMc73bIBAKuQX/eVR1J3URBIRgXJAAA', 'The Believing Room'
where not exists (select 1 from media where path = 'gallery/s01/s01-offer-20');
insert into gallery_items (media_id, caption, album, event_id, consent_ok, published, featured, sort)
select m.id, 'An offer letter, handed over in person', 'Season 01', (select id from events where slug = 'season-01'), true, true, true, 29
from media m where m.path = 'gallery/s01/s01-offer-20' and not exists (select 1 from gallery_items g where g.media_id = m.id);

insert into media (path, alt, width, height, variants, placeholder, credit)
select 'gallery/s01/s01-offer-21', 'A selected Season 01 candidate receives an offer letter beside The Believing Room''s Selected standee', 2160, 3840, '[{"w": 640, "webp": "/gallery/s01/s01-offer-21-640.webp", "avif": "/gallery/s01/s01-offer-21-640.avif"}, {"w": 1280, "webp": "/gallery/s01/s01-offer-21-1280.webp", "avif": "/gallery/s01/s01-offer-21-1280.avif"}, {"w": 1920, "webp": "/gallery/s01/s01-offer-21-1920.webp", "avif": "/gallery/s01/s01-offer-21-1920.avif"}]'::jsonb, 'data:image/webp;base64,UklGRooAAABXRUJQVlA4IH4AAADwAwCdASoNABgAPu1mq04ppaQiMAgBMB2JYwC7AB2O7Mn1unC3Qz1gAMnby3g23lXgjuegO7egnxohpwVDeIYiFw7cZFCT8/Kl/LA2m6OUKjs7banZnoB1/bWNqUpbODtj+moR9mrFfGFx03TQOPXqiFpptcDFty46VZ9ysAA=', 'The Believing Room'
where not exists (select 1 from media where path = 'gallery/s01/s01-offer-21');
insert into gallery_items (media_id, caption, album, event_id, consent_ok, published, featured, sort)
select m.id, 'An offer letter, handed over in person', 'Season 01', (select id from events where slug = 'season-01'), true, true, false, 30
from media m where m.path = 'gallery/s01/s01-offer-21' and not exists (select 1 from gallery_items g where g.media_id = m.id);

insert into media (path, alt, width, height, variants, placeholder, credit)
select 'gallery/s01/s01-offer-22', 'A selected Season 01 candidate receives an offer letter beside The Believing Room''s Selected standee', 2160, 3840, '[{"w": 640, "webp": "/gallery/s01/s01-offer-22-640.webp", "avif": "/gallery/s01/s01-offer-22-640.avif"}, {"w": 1280, "webp": "/gallery/s01/s01-offer-22-1280.webp", "avif": "/gallery/s01/s01-offer-22-1280.avif"}, {"w": 1920, "webp": "/gallery/s01/s01-offer-22-1920.webp", "avif": "/gallery/s01/s01-offer-22-1920.avif"}]'::jsonb, 'data:image/webp;base64,UklGRowAAABXRUJQVlA4IIAAAADwAwCdASoNABgAPu1kqk4ppaQiMAgBMB2JQBfnBDtJRJFBmp2H2iXAAPqcBLLD9qIJroaoH/COsJVpYkLYxF1xnZU9RXtmox9iLDY5XT/vrSrHYaRmFS+cfUPvbc+t2wZKlnTQVWwnfHQaLMju+ubIbxPdXQwvSpetAYSQQnAAAA==', 'The Believing Room'
where not exists (select 1 from media where path = 'gallery/s01/s01-offer-22');
insert into gallery_items (media_id, caption, album, event_id, consent_ok, published, featured, sort)
select m.id, 'An offer letter, handed over in person', 'Season 01', (select id from events where slug = 'season-01'), true, true, false, 31
from media m where m.path = 'gallery/s01/s01-offer-22' and not exists (select 1 from gallery_items g where g.media_id = m.id);

insert into media (path, alt, width, height, variants, placeholder, credit)
select 'gallery/s01/s01-offer-23', 'A selected Season 01 candidate receives an offer letter beside The Believing Room''s Selected standee', 2160, 3840, '[{"w": 640, "webp": "/gallery/s01/s01-offer-23-640.webp", "avif": "/gallery/s01/s01-offer-23-640.avif"}, {"w": 1280, "webp": "/gallery/s01/s01-offer-23-1280.webp", "avif": "/gallery/s01/s01-offer-23-1280.avif"}, {"w": 1920, "webp": "/gallery/s01/s01-offer-23-1920.webp", "avif": "/gallery/s01/s01-offer-23-1920.avif"}]'::jsonb, 'data:image/webp;base64,UklGRpIAAABXRUJQVlA4IIYAAAAQBACdASoNABgAPu1mqk2ppaQiMAgBMB2JQBdgA3B36uwnpSueuhEZiAD8inNsXIogD/2WBR5PsSd8Oa1cbShiWS8kM12qil/XXmc3XInVWXYO2D7vL/+dYIT3UGf64SJ7VHKOm2QIi9ody3CICqYoKllUyVUV01Ucfg1HJhNcfuA5X4cAAA==', 'The Believing Room'
where not exists (select 1 from media where path = 'gallery/s01/s01-offer-23');
insert into gallery_items (media_id, caption, album, event_id, consent_ok, published, featured, sort)
select m.id, 'An offer letter, handed over in person', 'Season 01', (select id from events where slug = 'season-01'), true, true, false, 32
from media m where m.path = 'gallery/s01/s01-offer-23' and not exists (select 1 from gallery_items g where g.media_id = m.id);

insert into media (path, alt, width, height, variants, placeholder, credit)
select 'gallery/s01/s01-offer-24', 'A selected Season 01 candidate receives an offer letter beside The Believing Room''s Selected standee', 4284, 5712, '[{"w": 640, "webp": "/gallery/s01/s01-offer-24-640.webp", "avif": "/gallery/s01/s01-offer-24-640.avif"}, {"w": 1280, "webp": "/gallery/s01/s01-offer-24-1280.webp", "avif": "/gallery/s01/s01-offer-24-1280.avif"}, {"w": 1920, "webp": "/gallery/s01/s01-offer-24-1920.webp", "avif": "/gallery/s01/s01-offer-24-1920.avif"}]'::jsonb, 'data:image/webp;base64,UklGRsgAAABXRUJQVlA4ILwAAADQBACdASoSABgAPu1iq1AppSOisBgIATAdiUAXYAFZr4FwOiKDPjkFmRF+Bs44AAD2dulrgB2ekGo1MtSxEJeclBA9oaphEx4JlkR4C49ZvAq/wb1gRiRjYRhkcSLUCew2sO77uSyMjfJNb2l2AlTHNSxCFWm+ePnXwkagSwKy+J6I5NJ3g7DxkP8rx+so4mHDVjqwrgp9M18r73fn5rvT136HDEWkA+yzp1W14Y6RALkWwvhak68rkAAAAA==', 'The Believing Room'
where not exists (select 1 from media where path = 'gallery/s01/s01-offer-24');
insert into gallery_items (media_id, caption, album, event_id, consent_ok, published, featured, sort)
select m.id, 'An offer letter, handed over in person', 'Season 01', (select id from events where slug = 'season-01'), true, true, false, 33
from media m where m.path = 'gallery/s01/s01-offer-24' and not exists (select 1 from gallery_items g where g.media_id = m.id);

insert into media (path, alt, width, height, variants, placeholder, credit)
select 'gallery/s01/s01-offer-25', 'A selected Season 01 candidate receives an offer letter beside The Believing Room''s Selected standee', 4284, 5712, '[{"w": 640, "webp": "/gallery/s01/s01-offer-25-640.webp", "avif": "/gallery/s01/s01-offer-25-640.avif"}, {"w": 1280, "webp": "/gallery/s01/s01-offer-25-1280.webp", "avif": "/gallery/s01/s01-offer-25-1280.avif"}, {"w": 1920, "webp": "/gallery/s01/s01-offer-25-1920.webp", "avif": "/gallery/s01/s01-offer-25-1920.avif"}]'::jsonb, 'data:image/webp;base64,UklGRsAAAABXRUJQVlA4ILQAAAAwBQCdASoSABgAPu1qrVCppaQiqAqpMB2JYwBVfYPYYBlSgYvJQekQuVoHCuLEq1ExAADODxJQPBXeOedN/uIo3QSxMNA4BIO4cgn13g5xsund6DxuomkDPYX+5PyMX8ErV6xEbCR1gVIBcN6b6MG9ccNobTl8E79pwGcDh3fT8pjkRcxnDOQj/S/NG/1DHPIC21vRSRToPOBDiUrnK6XPEDiRkRZ7AxIVPi3y6aOSjoAAAAA=', 'The Believing Room'
where not exists (select 1 from media where path = 'gallery/s01/s01-offer-25');
insert into gallery_items (media_id, caption, album, event_id, consent_ok, published, featured, sort)
select m.id, 'An offer letter, handed over in person', 'Season 01', (select id from events where slug = 'season-01'), true, true, false, 34
from media m where m.path = 'gallery/s01/s01-offer-25' and not exists (select 1 from gallery_items g where g.media_id = m.id);
