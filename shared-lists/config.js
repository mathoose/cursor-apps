/* Joint list sync settings.
   GitHub Pages cannot run shared-lists/server.mjs.
   The old Supabase project (nhgvockbcuwacwwoqsiq) was deleted — that hostname
   does not exist — so the URL and key below stay empty until a new project
   is connected. The app ignores that retired host if it is pasted back in.

   To sync both phones from the GitHub Pages app:
   1. Create a Supabase project.
   2. Run shared-lists/supabase-household.sql in the SQL editor.
   3. Paste the project URL and the anon / publishable key here.

   apiUrl is only for a running list server (the Cursor published app or
   node server.mjs). Leave it empty on GitHub Pages. */
window.SHARED_LISTS_CONFIG = {
  supabaseUrl: "",
  supabaseAnonKey: "",
  apiUrl: ""
};
