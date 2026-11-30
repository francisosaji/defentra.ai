-- Add 'network' to the target_type enum
ALTER TYPE public.target_type ADD VALUE IF NOT EXISTS 'network';

-- Add compliance framework column on scans (nullable)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'scans' AND column_name = 'compliance_framework'
  ) THEN
    ALTER TABLE public.scans ADD COLUMN compliance_framework text;
  END IF;
END $$;