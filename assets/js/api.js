// Both reads and writes use POST so codes and sessions stay out of request URLs.
const Api = (() => {
  async function request(payload) {
    if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) {
      throw new Error('Configure Supabase in assets/js/config.js first.');
    }
    const rpc = payload.action === 'leaderboard' ? 'golf_leaderboard' :
      payload.action === 'assignTeam' ? 'golf_assign_team' :
      payload.action === 'setDefaultSeason' ? 'golf_set_default_season' : 'golf_api';
    const response = await fetch(new URL('/rest/v1/rpc/' + rpc, SUPABASE_URL), {
      method: 'POST',
      cache: 'no-store',
      headers: { apikey: SUPABASE_PUBLISHABLE_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ payload })
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.message || 'Golf Scores request failed.');
    return result;
  }
  return { get: request, post: request };
})();
