-- =============================================================================
-- Prism LMS — Phase 2A Least-Privilege Table Grants Patch (Live Supabase Fix)
-- =============================================================================
-- Why: Newer Supabase projects do not auto-grant table privileges to `authenticated`
-- on tables created via SQL Editor. Without these grants, PostgREST returns
-- HTTP 403 (code 42501: "permission denied for table ...").
-- Security: Row Level Security (RLS) remains ENABLED on all 17 tables and
-- enforces tenant & role isolation. `anon` has ZERO direct table access.
-- =============================================================================

grant usage on schema public to anon, authenticated;

-- Ensure anon has NO direct table access (public verification uses verify_certificate RPC only)
revoke all on all tables in schema public from anon;

-- Least-privilege table grants for authenticated users (all filtered by RLS)
grant select, update on public.profiles to authenticated;
grant select, update, delete on public.organizations to authenticated;
grant select, insert, update, delete on public.memberships to authenticated;
grant select, insert, delete on public.organization_invitations to authenticated;

grant select, insert, update, delete on
  public.containers,
  public.modules,
  public.lessons,
  public.enrollments,
  public.lesson_progress,
  public.attendance_records,
  public.assignments,
  public.submissions,
  public.fee_records,
  public.certificates,
  public.community_posts,
  public.announcements
to authenticated;

grant select, insert on public.privacy_requests to authenticated;

-- Re-affirm RPC execute grants
revoke all on function public.verify_certificate(text) from public;
grant execute on function public.verify_certificate(text) to anon, authenticated;

revoke all on function public.create_organization_with_owner(text, text, char, char, text, text, jsonb) from public;
grant execute on function public.create_organization_with_owner(text, text, char, char, text, text, jsonb) to authenticated;

revoke all on function public.invite_org_member(uuid, text, text, uuid) from public;
grant execute on function public.invite_org_member(uuid, text, text, uuid) to authenticated;

revoke all on function public.accept_my_invitations() from public;
grant execute on function public.accept_my_invitations() to authenticated;

revoke all on function public.export_my_data() from public;
grant execute on function public.export_my_data() to authenticated;

revoke all on function public.request_delete_my_data() from public;
grant execute on function public.request_delete_my_data() to authenticated;
