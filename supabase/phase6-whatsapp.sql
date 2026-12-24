-- Add WhatsApp number field to listings
alter table listings add column if not exists poster_whatsapp text;
