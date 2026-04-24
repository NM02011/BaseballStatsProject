/**
 * Data Layer Integration Test
 *
 * Fetches live data from statsapi.mlb.com and exercises every class in
 * Layers 1-4.  No mocks — real network calls only.
 *
 * Run with:  npm run test:data
 */

import { ApiResponseCache } from '../src/data/ApiResponseCache';
import { MlbApiClient } from '../src/data/MlbApiClient';
import { PlayerRepository } from '../src/data/PlayerRepository';
import { TeamRepository } from '../src/data/TeamRepository';
import { BattingStats } from '../src/stats/BattingStats';
import { PitchingStats } from '../src/stats/PitchingStats';

// ── known IDs for deterministic assertions ─────────────────────────────────
const JUDGE_ID  = 592450;   // Aaron Judge  — OF / batting
const COLE_ID   = 543037;   // Gerrit Cole  — SP / pitching
const YANKEES_ID = 147;

const hr = () => console.log('─'.repeat(60));
const ok = (msg: string) => console.log(`  ✓  ${msg}`);
const info = (msg: string) => console.log(`     ${msg}`);

async function main(): Promise<void> {
  console.log('\n╔══════════════════════════════════════════════════════════╗');
  console.log('║       BaseballStatsProject — Data Layer Test (2026)     ║');
  console.log('╚══════════════════════════════════════════════════════════╝\n');

  const client = new MlbApiClient();
  const cache  = new ApiResponseCache();
  const playerRepo = new PlayerRepository(client, cache);
  const teamRepo   = new TeamRepository(client, cache);

  let passed = 0;
  let failed = 0;

  function assert(condition: boolean, label: string): void {
    if (condition) {
      ok(label);
      passed++;
    } else {
      console.log(`  ✗  FAIL: ${label}`);
      failed++;
    }
  }

  // ── Test 1: All teams ────────────────────────────────────────────────────
  hr();
  console.log('Test 1 — TeamRepository.fetchAllTeams()');
  hr();
  const teams = await teamRepo.fetchAllTeams();
  assert(teams.length >= 30, `Fetched ${teams.length} teams (expected ≥ 30)`);

  const yankees = teams.find(t => t.getId() === YANKEES_ID);
  assert(!!yankees, 'Found New York Yankees by ID');
  assert(yankees?.getAbbreviation() === 'NYY', `Abbreviation = ${yankees?.getAbbreviation()}`);
  assert(yankees?.getSearchCategory() === 'team', 'Implements Searchable.getSearchCategory()');
  assert(yankees?.getWatchCategory() === 'team', 'Implements Watchable.getWatchCategory()');
  assert(yankees?.getWatchKey() === `team:${YANKEES_ID}`, `WatchKey = ${yankees?.getWatchKey()}`);

  info(`toSummary: ${JSON.stringify(yankees?.toSummary())}`);
  info(`Search tokens: [${yankees?.getSearchTokens().join(', ')}]`);

  const yankeesScore = yankees?.scoreAgainstQuery('yankees') ?? 0;
  assert(yankeesScore > 0, `Score for "yankees" = ${yankeesScore}`);

  // ── Test 2: Standings + Division + League ────────────────────────────────
  hr();
  console.log('Test 2 — TeamRepository.fetchStandings() → Division / League');
  hr();

  const divisions = await teamRepo.fetchStandings();
  assert(divisions.length >= 6, `Fetched ${divisions.length} divisions (expected 6)`);

  const alEast = divisions.find(d => d.getName().includes('East') && d.getLeagueId() === 103);
  assert(!!alEast, 'Found AL East division');

  const leader = alEast?.getLeader();
  assert(!!leader, `AL East leader: ${leader?.getDisplayName() ?? 'none'}`);

  const rankedTeams = alEast?.getRankedTeams() ?? [];
  assert(rankedTeams.length === 5, `AL East has ${rankedTeams.length} teams`);

  info('AL East standings:');
  for (const team of rankedTeams) {
    const s = team.getStanding();
    const gb = alEast?.getGamesBack(team) ?? '-';
    info(
      `  ${s?.getDivisionRank() ?? '?'}. ${team.getDisplayName().padEnd(28)} ` +
      `${s?.getRecord().padEnd(8) ?? '?'} .${String(Math.round((s?.getWinPct() ?? 0) * 1000)).padStart(3, '0')}  GB: ${gb}`,
    );
    // Exercise MilestoneCapable
    const thresholds = team.getMilestoneThresholds();
    assert(thresholds.length > 0, `  ${team.getDisplayName()} has ${thresholds.length} milestone thresholds`);
    const tracked = team.getTrackedStats();
    assert('wins' in tracked, `  ${team.getDisplayName()} getTrackedStats() includes wins`);
  }

  // League grouping
  const leagues = await teamRepo.fetchLeagues();
  assert(leagues.length === 2, `Fetched ${leagues.length} leagues (AL + NL)`);
  const al = leagues.find(l => l.getLeagueId() === 103);
  assert(!!al, `Found American League`);
  const alTeamsByWinPct = al?.getTeamsByWinPct() ?? [];
  assert(alTeamsByWinPct.length === 15, `AL has ${alTeamsByWinPct.length} teams in unified view`);
  info(`AL unified top team by win%: ${alTeamsByWinPct[0]?.getDisplayName()}`);

  // ── Test 3: Batter — Aaron Judge ─────────────────────────────────────────
  hr();
  console.log(`Test 3 — PlayerRepository.fetchById(${JUDGE_ID}) [Batter: Aaron Judge]`);
  hr();

  const judge = await playerRepo.fetchById(JUDGE_ID);
  assert(judge.getId() === JUDGE_ID, `Player ID = ${judge.getId()}`);
  assert(judge.getDisplayName().includes('Judge'), `Name = ${judge.getDisplayName()}`);
  assert(!judge.isPitcher(), 'isPitcher() = false');

  const batting = judge.getBattingStats();
  assert(!!batting, 'getBattingStats() is not null');

  if (batting) {
    info(`Season: ${batting.getSeason()}`);
    info(`Games played: ${batting.getGamesPlayed()}`);
    info(`AVG: ${batting.getAverage().toFixed(3)}`);
    info(`HR:  ${batting.getHomeRuns()}`);
    info(`RBI: ${batting.getRBI()}`);
    info(`OPS: ${batting.getOPS().toFixed(3)}`);

    assert(batting.getStatType() === 'batting', 'getStatType() = "batting"');
    assert(batting.getHomeRuns() > 0, `HR = ${batting.getHomeRuns()} (> 0)`);
    assert(batting.getAverage() > 0, `AVG = ${batting.getAverage().toFixed(3)} (> 0)`);
    assert(batting.computeRankableValue('homeRuns') === batting.getHomeRuns(),
      'computeRankableValue("homeRuns") matches getHomeRuns()');

    const highlighted = batting.getHighlightedStats();
    assert(highlighted.length === 4, `getHighlightedStats() returns ${highlighted.length} lines`);
    info(`Highlighted: ${highlighted.map(s => `${s.label}: ${s.value}`).join(' | ')}`);
  }

  // BaseEntity / Searchable / Watchable / MilestoneCapable checks
  assert(judge.getSearchCategory() === 'player', 'Implements Searchable');
  assert(judge.getWatchKey() === `player:${JUDGE_ID}`, `WatchKey = ${judge.getWatchKey()}`);
  const judgeScore = judge.scoreAgainstQuery('judge');
  assert(judgeScore > 0, `scoreAgainstQuery("judge") = ${judgeScore}`);
  const milestones = judge.getMilestoneThresholds();
  assert(milestones.some(m => m.statKey === 'homeRuns'), 'Has HR milestone thresholds');
  const tracked = judge.getTrackedStats();
  assert('homeRuns' in tracked, `getTrackedStats() includes homeRuns: ${tracked['homeRuns']}`);

  // ── Test 4: Pitcher — Gerrit Cole ────────────────────────────────────────
  hr();
  console.log(`Test 4 — PlayerRepository.fetchById(${COLE_ID}) [Pitcher: Gerrit Cole]`);
  hr();

  const cole = await playerRepo.fetchById(COLE_ID);
  assert(cole.getId() === COLE_ID, `Player ID = ${cole.getId()}`);
  assert(cole.getDisplayName().includes('Cole'), `Name = ${cole.getDisplayName()}`);
  assert(cole.isPitcher(), 'isPitcher() = true');

  const pitching = cole.getPitchingStats();

  // A pitcher may have no stats yet early in the season (no appearances).
  // We assert the Player is correctly identified as a pitcher either way,
  // and only run stat-level assertions when data is available.
  if (pitching) {
    info(`Season: ${pitching.getSeason()}`);
    info(`Games played: ${pitching.getGamesPlayed()}`);
    info(`ERA:   ${pitching.getERA().toFixed(2)}`);
    info(`WHIP:  ${pitching.getWHIP().toFixed(2)}`);
    info(`K:     ${pitching.getStrikeOuts()}`);
    info(`W:     ${pitching.getWins()}`);
    info(`IP:    ${pitching.getInningsPitchedDisplay()}`);

    assert(pitching.getStatType() === 'pitching', 'getStatType() = "pitching"');
    assert(pitching.computeRankableValue('strikeOuts') === pitching.getStrikeOuts(),
      'computeRankableValue("strikeOuts") matches getStrikeOuts()');

    const highlighted = pitching.getHighlightedStats();
    info(`Highlighted: ${highlighted.map(s => `${s.label}: ${s.value}`).join(' | ')}`);
  } else {
    info('No pitching stats yet for this season — skipping stat-level assertions');
    assert(cole.getStats() === null, 'getStats() correctly returns null when no season data');
  }

  // ── Test 5: Team roster ──────────────────────────────────────────────────
  hr();
  console.log(`Test 5 — PlayerRepository.fetchRosterForTeam(${YANKEES_ID}) [Yankees]`);
  hr();

  const roster = await playerRepo.fetchRosterForTeam(YANKEES_ID);
  assert(roster.length > 0, `Fetched ${roster.length} players on roster`);

  const judgeOnRoster = roster.find(p => p.getId() === JUDGE_ID);
  assert(!!judgeOnRoster, 'Aaron Judge appears on roster');
  info(`Sample roster entry: ${judgeOnRoster?.getDisplayName()} — #${judgeOnRoster?.getJerseyNumber()} ${judgeOnRoster?.getPosition()}`);

  // ── Test 6: Stat leaders ─────────────────────────────────────────────────
  hr();
  console.log('Test 6 — PlayerRepository.fetchStatLeaders("homeRuns", 5)');
  hr();

  const hrLeaders = await playerRepo.fetchStatLeaders('homeRuns', 5);
  assert(hrLeaders.length > 0, `Fetched ${hrLeaders.length} HR leaders`);
  assert(hrLeaders.some(p => p.getId() === JUDGE_ID), 'Aaron Judge in HR leaders');

  info('2026 HR Leaders (top 5):');
  hrLeaders.forEach((p, i) => info(`  ${i + 1}. ${p.getDisplayName()}`));

  // ── Test 7: Caching ──────────────────────────────────────────────────────
  hr();
  console.log('Test 7 — ApiResponseCache (second fetch should be instant)');
  hr();

  const t0 = Date.now();
  await playerRepo.fetchById(JUDGE_ID);
  const elapsed = Date.now() - t0;
  assert(elapsed < 50, `Cached fetch completed in ${elapsed}ms (< 50ms)`);

  // ── Summary ──────────────────────────────────────────────────────────────
  hr();
  const total = passed + failed;
  console.log(`\n  Results: ${passed}/${total} passed${failed > 0 ? `  (${failed} failed)` : ''}`);
  if (failed > 0) {
    console.log('\n  Some assertions failed — review output above.');
    process.exit(1);
  } else {
    console.log('\n  All assertions passed. Data layer is working correctly.\n');
  }
}

main().catch(err => {
  console.error('\nFatal error:', err);
  process.exit(1);
});
