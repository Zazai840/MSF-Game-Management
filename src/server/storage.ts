import pg from 'pg';
import { countQueries } from './timing.js';
/**
 * Opens a PostgreSQL pool, logs idle connection errors, and initializes the application schema.
 * @param databaseUrl PostgreSQL connection URL.
 * @param resetTestDay Clear day, sign-in, profile, and settings data; only generated test database names are allowed.
 * @returns The initialized pool, which the caller must close with `end()`.
 */
export async function openDatabase(databaseUrl: string, resetTestDay = false) {
  const pool = new pg.Pool({connectionString: databaseUrl});
  countQueries(pool);
  // Postgres can drop an idle connection (a restart or maintenance); the pool discards it and connects afresh, but an
  // unhandled 'error' event would crash the server.
  pool.on('error', error => console.error('Database connection lost:', error.message));
  if (resetTestDay && !/^msf_spec22_\d+_(test|e2e)$/.test(new URL(databaseUrl).pathname.slice(1))) {
    await pool.end();
    throw new Error('Refusing to reset a non-test database');
  }
  await pool.query(`
    CREATE TABLE IF NOT EXISTS olympics_days (
      id uuid PRIMARY KEY, lead_code text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(), active boolean NOT NULL DEFAULT true
    );
    CREATE UNIQUE INDEX IF NOT EXISTS one_active_day ON olympics_days(active) WHERE active;
    -- Olympics settings: one row, made when the owner starts the first day and kept by Start new day.
    CREATE TABLE IF NOT EXISTS olympics_settings (
      id boolean PRIMARY KEY DEFAULT true CHECK (id), password text NOT NULL, password_version integer NOT NULL DEFAULT 1
    );
    -- Profiles last all of 2026: never renamed or deleted. The name is stored tidied, so lower(name) is its unique form.
    CREATE TABLE IF NOT EXISTS profiles (
      id uuid PRIMARY KEY, name text NOT NULL, secret_hash text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE UNIQUE INDEX IF NOT EXISTS profile_name ON profiles(lower(name));
    -- One row per profile per Olympics day; the name is the profile's (profiles are never renamed).
    CREATE TABLE IF NOT EXISTS sign_ins (
      id uuid PRIMARY KEY, day_id uuid NOT NULL REFERENCES olympics_days(id), profile_id uuid NOT NULL REFERENCES profiles(id),
      name text NOT NULL, level text NOT NULL CHECK (level IN ('Volunteer','Lead')),
      owner boolean NOT NULL DEFAULT false, token_hash text NOT NULL UNIQUE, signed_out boolean NOT NULL DEFAULT false,
      signed_in_at timestamptz NOT NULL DEFAULT now(), password_version integer NOT NULL DEFAULT 1, UNIQUE(day_id, profile_id)
    );
    -- Older builds had a Scoring team role; those people are leads now. Safe on every start.
    UPDATE sign_ins SET level='Lead' WHERE level='Scoring team';
    ALTER TABLE sign_ins DROP CONSTRAINT IF EXISTS sign_ins_level_check;
    ALTER TABLE sign_ins ADD CONSTRAINT sign_ins_level_check CHECK (level IN ('Volunteer','Lead'));
    -- The role the phone last reported (ADR 0007): information for leads, never a hold. Null until it reports one.
    ALTER TABLE sign_ins ADD COLUMN IF NOT EXISTS reported_role text;
    ALTER TABLE sign_ins DROP CONSTRAINT IF EXISTS sign_ins_reported_role_check;
    ALTER TABLE sign_ins ADD CONSTRAINT sign_ins_reported_role_check CHECK (reported_role IN ('start','finish','timer','recorder','lead'));
    -- That's me: Join moves a profile to a new phone at once (ADR 0006), written as an approved row with the new secret;
    -- the old phone's session token is kept so its next request is told the profile moved. Older builds also left waiting rows.
    CREATE TABLE IF NOT EXISTS profile_requests (
      id uuid PRIMARY KEY, day_id uuid NOT NULL REFERENCES olympics_days(id), profile_id uuid NOT NULL REFERENCES profiles(id),
      secret_hash text NOT NULL UNIQUE, status text NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting','approved','declined','cancelled')),
      moved_token_hash text, created_at timestamptz NOT NULL DEFAULT now()
    );
    -- Set when the waiting phone has read its approved answer, which is handed out once.
    ALTER TABLE profile_requests ADD COLUMN IF NOT EXISTS delivered boolean NOT NULL DEFAULT false;
    -- Older builds stored a confirmed event list; the step gated nothing and is gone (spec #250).
    ALTER TABLE olympics_days DROP COLUMN IF EXISTS events_confirmed;
    ALTER TABLE olympics_days ADD COLUMN IF NOT EXISTS revision bigint NOT NULL DEFAULT 0;
    ALTER TABLE olympics_days ADD COLUMN IF NOT EXISTS exported_at timestamptz;
    ALTER TABLE olympics_days ADD COLUMN IF NOT EXISTS exported_revision bigint;
    -- This day (spec #250): Year is the current year when a day is made (the live day too), Region and Day start empty.
    ALTER TABLE olympics_days ADD COLUMN IF NOT EXISTS year integer NOT NULL DEFAULT EXTRACT(YEAR FROM now() AT TIME ZONE 'UTC');
    ALTER TABLE olympics_days ADD COLUMN IF NOT EXISTS region text CHECK (region IN ('North','South','National'));
    ALTER TABLE olympics_days ADD COLUMN IF NOT EXISTS day_number integer CHECK (day_number BETWEEN 1 AND 5);
    CREATE TABLE IF NOT EXISTS events (
      id uuid PRIMARY KEY, day_id uuid NOT NULL REFERENCES olympics_days(id),
      code text NOT NULL, name text NOT NULL,
      section text NOT NULL CHECK (section IN ('Boy Beavers','Girl Beavers','Boy Cubs','Girl Cubs','Boy Scouts','Girl Scouts')),
      format text NOT NULL CHECK (format IN ('heats','timed')),
      enabled boolean NOT NULL DEFAULT true, programme_order integer NOT NULL,
      UNIQUE(day_id,code)
    );
    -- A relay is run by relay teams. Only a new day's seeded relays have the mark: the add-event route never sets it.
    ALTER TABLE events ADD COLUMN IF NOT EXISTS relay boolean NOT NULL DEFAULT false;
    -- An event's type is Home's tab: races, hurdles or relays. A relay is run by relay teams; only a new day's seeded relays
    -- are relays (the add-event route never makes one). Events from before types were stored get one once, from the relay
    -- mark or a Hurdles name; nothing reads the name after that.
    ALTER TABLE events ADD COLUMN IF NOT EXISTS type text;
    UPDATE events SET type=CASE WHEN relay THEN 'relays' WHEN name ILIKE '%hurdles%' THEN 'hurdles' ELSE 'races' END WHERE type IS NULL;
    ALTER TABLE events ALTER COLUMN type SET NOT NULL;
    -- An older build still answering during a deploy adds events without a type: those are Races (it never adds a relay).
    ALTER TABLE events ALTER COLUMN type SET DEFAULT 'races';
    ALTER TABLE events DROP CONSTRAINT IF EXISTS events_type_check;
    ALTER TABLE events ADD CONSTRAINT events_type_check CHECK (type IN ('races','hurdles','relays'));
    -- The type replaces the relay mark: nothing reads relay now. It is kept, in step with type, only for an older build
    -- still answering during a deploy; drop it in a later release.
    ALTER TABLE events DROP CONSTRAINT IF EXISTS events_relay_is_type;
    ALTER TABLE events ADD CONSTRAINT events_relay_is_type CHECK (relay = (type='relays'));
    -- An event's zone and what its result measures (shared/day.ts). Events from before zones are running events timed on a clock;
    -- an older build still answering during a deploy adds events without them, which reads the same.
    ALTER TABLE events ADD COLUMN IF NOT EXISTS zone text NOT NULL DEFAULT 'running';
    ALTER TABLE events DROP CONSTRAINT IF EXISTS events_zone_check;
    ALTER TABLE events ADD CONSTRAINT events_zone_check CHECK (zone IN ('running','jumping'));
    ALTER TABLE events ADD COLUMN IF NOT EXISTS measure text NOT NULL DEFAULT 'time';
    ALTER TABLE events DROP CONSTRAINT IF EXISTS events_measure_check;
    ALTER TABLE events ADD CONSTRAINT events_measure_check CHECK (measure IN ('time','count','cm','height'));
    -- High Jump, bar by bar (shared/high-jump.ts): the bar's height now, and every try at it in the order recorded.
    -- A try is never changed, only taken back (the last one of a child at the bar now), so the order is the record.
    CREATE TABLE IF NOT EXISTS high_jump_bars (event_id uuid PRIMARY KEY REFERENCES events(id) ON DELETE CASCADE, height integer NOT NULL);
    CREATE TABLE IF NOT EXISTS high_jump_tries (
      id uuid PRIMARY KEY, sequence bigint GENERATED ALWAYS AS IDENTITY UNIQUE,
      event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE, wristband integer NOT NULL, height integer NOT NULL,
      cleared boolean NOT NULL, recorded_by text NOT NULL, recorded_at timestamptz NOT NULL DEFAULT clock_timestamp()
    );
    CREATE INDEX IF NOT EXISTS high_jump_tries_event ON high_jump_tries(event_id,wristband);
    CREATE TABLE IF NOT EXISTS races (
      id uuid PRIMARY KEY, day_id uuid NOT NULL REFERENCES olympics_days(id), event_id uuid NOT NULL REFERENCES events(id),
      kind text NOT NULL CHECK (kind IN ('heat','final','race')), number integer NOT NULL,
      checked_in_at timestamptz NOT NULL DEFAULT now(), deleted boolean NOT NULL DEFAULT false,
      delete_reason text, request_id text, original_runners jsonb,
      UNIQUE(day_id,request_id)
    );
    -- A number is unique among an event's live races of a kind: a deleted race may share it (the next heat is the
    -- highest live one + 1). Older builds made it unique over every row, from a per-event counter that only went up.
    ALTER TABLE races DROP CONSTRAINT IF EXISTS races_event_id_kind_number_key;
    CREATE UNIQUE INDEX IF NOT EXISTS live_race_number ON races(event_id,kind,number) WHERE NOT deleted;
    DROP TABLE IF EXISTS race_counters;
    -- When a race was deleted, shown on its Deleted races row. Races deleted before it was stored have none.
    ALTER TABLE races ADD COLUMN IF NOT EXISTS deleted_at timestamptz;
    -- A race is in progress until it saves itself (every step done), which is who and when.
    ALTER TABLE races ADD COLUMN IF NOT EXISTS state text NOT NULL DEFAULT 'in progress' CHECK (state IN ('in progress','saved'));
    -- A relay race the old race screen left waiting on Submit presses carries on as an ordinary race-flow race: it keeps
    -- every entry, and its steps start not done, so its people mark them done again and it saves itself.
    UPDATE races SET state='in progress' WHERE state='submitted';
    ALTER TABLE races DROP CONSTRAINT IF EXISTS races_state_check;
    ALTER TABLE races ADD CONSTRAINT races_state_check CHECK (state IN ('in progress','saved'));
    ALTER TABLE races ADD COLUMN IF NOT EXISTS saved_at timestamptz;
    ALTER TABLE races ADD COLUMN IF NOT EXISTS saved_by text;
    CREATE TABLE IF NOT EXISTS race_finals (
      race_id uuid PRIMARY KEY REFERENCES races(id) ON DELETE CASCADE, entries jsonb NOT NULL
    );
    -- Attendance is now a live Here / Absent list with no confirm step; older builds stored that confirm here.
    ALTER TABLE race_finals DROP COLUMN IF EXISTS presence_confirmed;
    ALTER TABLE race_finals ADD COLUMN IF NOT EXISTS generation text NOT NULL DEFAULT '';
    ALTER TABLE race_finals ADD COLUMN IF NOT EXISTS additional_entries jsonb NOT NULL DEFAULT '[]';
    CREATE TABLE IF NOT EXISTS race_parts (
      race_id uuid NOT NULL REFERENCES races(id) ON DELETE CASCADE,
      part text NOT NULL CHECK (part IN ('runners','finish','times')), version integer NOT NULL DEFAULT 0,
      value jsonb, saved_at timestamptz, saved_by uuid REFERENCES sign_ins(id),
      PRIMARY KEY(race_id,part)
    );
    -- The race flow's step done mark: who marked the part done (That's everyone, Save the order, No more finishers) and when.
    ALTER TABLE race_parts ADD COLUMN IF NOT EXISTS done_at timestamptz;
    ALTER TABLE race_parts ADD COLUMN IF NOT EXISTS done_by uuid REFERENCES sign_ins(id) ON DELETE SET NULL;
    CREATE TABLE IF NOT EXISTS race_part_history (
      race_id uuid NOT NULL REFERENCES races(id) ON DELETE CASCADE,
      part text NOT NULL CHECK (part IN ('runners','finish','times')), version integer NOT NULL,
      value jsonb, runners jsonb NOT NULL, PRIMARY KEY(race_id,part,version)
    );
    -- Set on the rows written when a race is saved: who held the part's job then.
    ALTER TABLE race_part_history ADD COLUMN IF NOT EXISTS held_by text;
    -- Lead corrections name the lead. Rows an older build kept per tap have no time.
    ALTER TABLE race_part_history ADD COLUMN IF NOT EXISTS corrected_by text;
    ALTER TABLE race_part_history ADD COLUMN IF NOT EXISTS saved_at timestamptz;
    ALTER TABLE race_part_history ALTER COLUMN saved_at SET DEFAULT clock_timestamp();
    -- One writer per job leaves no competing saves: older builds kept them here (ADR 0001).
    DROP TABLE IF EXISTS race_part_saves;
    CREATE TABLE IF NOT EXISTS runner_rulings (
      race_id uuid NOT NULL REFERENCES races(id) ON DELETE CASCADE,
      entry_id text NOT NULL, disqualification jsonb,
      PRIMARY KEY(race_id,entry_id)
    );
    ALTER TABLE runner_rulings ADD COLUMN IF NOT EXISTS warning_checks jsonb NOT NULL DEFAULT '[]';
    ALTER TABLE runner_rulings ADD COLUMN IF NOT EXISTS not_counted boolean NOT NULL DEFAULT false;
    ALTER TABLE runner_rulings ADD COLUMN IF NOT EXISTS added_at_finish_checked boolean NOT NULL DEFAULT false;
    ALTER TABLE runner_rulings ADD COLUMN IF NOT EXISTS added_at_finish_checked_by jsonb;
    CREATE TABLE IF NOT EXISTS audit_notes (
      id uuid PRIMARY KEY, sequence_number bigint GENERATED ALWAYS AS IDENTITY UNIQUE,
      day_id uuid NOT NULL REFERENCES olympics_days(id), event_id uuid REFERENCES events(id),
      action text NOT NULL, actor_name text NOT NULL, occurred_at timestamptz NOT NULL DEFAULT clock_timestamp(),
      message text NOT NULL, comment text, touches jsonb NOT NULL
    );
    CREATE INDEX IF NOT EXISTS event_audit_order ON audit_notes(event_id,sequence_number DESC);
    -- An event's phase (shared/event-phase.ts). Older builds kept a row per complete stage in event_stages: each
    -- event with such rows takes its phase from them once, and the rows stay aside under another name. An older
    -- build that runs again later (a roll back) makes the table anew, so the copy set aside before gives way.
    ALTER TABLE events ADD COLUMN IF NOT EXISTS phase text NOT NULL DEFAULT 'racing' CHECK (phase IN ('racing','final','medals','no final'));
    -- The podium (shared/added-mark.ts) the scoring team marked Added, with who and when; reopening the medals leaves it with an empty podium, so it reads as changed.
    ALTER TABLE events ADD COLUMN IF NOT EXISTS added_podium text;
    ALTER TABLE events ADD COLUMN IF NOT EXISTS added_by text;
    ALTER TABLE events ADD COLUMN IF NOT EXISTS added_at timestamptz;
    DO $$ BEGIN IF to_regclass('event_stages') IS NOT NULL THEN
      UPDATE events e SET phase=CASE
        WHEN EXISTS(SELECT 1 FROM event_stages s WHERE s.event_id=e.id AND s.stage='no-final') THEN 'no final'
        WHEN EXISTS(SELECT 1 FROM event_stages s WHERE s.event_id=e.id AND s.stage IN ('event','final')) THEN 'medals'
        WHEN EXISTS(SELECT 1 FROM event_stages s WHERE s.event_id=e.id AND s.stage='heats') THEN 'final'
        ELSE 'racing' END WHERE EXISTS(SELECT 1 FROM event_stages s WHERE s.event_id=e.id);
      DROP TABLE IF EXISTS event_stages_before_phase;
      ALTER TABLE event_stages RENAME TO event_stages_before_phase;
    END IF; END $$;
    -- No part of the race flow has holds (ADR 0003), nor Submit presses: older builds kept them for relays here.
    DROP TABLE IF EXISTS job_holds;
    DROP TABLE IF EXISTS submit_presses;
    -- A relay's teams: one row per team, made by typing it into a heat, numbered within the relay and never renumbered.
    -- Legs are four {wristband,warnings} in leg order. A team an older build removed keeps its row, so its number is never
    -- used again; teams an older build typed ahead are rows in no race, still to run.
    CREATE TABLE IF NOT EXISTS relay_teams (
      id uuid PRIMARY KEY, event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
      number integer NOT NULL, legs jsonb NOT NULL, removed boolean NOT NULL DEFAULT false, version integer NOT NULL DEFAULT 1,
      UNIQUE(event_id,number)
    );
    -- Who last changed a team, named in a late Save's refusal.
    ALTER TABLE relay_teams ADD COLUMN IF NOT EXISTS changed_by text;
    -- Whose profile last changed a team, so a late Save names someone else but not this person; the name stays for display.
    -- Older rows take the profile of that name (profile names are unique and never change).
    ALTER TABLE relay_teams ADD COLUMN IF NOT EXISTS changed_by_profile uuid REFERENCES profiles(id);
    UPDATE relay_teams t SET changed_by_profile=p.id FROM profiles p WHERE t.changed_by_profile IS NULL AND t.changed_by IS NOT NULL AND lower(p.name)=lower(t.changed_by);
    -- Nothing marks a team as being changed any more: older builds kept "is changing this team" here.
    ALTER TABLE relay_teams DROP COLUMN IF EXISTS changing_by, DROP COLUMN IF EXISTS changing_since;
    -- A relay heat has no per-child Here: every child of a team in it is here. Older builds marked each child by a tap,
    -- so a heat not saved yet has every filled leg marked here. Saved races keep their marks (a team that ran short
    -- stays in To check), and a final's team is here whole already. Changes nothing once done.
    UPDATE race_parts p SET value=(SELECT jsonb_agg(CASE WHEN jsonb_typeof(entry->'legs')='array' THEN jsonb_set(entry,'{legs}',
        (SELECT jsonb_agg(leg || jsonb_build_object('here',jsonb_typeof(leg->'wristband')='number') ORDER BY i) FROM jsonb_array_elements(entry->'legs') WITH ORDINALITY AS l(leg,i)))
      ELSE entry END ORDER BY n) FROM jsonb_array_elements(p.value) WITH ORDINALITY AS e(entry,n))
    FROM races r WHERE r.id=p.race_id AND p.part='runners' AND r.kind<>'final' AND r.state<>'saved' AND jsonb_typeof(p.value)='array'
      AND EXISTS (SELECT 1 FROM jsonb_array_elements(p.value) entry, jsonb_array_elements(CASE WHEN jsonb_typeof(entry->'legs')='array' THEN entry->'legs' ELSE '[]' END) leg
        WHERE jsonb_typeof(leg->'wristband')='number' AND leg->'here'<>'true'::jsonb);
    -- A jumping event's tries (Speed Bounce, Long Jump): one row per child per try, 1 or 2. A null value is a Foul. Warnings are
    -- the ones computed when the try was saved, with the recorder's Keep (shared/jump-tries.ts).
    CREATE TABLE IF NOT EXISTS jump_tries (
      event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
      wristband integer NOT NULL, try_no smallint NOT NULL CHECK (try_no IN (1,2)),
      value integer CHECK (value IS NULL OR value >= 0), warnings jsonb NOT NULL DEFAULT '[]',
      by_name text NOT NULL, at timestamptz NOT NULL DEFAULT clock_timestamp(),
      PRIMARY KEY(event_id,wristband,try_no)
    );
    CREATE TABLE IF NOT EXISTS tie_settlements (
      event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
      tie_id text NOT NULL, settlement jsonb NOT NULL,
      PRIMARY KEY(event_id,tie_id)
    );
  `);
  if (resetTestDay) await pool.query('TRUNCATE sign_ins, olympics_days, profiles, olympics_settings CASCADE');
  return pool;
}
