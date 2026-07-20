SWITZERLAND TRAVEL COMPANION — REPLACEMENT FILES

This version restores the polished itinerary design and adds:
- shared Supabase syncing
- PIN-protected editing (PIN: 4285)
- structured confirmation parsing with editable preview
- mobile-friendly itinerary cards
- printer-friendly output
- no npm, React, or Vite build

UPLOAD TO GITHUB
1. Delete the old files in the repository, except you may keep .gitignore.
2. Upload everything from this folder, preserving:
   api/config.js
   supabase/shared-trip.sql
3. Commit the changes.
4. Vercel will redeploy automatically.

VERCEL SETTINGS
Framework Preset: Other
Build Command: blank
Output Directory: blank / override off
Install Command: blank / override off

ENVIRONMENT VARIABLES
VITE_SUPABASE_URL
VITE_SUPABASE_ANON_KEY

SUPABASE
The app expects a table named public.shared_trip.
If your current project already has that table, do not run the SQL again.
If syncing fails, run supabase/shared-trip.sql in the Supabase SQL Editor.

EDITING PIN
4285

IMPORTANT
The parser is rule-based. It organizes common flight, hotel, restaurant, and transportation confirmations into editable fields. Always review the preview before saving.
