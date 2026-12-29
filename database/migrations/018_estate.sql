-- v3 migration 018: PHYSI Estate — the campus directory made physical.
-- Schools are houses, departments are the rooms inside them, venues are
-- first-class places on the estate grounds, and every Creator ruling is
-- recorded anonymously (no identity column — the Seal is the signature).
CREATE TABLE IF NOT EXISTS physi_venues (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'hall' CHECK (kind IN ('hall','lecture_theatre','lab','clinic','gate','field','hostel')),
  school_id UUID REFERENCES physi_schools(id) ON DELETE SET NULL,
  created_by UUID REFERENCES physi_users(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','verified','rejected')),
  verified_by UUID REFERENCES physi_users(id) ON DELETE SET NULL,
  verified_at TIMESTAMPTZ,
  rejection_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS physi_venues_status_idx ON physi_venues (status);
CREATE INDEX IF NOT EXISTS physi_venues_name_idx ON physi_venues (lower(name));
CREATE INDEX IF NOT EXISTS physi_venues_school_idx ON physi_venues (school_id);
CREATE UNIQUE INDEX IF NOT EXISTS physi_venues_name_uidx ON physi_venues (lower(name), COALESCE(school_id::text, ''));

CREATE TABLE IF NOT EXISTS physi_creator_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  action TEXT NOT NULL CHECK (action IN (
    'school_verified','school_rejected','dispute_resolved',
    'venue_verified','venue_rejected','venue_added','note_left'
  )),
  target_type TEXT NOT NULL CHECK (target_type IN ('school','department','dispute','venue','estate')),
  target_id UUID,
  target_label TEXT NOT NULL,
  note TEXT,
  seal TEXT NOT NULL DEFAULT '✦',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS physi_creator_log_created_idx ON physi_creator_log (created_at DESC);
CREATE INDEX IF NOT EXISTS physi_creator_log_action_idx ON physi_creator_log (action);
