/* Prism LMS — Public Supabase Connection Config
 * SECURITY:
 *   - Contains ONLY the Supabase Project URL and public ANON key.
 *   - NEVER place a service_role key in frontend code.
 *   - All data access is protected by Postgres Row Level Security (RLS).
 */
window.PRISM_CONFIG = window.PRISM_CONFIG || {
  supabaseUrl: 'https://rvnlvytuneosbmdhmwug.supabase.co',
  supabaseAnonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJ2bmx2eXR1bmVvc2JtZGhtd3VnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTg3MzMzMjAsImV4cCI6MjExNDMwOTMyMH0.HPmT1ojtOZs2Q8A-a5Ij97BOyg4Cj1Zcj4AwtEsD7G4',
};
