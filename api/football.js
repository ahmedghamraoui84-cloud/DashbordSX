const API_BASE = 'https://sofascore.p.rapidapi.com';

// SofaScore / RapidAPI uses uniqueTournament ids, not API-Football league ids.
// These ids are defaults; if one league does not work, use RapidAPI playground
// to confirm its tournamentId / seasonId and update this map.
const TOURNAMENTS = {
  // Old UI ids -> SofaScore uniqueTournament ids
  '1': { name: 'World Cup', tournamentId: '16' },
  '2': { name: 'Champions League', tournamentId: '7' },
  '39': { name: 'Premier League', tournamentId: '17' },
  '140': { name: 'La Liga', tournamentId: '8' },
  '200': { name: 'Botola Pro Morocco', tournamentId: '' }
};

async function rapidFetch(path, params = {}) {
  const key = process.env.RAPIDAPI_KEY;
  const host = process.env.RAPIDAPI_HOST || 'sofascore.p.rapidapi.com';

  if (!key) {
    const err = new Error('Missing RAPIDAPI_KEY. Add it in Vercel Environment Variables.');
    err.statusCode = 500;
    throw err;
  }

  const url = new URL(`${API_BASE}${path}`);
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, v);
  });

  const upstream = await fetch(url.toString(), {
    headers: {
      'x-rapidapi-key': key,
      'x-rapidapi-host': host,
      'Content-Type': 'application/json'
    }
  });

  const text = await upstream.text();
  let json;
  try { json = JSON.parse(text); } catch { json = { raw: text }; }

  if (!upstream.ok) {
    const err = new Error(JSON.stringify(json));
    err.statusCode = upstream.status;
    throw err;
  }

  return json;
}

function statusShort(status = {}) {
  const type = String(status.type || '').toLowerCase();
  const desc = String(status.description || status.short || '').toLowerCase();
  if (type.includes('finished') || desc.includes('ended') || desc.includes('finished')) return 'FT';
  if (type.includes('inprogress') || desc.includes('1st') || desc.includes('2nd') || desc.includes('half')) return 'LIVE';
  if (type.includes('notstarted') || desc.includes('not started')) return 'NS';
  return status.short || status.description || '-';
}

function normalizeEvent(e) {
  return {
    fixture: {
      id: e.id,
      date: e.startTimestamp ? new Date(e.startTimestamp * 1000).toISOString() : new Date().toISOString(),
      status: { short: statusShort(e.status), long: e.status?.description || '' }
    },
    league: {
      id: e.tournament?.uniqueTournament?.id || e.tournament?.id,
      name: e.tournament?.name || e.tournament?.uniqueTournament?.name || 'Football'
    },
    teams: {
      home: { id: e.homeTeam?.id, name: e.homeTeam?.name || e.homeTeam?.shortName || 'Home' },
      away: { id: e.awayTeam?.id, name: e.awayTeam?.name || e.awayTeam?.shortName || 'Away' }
    },
    goals: {
      home: e.homeScore?.current ?? e.homeScore?.normaltime ?? null,
      away: e.awayScore?.current ?? e.awayScore?.normaltime ?? null
    }
  };
}

function normalizeStandings(data, leagueName) {
  const block = data.standings?.[0] || data.standing || data;
  const rows = block.rows || block.tableRows || [];
  const normalized = rows.map((r, i) => ({
    rank: r.position || r.rank || i + 1,
    team: { name: r.team?.name || r.teamName || 'Team' },
    points: r.points ?? r.totalPoints ?? 0,
    all: {
      played: r.matches ?? r.played ?? r.all?.played ?? 0,
      win: r.wins ?? r.win ?? r.all?.win ?? 0,
      draw: r.draws ?? r.draw ?? r.all?.draw ?? 0,
      lose: r.losses ?? r.loss ?? r.all?.lose ?? 0
    }
  }));
  return [{ league: { name: leagueName, standings: [normalized] } }];
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');

  const { type, league, date, seasonId, player } = req.query;

  try {
    if (type === 'fixtures') {
      const data = await rapidFetch('/matches/get-scheduled-events', { date: date || new Date().toISOString().slice(0, 10) });
      let events = data.events || data.response || [];
      const tournament = TOURNAMENTS[String(league || '')];
      if (tournament?.tournamentId) {
        events = events.filter(e => String(e.tournament?.uniqueTournament?.id || e.tournament?.id) === String(tournament.tournamentId));
      }
      return res.status(200).json({ response: events.map(normalizeEvent) });
    }

    if (type === 'live') {
      const data = await rapidFetch('/matches/get-live-events');
      const events = data.events || data.response || [];
      return res.status(200).json({ response: events.map(normalizeEvent) });
    }

    if (type === 'standings') {
      const tournament = TOURNAMENTS[String(league || '39')] || TOURNAMENTS['39'];
      if (!tournament.tournamentId) {
        return res.status(200).json({ response: [] });
      }
      // IMPORTANT: SofaScore standings usually needs a real SofaScore seasonId.
      // Put the seasonId from RapidAPI playground in the dashboard input, not 2026.
      const data = await rapidFetch('/tournaments/get-standings', {
        tournamentId: tournament.tournamentId,
        seasonId: seasonId || req.query.season,
        type: 'total'
      });
      return res.status(200).json({ response: normalizeStandings(data, tournament.name) });
    }

    if (type === 'transfers') {
      const q = player || 'Hakimi';
      // SofaScore RapidAPI plans/endpoints differ for transfers. This gives you a useful player/news search fallback.
      let rows = [];
      try {
        const data = await rapidFetch('/search/all', { q });
        const results = data.results || data.entities || data.players || [];
        rows = results.slice(0, 8).map(x => ({
          player: { name: x.entity?.name || x.name || q },
          transfers: [{ date: '', teams: { out: { name: 'SofaScore' }, in: { name: 'Search result' } }, type: 'Open news/source to confirm transfer' }]
        }));
      } catch {
        rows = [{ player: { name: q }, transfers: [{ date: '', teams: { out: { name: 'Google News' }, in: { name: 'Transfer search' } }, type: 'Use News links to confirm transfer' }] }];
      }
      return res.status(200).json({ response: rows });
    }

    return res.status(400).json({ error: 'Invalid type' });
  } catch (error) {
    return res.status(error.statusCode || 500).json({ error: error.message });
  }
}
