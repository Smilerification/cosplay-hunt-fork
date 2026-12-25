-- Issues #26 and #58: the photo limits were added to schema.sql, but never
-- reached the live project. Run this once in its SQL editor.
-- Photos that are already stored are not affected.

update storage.buckets
set file_size_limit = 5242880, -- 5 MB
    allowed_mime_types = array['image/webp', 'image/jpeg']
where id = 'hunter-photos';
