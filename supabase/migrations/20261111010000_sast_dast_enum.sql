-- New scan types. Run this file to completion before 20261111020000.
ALTER TYPE public.target_type ADD VALUE IF NOT EXISTS 'sast';
ALTER TYPE public.target_type ADD VALUE IF NOT EXISTS 'dast';
ALTER TYPE public.scan_status ADD VALUE IF NOT EXISTS 'stopped';
