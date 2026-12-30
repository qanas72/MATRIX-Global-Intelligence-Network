import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createClient } from '@supabase/supabase-js';
import './style.css';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const supabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;

function App() {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [agentStats, setAgentStats] = useState(null);
  const [leaderboard, setLeaderboard] = useState([]);
  const [leaderboardBusy, setLeaderboardBusy] = useState(false);
  const [leaderboardNotice, setLeaderboardNotice] = useState('');
  const [squads, setSquads] = useState([]);
  const [squadsBusy, setSquadsBusy] = useState(false);
  const [squadName, setSquadName] = useState('');
  const [squadDescription, setSquadDescription] = useState('');
  const [squadNotice, setSquadNotice] = useState('');
  const [squadOperations, setSquadOperations] = useState([]);
  const [squadMissionOptions, setSquadMissionOptions] = useState([]);
  const [squadMissionId, setSquadMissionId] = useState('');
  const [squadRequiredAgents, setSquadRequiredAgents] = useState(2);
  const [rewardsCatalog, setRewardsCatalog] = useState([]);
  const [myRewardClaims, setMyRewardClaims] = useState([]);
  const [empcLedger, setEmpcLedger] = useState([]);
  const [rewardSummary, setRewardSummary] = useState(null);
  const [myBadges, setMyBadges] = useState([]);
  const [rewardWallet, setRewardWallet] = useState('');
  const [rewardBusy, setRewardBusy] = useState(false);
  const [rewardNotice, setRewardNotice] = useState('');
  const [vaultData, setVaultData] = useState(null);
  const [vaultBusy, setVaultBusy] = useState(false);
  const [vaultNotice, setVaultNotice] = useState('');
  const [selectedVaultItem, setSelectedVaultItem] = useState(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [inviteCode, setInviteCode] = useState(() => new URLSearchParams(window.location.search).get('invite')?.toUpperCase() || '');
  const [referral, setReferral] = useState(null);
  const [referralNotice, setReferralNotice] = useState('');
  const [referralBusy, setReferralBusy] = useState(false);
  const [authMode, setAuthMode] = useState('signin');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [missions, setMissions] = useState([]);
  const [selectedMission, setSelectedMission] = useState(null);
  const [activeStage, setActiveStage] = useState(null);
  const [missionStages, setMissionStages] = useState([]);
  const [answer, setAnswer] = useState('');
  const [missionBusy, setMissionBusy] = useState(false);
  const [missionNotice, setMissionNotice] = useState('');
  const [currentPage, setCurrentPage] = useState(() => new URLSearchParams(window.location.search).get('page') || 'home');
  function navigatePage(event, page) {
    if (event) event.preventDefault();
    const next = page || 'home';
    const url = new URL(window.location.href);
    if (next === 'home') url.searchParams.delete('page');
    else url.searchParams.set('page', next);
    url.hash = '';
    window.history.pushState({}, '', url);
    setCurrentPage(next);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }
  useEffect(() => {
    const syncPage = () => setCurrentPage(new URLSearchParams(window.location.search).get('page') || 'home');
    window.addEventListener('popstate', syncPage);
    return () => window.removeEventListener('popstate', syncPage);
  }, []);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const incoming = new URLSearchParams(window.location.search).get('invite');
    if (incoming) {
      const clean = incoming.trim().toUpperCase();
      setInviteCode(clean);
    }
  }, []);

  useEffect(() => {
    if (!supabase || !session?.user) { setProfile(null); setAgentStats(null); setReferral(null); return; }
    let active = true;
    async function loadReferral() {
      const [codeResult, countResult, xpResult] = await Promise.all([
        supabase.rpc('create_my_matrix_invite'),
        supabase.from('invite_redemptions').select('id', { count: 'exact', head: true }).eq('inviter_id', session.user.id),
        supabase.from('point_ledger').select('amount').eq('user_id', session.user.id).eq('transaction_type', 'referral_invite')
      ]);
      if (!active) return;
      if (!codeResult.error && codeResult.data?.code) {
        const shareUrl = `${window.location.origin}${window.location.pathname}?invite=${encodeURIComponent(codeResult.data.code)}#access`;
        setReferral({ code: codeResult.data.code, link: shareUrl, invites: countResult.count || 0, xp: (xpResult.data || []).reduce((sum, row) => sum + Number(row.amount || 0), 0) });
      } else setReferralNotice(codeResult.error?.message || 'Referral link is not available yet.');
    }
    loadReferral();
    async function redeemPendingInvite() {
      const pending = localStorage.getItem('matrix_pending_invite');
      if (!pending || referralBusy) return;
      setReferralBusy(true);
      const { error } = await supabase.rpc('redeem_matrix_invite', { p_code: pending });
      if (!error) {
        localStorage.removeItem('matrix_pending_invite');
        setReferralNotice('INVITATION VERIFIED. Your inviter has received referral XP.');
      } else if (/already been used|already used/i.test(error.message || '')) {
        localStorage.removeItem('matrix_pending_invite');
      } else setReferralNotice(error.message || 'Invitation verification is pending.');
      setReferralBusy(false);
    }
    redeemPendingInvite();
    return () => { active = false; };
  }, [session]);

  useEffect(() => {
    if (!supabase || !session?.user) { setProfile(null); setAgentStats(null); return; }
    let active = true;
    Promise.all([
      supabase.from('profiles').select('codename, display_name, agent_code').eq('id', session.user.id).maybeSingle(),
      supabase.rpc('get_my_agent_progress')
    ]).then(([profileResult, progressResult]) => {
      if (!active) return;
      setProfile(profileResult.data);
      setAgentStats(progressResult.data || null);
    });
    return () => { active = false; };
  }, [session]);

  useEffect(() => {
    if (currentPage !== 'rankings') return;
    if (!supabase || !session?.user) {
      setLeaderboard([]);
      setLeaderboardNotice('SIGN IN TO VIEW THE GLOBAL AGENT RANKINGS.');
      return;
    }
    let active = true;
    setLeaderboardBusy(true);
    setLeaderboardNotice('');
    supabase.rpc('get_matrix_global_leaderboard').then(({ data, error }) => {
      if (!active) return;
      setLeaderboard(data || []);
      setLeaderboardNotice(error ? (error.message || 'RANKING DATA UNAVAILABLE.') : '');
      setLeaderboardBusy(false);
    });
    return () => { active = false; };
  }, [session, currentPage]);

  useEffect(() => {
    if (currentPage !== 'squads' || !session?.user || !supabase) return;
    let active = true;
    setSquadsBusy(true);
    Promise.all([
      supabase.rpc('get_matrix_squads'),
      supabase.rpc('get_my_squad_operations'),
      supabase.from('missions').select('id,title,summary,difficulty,points_reward').eq('status','published').order('created_at',{ascending:false}).limit(30)
    ]).then(([squadResult, operationResult, missionResult]) => {
      if (!active) return;
      setSquads(squadResult.data || []);
      setSquadOperations(operationResult.data || []);
      setSquadMissionOptions(missionResult.data || []);
      setSquadNotice(squadResult.error || operationResult.error || missionResult.error
        ? (squadResult.error || operationResult.error || missionResult.error).message : '');
      setSquadsBusy(false);
    });
    return () => { active = false; };
  }, [session, currentPage]);

  useEffect(() => {
    if (currentPage !== 'rewards' || !session?.user || !supabase) return;
    let active = true;
    setRewardBusy(true);
    Promise.all([
      supabase.from('matrix_rewards_catalog').select('id,reward_type,title,description,amount_base_units,required_points,max_supply,status').eq('status','active').order('created_at',{ascending:false}),
      supabase.from('reward_claims').select('id,reward_type,amount_base_units,status,destination_wallet,payout_reference,created_at,reward_id').order('created_at',{ascending:false}).limit(30),
      supabase.rpc('get_my_matrix_reward_summary'),
      supabase.from('user_badges').select('badge_code,awarded_at').order('awarded_at',{ascending:false})
    ]).then(([catalog,claims,summary,badges])=>{
      if(!active)return;
      const error=catalog.error||claims.error||summary.error||badges.error;
      setRewardsCatalog(catalog.data||[]);
      setMyRewardClaims(claims.data||[]);
      setRewardSummary(summary.data?.[0] || null);
      setEmpcLedger([]);
      setMyBadges(badges.data||[]);
      setRewardNotice(error?error.message:'');
      setRewardBusy(false);
    });
    return ()=>{active=false;};
  },[session,currentPage]);

  useEffect(() => {
    if (currentPage !== 'vault') return;
    if (!session?.user || !supabase) { setVaultData(null); setVaultNotice('SIGN IN TO ACCESS THE VAULT.'); return; }
    let active = true;
    setVaultBusy(true);
    supabase.rpc('get_matrix_vault').then(({data,error})=>{
      if(!active)return;
      setVaultData(data||null);
      setVaultNotice(error ? error.message : '');
      setVaultBusy(false);
    });
    return ()=>{active=false;};
  },[session,currentPage]);

  useEffect(() => {
    if (!supabase) return;
    supabase.from('missions').select('id,title,summary,description,difficulty,points_reward,status').eq('status','published').order('created_at',{ascending:false}).limit(3)
      .then(({ data }) => setMissions(data || []));
  }, []);

  async function openMission(mission) {
    if (!session) { setNotice('Sign in to access mission operations.'); navigatePage(null, 'profile'); return; }
    setMissionBusy(true); setMissionNotice('Loading mission briefing...'); setSelectedMission(mission); setActiveStage(null); setAnswer('');
    const [stageResult, attemptResult] = await Promise.all([
      supabase.from('mission_stages').select('id,title,instructions,points_reward,stage_order')
        .eq('mission_id', mission.id).order('stage_order'),
      supabase.from('mission_attempts').select('stage_id')
        .eq('mission_id', mission.id).eq('result', 'correct')
    ]);
    const stages = stageResult.data || [];
    const completedIds = new Set((attemptResult.data || []).map(item => item.stage_id));
    const nextStage = stages.find(stage => !completedIds.has(stage.id)) || null;
    setMissionStages(stages);
    setActiveStage(nextStage);
    setMissionNotice(stageResult.error || attemptResult.error
      ? (stageResult.error || attemptResult.error).message
      : !stages.length ? 'No mission stage is configured yet.'
      : nextStage ? 'Briefing decrypted. Complete each stage in sequence.'
      : 'All stages in this mission are already completed.');
    setMissionBusy(false);
  }

  async function submitAnswer(e) {
    e.preventDefault();
    if (!activeStage || !answer.trim()) return;
    setMissionBusy(true); setMissionNotice('Validating response...');
    const { data, error } = await supabase.rpc('submit_mission_answer', {
      p_mission_id: selectedMission.id,
      p_stage_id: activeStage.id,
      p_answer: answer.trim(),
      p_request_id: crypto.randomUUID()
    });
    if (error) setMissionNotice(error.message);
    else if (data?.correct) {
      setAnswer('');
      if (data.mission_completed) {
        setActiveStage(null);
        setMissionNotice(`MISSION COMPLETE — +${data.points_awarded} XP. Your record has been updated.`);
      } else {
        const currentIndex = missionStages.findIndex(stage => stage.id === activeStage.id);
        const nextStage = missionStages[currentIndex + 1] || null;
        setActiveStage(nextStage);
        setMissionNotice(nextStage
          ? `STAGE COMPLETE — +${data.points_awarded} XP. NEXT: ${nextStage.title}.`
          : `CORRECT — +${data.points_awarded} XP. Stage recorded.`);
      }
    } else setMissionNotice(data?.code === 'incorrect_answer' ? 'INCORRECT SIGNAL. Review the briefing and try again.' : `Submission status: ${data?.code || 'unknown'}`);
    setMissionBusy(false);
  }

  async function authenticate(e) {
    e.preventDefault();
    if (!supabase) { setNotice('Supabase configuration is missing. Add the environment variables first.'); return; }
    setBusy(true); setNotice('');
    if (authMode === 'signup' && !inviteCode.trim()) {
      setNotice('INVITATION CODE REQUIRED. Ask an active MATRIX agent for a personal invite link.');
      setBusy(false);
      return;
    }
    if (authMode === 'signup') localStorage.setItem('matrix_pending_invite', inviteCode.trim().toUpperCase());
    const action = authMode === 'signin'
      ? supabase.auth.signInWithPassword({ email, password })
      : supabase.auth.signUp({
          email,
          password,
          options: {
            data: { matrix_invite_code: inviteCode.trim().toUpperCase() },
            emailRedirectTo: 'https://qanas72.github.io/MATRIX-Global-Intelligence-Network/'
          }
        });
    const { error } = await action;
    if (error && authMode === 'signup') localStorage.removeItem('matrix_pending_invite');
    setNotice(error ? error.message : authMode === 'signup' ? 'Account request received. Verify your email, then sign in to activate your invitation.' : 'Access granted.');
    setBusy(false);
  }

  async function signOut() { await supabase?.auth.signOut(); setNotice('Session ended.'); }

  return <div className="shell">
    <header className="topbar">
      <a className="brand" href="/" onClick={e=>navigatePage(e,'home')}><span className="brand-mark">M</span><span>MATRIX<small>GLOBAL INTELLIGENCE NETWORK</small></span></a>
      <nav><a href="?page=home" onClick={e=>navigatePage(e,'home')}>HOME</a><a href="?page=arena" onClick={e=>navigatePage(e,'arena')}>ARENA</a><a href="?page=rankings" onClick={e=>navigatePage(e,'rankings')}>RANKINGS</a><a href="?page=squads" onClick={e=>navigatePage(e,'squads')}>SQUADS</a><a href="?page=rewards" onClick={e=>navigatePage(e,'rewards')}>EMPIRE</a><a href="?page=vault" onClick={e=>navigatePage(e,'vault')}>VAULT</a><a href="?page=shadow" onClick={e=>navigatePage(e,'shadow')}>SHADOW</a><a href="?page=profile" onClick={e=>navigatePage(e,'profile')}>PROFILE</a></nav>
      <div className="top-action">{session ? <button className="outline small" onClick={signOut}>SIGN OUT</button> : <a className="outline small" href="#access">ENTER NETWORK</a>}</div>
    </header>

    <main>
      {currentPage === 'home' && <>
      <section className="hero">
        <div className="scanline"></div>
        <div className="hero-copy">
          <div className="eyebrow"><i></i> SECURE NETWORK // GLOBAL NODE 001</div>
          <h1>THE WORLD<br/><em>IS A CODE.</em></h1>
          <p className="lead">A global intelligence network built for minds that question everything. Decode signals. Complete missions. Rise through the ranks.</p>
          <div className="hero-actions"><a className="primary" href="?page=profile" onClick={e=>navigatePage(e,'profile')}>INITIALIZE ACCESS <span>↗</span></a><a className="text-link" href="?page=arena" onClick={e=>navigatePage(e,'arena')}>EXPLORE THE ARENA ↗</a></div>
          <div className="hero-foot"><span>STATUS: <b>ONLINE</b></span><span>ENCRYPTION: <b>ACTIVE</b></span><span>PROTOCOL: <b>MX-01</b></span></div>
        </div>
        <div className="orb-wrap"><div className="orb"><div className="orb-core">M</div><span className="orbit orbit-a"></span><span className="orbit orbit-b"></span><span className="orbit orbit-c"></span><b className="orb-label label-a">SIGNAL DETECTED</b><b className="orb-label label-b">NODE // 001</b></div></div>
      </section>

      <section className="ticker"><span>◈ THE NETWORK IS WAITING</span><span>NO IDENTITY IS GIVEN</span><span>EVERY SIGNAL HAS A SOURCE</span><span>YOUR NEXT MOVE MATTERS</span></section>

      <section id="network" className="section">
        <div className="section-head"><div><div className="eyebrow">01 // CORE ARCHITECTURE</div><h2>THREE PATHS.<br/><em>ONE NETWORK.</em></h2></div><p>Choose your entry point. Every action leaves a trace. Every solved challenge moves you closer to the truth.</p></div>
        <div className="modules">
          <article className="module"><div className="module-no">01 / ARENA</div><div className="module-icon">⌘</div><h3>THE ARENA</h3><p>Enter intelligence missions, crack layered puzzles and earn points through skill—not luck.</p><div className="module-bottom"><span>MISSIONS / RANKS / POINTS</span><b>↗</b></div></article>
          <article className="module featured"><div className="module-no">02 / VAULT</div><div className="module-icon gold">◇</div><h3>THE VAULT</h3><p>Restricted knowledge, rare rewards and hidden layers. Access is earned, never handed out.</p><div className="module-bottom"><span>ACCESS / REWARDS / SECRETS</span><b>↗</b></div></article>
          <article className="module"><div className="module-no">03 / SHADOW NETWORK</div><div className="module-icon">◉</div><h3>SHADOW NETWORK</h3><p>Connect through codenames, form squads and collaborate without exposing your identity.</p><div className="module-bottom"><span>SQUADS / ALLIANCES / INTEL</span><b>↗</b></div></article>
        </div>
      </section>

      </>}
      {currentPage === 'arena' && <>
      <section id="missions" className="mission-section">
        <div className="section-head"><div><div className="eyebrow">02 // LIVE OPERATIONS</div><h2>YOUR FIRST<br/><em>ASSIGNMENT.</em></h2></div><p>Operations will appear here as they are published by network command.</p></div>
        <div className="mission-list">{missions.length ? missions.map((m,i)=><article className="mission" key={m.id}><span className="mission-index">0{i+1}</span><div className="mission-info"><h3>{m.title}</h3><p>{m.summary || 'Encrypted briefing available to authorized agents.'}</p></div><span className="difficulty">{m.difficulty || 'CLASSIFIED'}</span><button className="mission-start" onClick={()=>openMission(m)}>{session ? 'OPEN ↗' : 'SIGN IN ↗'}</button></article>) : <div className="empty-missions"><span className="pulse"></span><div><b>NO ACTIVE OPERATIONS</b><p>New missions are being prepared. Stand by, agent.</p></div><span className="classified">AWAITING DEPLOYMENT</span></div>}</div>
        {selectedMission && <div className="mission-console">
          <div className="eyebrow">SECURE BRIEFING // {selectedMission.difficulty?.toUpperCase() || 'CLASSIFIED'}</div>
          <h3>{selectedMission.title}</h3>
          {selectedMission.description && <p className="mission-description">{selectedMission.description}</p>}
          {activeStage && <><div className="stage-count">STAGE {missionStages.findIndex(stage=>stage.id===activeStage.id)+1} / {missionStages.length}</div><h4>{activeStage.title}</h4><p>{activeStage.instructions}</p><form onSubmit={submitAnswer} className="mission-answer-form"><input value={answer} onChange={e=>setAnswer(e.target.value)} placeholder="ENTER DECODED RESPONSE" autoComplete="off" maxLength="500"/><button className="primary" disabled={missionBusy || !answer.trim()}>{missionBusy ? 'PROCESSING...' : 'SUBMIT RESPONSE ↗'}</button></form></>}
          {missionNotice && <p className="mission-feedback">{missionNotice}</p>}
        </div>}
      </section>

      </>}
      {currentPage === 'rankings' && <section className="standalone-page rankings-page">
        <div className="eyebrow">04 // GLOBAL RECOGNITION</div>
        <h2>GLOBAL<br/><em>RANKINGS.</em></h2>
        <p>Worldwide agent standings are calculated from verified XP in the MATRIX point ledger. Your own position remains visible even when you are outside the top 100.</p>
        {!session ? <div className="ranking-access"><b>AUTHENTICATION REQUIRED</b><p>Sign in to access the global leaderboard.</p><button className="primary" onClick={()=>navigatePage(null,'profile')}>ENTER NETWORK ↗</button></div> :
          <div className="leaderboard-panel">
            <div className="leaderboard-head"><span>POSITION / AGENT</span><span>VERIFIED XP</span></div>
            {leaderboardBusy ? <div className="ranking-empty">DECRYPTING GLOBAL STANDINGS...</div> :
              leaderboard.length ? leaderboard.map(agent=><div className={'ranking-row ' + (agent.is_me ? 'is-me' : '')} key={String(agent.global_position) + '-' + agent.codename}>
                <span className="rank-position">#{agent.global_position}</span>
                <div className="ranking-agent"><b>{agent.codename}</b><small>{agent.country_code || 'GLOBAL'} // {agent.rank_title}</small></div>
                <span className="ranking-xp">{Number(agent.total_xp || 0).toLocaleString()} XP</span>
                {agent.is_me && <span className="you-tag">YOU</span>}
              </div>) : <div className="ranking-empty">NO AGENT RECORDS AVAILABLE YET.</div>}
            {leaderboardNotice && <p className="ranking-notice">{leaderboardNotice}</p>}
          </div>}
      </section>}
      {currentPage === 'rewards' && <section className="standalone-page rewards-page">
        <div className="eyebrow">06 // EMPIRE REWARDS</div>
        <h2>REWARDS<br/><em>OF THE EMPIRE.</em></h2>
        <p>Verified mission rewards, exclusive NFT passports, prizes and VIP privileges. Every request is recorded and reviewed. A ledger entry is an internal record — it is not an on-chain transfer.</p>
        {!session ? <div className="ranking-access"><b>AUTHENTICATION REQUIRED</b><p>Sign in to view your reward ledger and available benefits.</p><button className="primary" onClick={()=>navigatePage(null,'profile')}>ENTER NETWORK ↗</button></div> : <>
          <div className="reward-ledger-grid">
            <div className="reward-ledger-card"><span>EMPC // PENDING REVIEW</span><b>{(Number(rewardSummary?.pending_empc_base_units||0)/1e9).toLocaleString(undefined,{maximumFractionDigits:9})}</b><small>EMPC • 9 DECIMALS</small></div>
            <div className="reward-ledger-card"><span>EMPC // CONFIRMED RECORDS</span><b>{(Number(rewardSummary?.confirmed_empc_base_units||0)/1e9).toLocaleString(undefined,{maximumFractionDigits:9})}</b><small>EMPC • LEDGER TOTAL</small></div>
            <div className="reward-ledger-card"><span>COLLECTED INSIGNIA</span><b>{myBadges.length}</b><small>BADGES / PASSPORT MARKS</small></div>
          </div>
          {rewardsCatalog.some(r=>['empc','nft'].includes(r.reward_type)) && <div className="reward-wallet"><label>DESTINATION TON WALLET // REQUIRED FOR EMPC & NFT CLAIMS</label><input value={rewardWallet} onChange={e=>setRewardWallet(e.target.value)} placeholder="Paste your Tonkeeper wallet address"/></div>}
          <div className="squad-board-head"><span>AVAILABLE EMPIRE REWARDS</span><span>REQUEST ACCESS</span></div>
          {rewardBusy ? <div className="ranking-empty">VERIFYING REWARD RECORDS...</div> : rewardsCatalog.length ? rewardsCatalog.map(reward=><div className="reward-card" key={reward.id}>
            <div className="reward-card-main"><span className="eyebrow">{reward.reward_type.toUpperCase()} // MATRIX BENEFIT</span><b>{reward.title}</b><p>{reward.description||'An exclusive benefit for verified MATRIX agents.'}</p><small>{reward.reward_type==='empc' ? (Number(reward.amount_base_units||0)/1e9).toLocaleString(undefined,{maximumFractionDigits:9})+' EMPC' : 'REQUIREMENT // '+Number(reward.required_points||0).toLocaleString()+' XP'}</small></div>
            <button className="outline small" disabled={rewardBusy || (['empc','nft'].includes(reward.reward_type) && rewardWallet.trim().length < 20)} onClick={async()=>{setRewardBusy(true);setRewardNotice('SUBMITTING REWARD REQUEST...');const {error}=await supabase.rpc('request_matrix_reward',{p_reward_id:reward.id,p_destination_wallet:['empc','nft'].includes(reward.reward_type)?rewardWallet:null});if(error)setRewardNotice(error.message);else setRewardNotice('REQUEST RECEIVED. IT IS NOW IN THE REVIEW QUEUE.');const {data}=await supabase.from('reward_claims').select('id,reward_type,amount_base_units,status,destination_wallet,payout_reference,created_at,reward_id').order('created_at',{ascending:false}).limit(30);setMyRewardClaims(data||[]);setRewardBusy(false);}}>REQUEST ↗</button>
          </div>) : <div className="ranking-empty">NO REWARDS HAVE BEEN RELEASED YET. NEW BENEFITS WILL APPEAR HERE AFTER ADMINISTRATOR APPROVAL.</div>}
          <div className="squad-board-head"><span>MY REWARD REQUESTS</span><span>STATUS / DATE</span></div>
          {myRewardClaims.length ? myRewardClaims.map(claim=><div className="reward-claim-row" key={claim.id}><div><b>{claim.reward_type.toUpperCase()} REWARD</b><small>{claim.amount_base_units ? (Number(claim.amount_base_units)/1e9).toLocaleString(undefined,{maximumFractionDigits:9})+' EMPC' : claim.id.slice(0,8).toUpperCase()}</small>{claim.payout_reference&&<small>REFERENCE // {claim.payout_reference}</small>}</div><span className={'claim-status claim-'+claim.status}>{claim.status.toUpperCase()}</span></div>) : <div className="ranking-empty">NO REWARD REQUESTS YET.</div>}
          <div className="squad-board-head"><span>YOUR INSIGNIA & PASSPORT MARKS</span><span>AWARDED</span></div>
          {myBadges.length ? <div className="badge-list">{myBadges.map((badge,i)=><div className="badge-chip" key={badge.badge_code+'-'+i}>◈ {badge.badge_code}</div>)}</div> : <div className="ranking-empty">NO PASSPORT MARKS AWARDED YET.</div>}
          {rewardNotice&&<p className="ranking-notice">{rewardNotice}</p>}
          <p className="reward-disclaimer">EMPC amounts shown above are internal ledger records in 9-decimal base units. A reward is not paid until the authorized team completes the payout and records its transaction reference. NFT passports and physical prizes also require manual fulfillment review.</p>
        </>}
      </section>}
      {currentPage === 'vault' && <>
      <section id="vault" className="vault-strip"><div><div className="eyebrow">07 // RESTRICTED ACCESS</div><h2>NOT EVERYTHING<br/>IS MEANT TO BE <em>FOUND.</em></h2><p>Some doors open only when your record proves you belong.</p></div><div className="vault-seal"><span>ACCESS</span><b>{vaultData?.rank?.toUpperCase()||'LOCKED'}</b><small>LEVEL // {Number(vaultData?.points||0).toLocaleString()} XP</small></div></section>
      <section className="standalone-page vault-page">
        <div className="squad-board-head"><span>CLASSIFIED KNOWLEDGE ARCHIVE</span><span>{vaultData?.items?.length||0} RELEASED FILES</span></div>
        {!session ? <div className="ranking-access"><b>AUTHENTICATION REQUIRED</b><p>Sign in to verify your clearance level and access classified files.</p><button className="primary" onClick={()=>navigatePage(null,'profile')}>ENTER NETWORK ↗</button></div>
        : vaultBusy ? <div className="ranking-empty">VERIFYING CLEARANCE & DECRYPTING ARCHIVE...</div>
        : selectedVaultItem ? <article className="vault-document">
            <button className="outline small" onClick={()=>setSelectedVaultItem(null)}>← BACK TO ARCHIVE</button>
            <div className="eyebrow">CLASSIFIED // {selectedVaultItem.slug?.toUpperCase()}</div>
            <h2>{selectedVaultItem.title}</h2>
            <p>{selectedVaultItem.summary}</p>
            <div className="vault-document-content">{selectedVaultItem.content_markdown}</div>
          </article>
        : <div className="vault-grid">
            {(vaultData?.items||[]).map(item=><article className={'vault-file '+(item.is_unlocked?'is-unlocked':'is-locked')} key={item.id}>
              <div className="vault-file-top"><span>{item.is_unlocked?'CLEARANCE GRANTED':'RESTRICTED FILE'}</span><b>{item.is_unlocked?'◈':'▣'}</b></div>
              <h3>{item.title}</h3><p>{item.summary||'A classified MATRIX archive file.'}</p>
              <div className="vault-requirements"><span>{item.minimum_rank_code?('RANK // '+item.minimum_rank_code.toUpperCase()):'RANK // ANY'}</span><span>{Number(item.required_points||0).toLocaleString()} XP</span></div>
              <button className={item.is_unlocked?'primary':'outline'} disabled={!item.is_unlocked} onClick={()=>setSelectedVaultItem(item)}>{item.is_unlocked?'DECRYPT FILE ↗':'CLEARANCE NOT MET'}</button>
            </article>)}
            {!vaultData?.items?.length&&<div className="ranking-empty">THE ARCHIVE IS EMPTY. NEW CLASSIFIED FILES WILL BE RELEASED BY MATRIX COMMAND.</div>}
          </div>}
        {vaultNotice&&<p className="ranking-notice">{vaultNotice}</p>}
        <p className="reward-disclaimer">CLEARANCE IS BASED ON VERIFIED XP, AGENT RANK OR A DIRECT ACCESS GRANT. LOCKED FILE CONTENT IS NOT SENT TO YOUR DEVICE UNTIL ACCESS IS APPROVED.</p>
      </section>
      </>}
      {currentPage === 'squads' && <section className="standalone-page squads-page">
        <div className="eyebrow">05 // SQUAD OPERATIONS</div>
        <h2>GLOBAL<br/><em>SQUADS.</em></h2>
        <p>Build alliances, join international teams and combine verified agent XP. Squad operations turn individual mission completions into shared team progress and bonus Squad XP.</p>
        {!session ? <div className="ranking-access"><b>AUTHENTICATION REQUIRED</b><p>Sign in to access Squad Operations.</p><button className="primary" onClick={()=>navigatePage(null,'profile')}>ENTER NETWORK ↗</button></div> : <>
          <form className="squad-create" onSubmit={async e=>{e.preventDefault();setSquadNotice('CREATING SQUAD...');const {error}=await supabase.rpc('create_matrix_squad',{p_name:squadName,p_description:squadDescription});if(error){setSquadNotice(error.message);return;}setSquadName('');setSquadDescription('');setSquadNotice('SQUAD CREATED. WELCOME, COMMANDER.');const [{data},{data:ops}]=await Promise.all([supabase.rpc('get_matrix_squads'),supabase.rpc('get_my_squad_operations')]);setSquads(data||[]);setSquadOperations(ops||[]);}}>
            <div className="squad-form-title">ESTABLISH NEW SQUAD</div>
            <input value={squadName} onChange={e=>setSquadName(e.target.value)} minLength="3" maxLength="40" placeholder="Squad name (3–40 characters)" required/>
            <textarea value={squadDescription} onChange={e=>setSquadDescription(e.target.value)} maxLength="240" placeholder="Mission focus / squad description (optional)"/>
            <button className="primary" type="submit">CREATE SQUAD ↗</button>
          </form>
          {squads.some(s=>s.is_leader) && <form className="squad-create squad-operation-create" onSubmit={async e=>{e.preventDefault();setSquadNotice('LAUNCHING COOPERATIVE OPERATION...');const {error}=await supabase.rpc('launch_squad_operation',{p_mission_id:squadMissionId,p_required_agents:Number(squadRequiredAgents)});if(error){setSquadNotice(error.message);return;}setSquadNotice('COOPERATIVE OPERATION LAUNCHED. SQUAD MEMBERS CAN NOW CONTRIBUTE.');const {data}=await supabase.rpc('get_my_squad_operations');setSquadOperations(data||[]);}}>
            <div className="squad-form-title">LAUNCH COOPERATIVE OPERATION // LEADER ACCESS</div>
            <select value={squadMissionId} onChange={e=>setSquadMissionId(e.target.value)} required>
              <option value="">SELECT A PUBLISHED ARENA MISSION</option>
              {squadMissionOptions.map(m=><option key={m.id} value={m.id}>{m.title} — {m.difficulty} // {Number(m.points_reward||0)} XP</option>)}
            </select>
            <label>AGENTS REQUIRED TO COMPLETE</label>
            <input type="number" min="2" max="100" value={squadRequiredAgents} onChange={e=>setSquadRequiredAgents(e.target.value)} required/>
            <button className="primary" type="submit" disabled={!squadMissionId}>DEPLOY TEAM OPERATION ↗</button>
            <small className="squad-help">Each required agent must independently complete the selected Arena mission. The system verifies completions and awards Squad XP once the target is reached.</small>
          </form>}
          <div className="squad-board-head"><span>ACTIVE & RECENT COOPERATIVE OPERATIONS</span><span>TEAM PROGRESS</span></div>
          {squadOperations.length ? squadOperations.map(op=><div className="squad-operation-row" key={op.operation_id}>
            <div className="operation-meta"><span className="eyebrow">{op.squad_name} // {op.status.toUpperCase()}</span><b>{op.mission_title}</b><small>{op.mission_summary || op.difficulty || 'ARENA MISSION'}</small></div>
            <div className="operation-progress"><b>{Number(op.contributed_agents||0)} / {op.required_agents} AGENTS</b><span className="operation-track"><i style={{width:Math.min(100,Number(op.contributed_agents||0)/Math.max(1,op.required_agents)*100)+'%'}}/></span><small>REWARD // {Number(op.reward_xp||0).toLocaleString()} SQUAD XP</small></div>
            {op.status==='active' && <button className="outline small" onClick={()=>navigatePage(null,'arena')}>ENTER ARENA ↗</button>}
          </div>) : <div className="ranking-empty">NO COOPERATIVE OPERATIONS ASSIGNED TO YOUR SQUAD YET.</div>}
          <div className="squad-board-head"><span>GLOBAL SQUAD STANDINGS</span><span>XP / AGENTS</span></div>
          {squadsBusy ? <div className="ranking-empty">SCANNING ACTIVE SQUADS...</div> : squads.length ? squads.map((s,i)=><div className="squad-row" key={s.squad_id}>
            <span className="rank-position">#{i+1}</span><div className="ranking-agent"><b>{s.squad_name}</b><small>{s.member_count} AGENTS // {s.is_leader?'SQUAD LEADER':s.is_member?'MEMBER':'OPEN RECRUITMENT'}</small>{s.squad_description&&<small>{s.squad_description}</small>}</div><div className="squad-score"><b>{Number(s.squad_xp||0).toLocaleString()} XP</b>{!s.is_member&&<button className="outline small" onClick={async()=>{const {error}=await supabase.rpc('join_matrix_squad',{p_squad_id:s.squad_id});setSquadNotice(error?error.message:'SQUAD JOINED.');const [{data},{data:ops}]=await Promise.all([supabase.rpc('get_matrix_squads'),supabase.rpc('get_my_squad_operations')]);setSquads(data||[]);setSquadOperations(ops||[]);}}>JOIN</button>}</div>
          </div>) : <div className="ranking-empty">NO ACTIVE SQUADS YET. ESTABLISH THE FIRST SQUAD.</div>}
          {squadNotice&&<p className="ranking-notice">{squadNotice}</p>}
        </>}
      </section>}
      {currentPage === 'shadow' && <section className="standalone-page shadow-page"><div className="eyebrow">08 // ENCRYPTED COMMUNITY</div><h2>SHADOW<br/><em>NETWORK.</em></h2><p>Squads, alliances and codename-based collaboration are being prepared for deployment.</p><div className="shadow-status">NETWORK NODE // COMING ONLINE</div></section>}
      {currentPage === 'profile' && <>
      <section id="access" className="access-section">
        <div><div className="eyebrow">04 // IDENTITY PROTOCOL</div><h2>CLAIM YOUR<br/><em>CODENAME.</em></h2><p>Every agent starts with a clean record. Your identity inside MATRIX is defined by your actions.</p><div className="access-note"><span>◈</span> Your public profile uses a codename. Your email is never displayed publicly.</div></div>
        <div className="auth-panel">
          <div className="panel-top"><span>NETWORK AUTHENTICATION</span><span className="live-dot">● SECURE</span></div>
          {session ? <div className="signed-in"><div className="agent-avatar">M</div><div className="eyebrow">ACCESS CONFIRMED</div><h3>{profile?.codename || profile?.display_name || 'NEW AGENT'}</h3><p>{profile?.agent_code || 'AGENT CODE ASSIGNING...'}</p><div className="agent-stats"><span>RANK <b>{agentStats?.rank || 'RECRUIT'}</b></span><span>POINTS <b>{Number(agentStats?.points || 0).toLocaleString()} XP</b></span></div>{agentStats?.next_rank && <p className="rank-next">{agentStats.points_to_next} XP TO {agentStats.next_rank.toUpperCase()}</p>}
            <div className="referral-panel">
              <div className="referral-heading">AGENT RECRUITMENT // PERSONAL INVITE</div>
              {referral ? <>
                <div className="referral-code">{referral.code}</div>
                <div className="referral-stats"><span>SUCCESSFUL INVITES <b>{referral.invites}</b></span><span>REFERRAL XP <b>{referral.xp}</b></span></div>
                <button className="primary full" onClick={async()=>{try{await navigator.clipboard.writeText(referral.link);setReferralNotice('INVITE LINK COPIED. Share it with a trusted contact.');}catch{setReferralNotice('Copy unavailable. Share this link: '+referral.link);}}}>COPY PERSONAL INVITE LINK ↗</button>
                <div className="referral-url">{referral.link}</div>
              </> : <p className="referral-status">Preparing your secure invite link...</p>}
              {referralNotice && <p className="referral-status">{referralNotice}</p>}
            </div>
            <button className="primary full" onClick={signOut}>END SESSION</button></div> : <form onSubmit={authenticate}><label>EMAIL ADDRESS</label><input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="agent@network.net" required/><label>ACCESS KEY</label><input type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Minimum 6 characters" minLength="6" required/>{authMode === 'signup' && <><label>INVITATION CODE</label><input value={inviteCode} onChange={e=>setInviteCode(e.target.value.toUpperCase())} placeholder="ENTER YOUR INVITE CODE" autoComplete="off" required/></>}<button className="primary full" disabled={busy}>{busy ? 'AUTHENTICATING...' : authMode === 'signin' ? 'ACCESS NETWORK ↗' : 'CREATE AGENT ACCOUNT ↗'}</button><div className="auth-switch">{authMode === 'signin' ? 'NEW TO THE NETWORK?' : 'ALREADY REGISTERED?'} <button type="button" onClick={()=>{setAuthMode(authMode==='signin'?'signup':'signin');setNotice('')}}>{authMode==='signin'?'CREATE ACCOUNT':'SIGN IN'}</button></div>{notice && <p className="notice">{notice}</p>}</form>}
          <div className="panel-bottom">AUTH GATEWAY // SUPABASE SECURE IDENTITY</div>
        </div>
      </section>
      </>}
    </main>
    <footer><a className="brand" href="/" onClick={e=>navigatePage(e,'home')}><span className="brand-mark">M</span><span>MATRIX<small>GLOBAL INTELLIGENCE NETWORK</small></span></a><span>NO BORDERS. NO LIMITS. JUST SIGNAL.</span><span>© 2026 MATRIX NETWORK</span></footer>
  </div>;
}

createRoot(document.getElementById('root')).render(<App />);
