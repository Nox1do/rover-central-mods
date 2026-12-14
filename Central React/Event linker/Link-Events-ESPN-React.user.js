// ==UserScript==
// @name         Link Events ESPN React
// @namespace    https://roversport.net/
// @version      0.0.12
// @description  Busca y verifica enlaces de ESPN y Flashscore en el editor de eventos de Central React.
// @author       noeg
// @match        https://central.roversport.net/deportes/eventos/central
// @include      https://central.roversport.net/*
// @connect      site.api.espn.com
// @connect      global.flashscore.ninja
// @grant        GM_xmlhttpRequest
// @grant        window.onurlchange
// @run-at       document-idle
// @noframes
// @updateURL    https://raw.githubusercontent.com/Nox1do/rover-central-mods/main/Central%20React/Event%20linker/Link-Events-ESPN-React.user.js
// @downloadURL  https://raw.githubusercontent.com/Nox1do/rover-central-mods/main/Central%20React/Event%20linker/Link-Events-ESPN-React.user.js
// ==/UserScript==

(() => {
    'use strict';

    const CENTRAL_PATH = '/deportes/eventos/central';
    const TOOL_ID = 'link-events-espn-react';
    const ROVER_TIME_ZONE = 'America/New_York';
    const ESPN_API = 'https://site.api.espn.com/apis/site/v2/sports';
    const SPANISH_MONTHS = 'ene feb mar abr may jun jul ago sep oct nov dic'.split(' ');
    const SPORT_LABELS = {
        CBB: 'CBB (NCAA)', WNBA: 'WNBA', NBA: 'NBA', IBB: 'EuroLeague (IBB)',
        MLB: 'MLB', LIDOM: 'LIDOM', LMP: 'LMP', LVBP: 'LVBP', NHL: 'NHL',
        NFL: 'NFL', NCAAF: 'CFB (NCAAF)', CFL: 'CFL (Flashscore)', SOCCER: 'Soccer'
    };
    const clean = value => String(value ?? '').replace(/\s+/g, ' ').trim();
    const textKey = value => clean(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const visible = node => node?.isConnected && node.getClientRects().length &&
        getComputedStyle(node).visibility === 'visible';
    const unique = values => [...new Set(values.filter(Boolean))];
    const EDIT_TITLE = /^(?:modificar|editar) evento\s*[—–-]\s*(.+?)\s*#\s*(\d+)$/i;

    // ESPN soccer/all acepta hasta 1000. Con 2000 vuelve al valor por defecto
    // de 25 eventos, por lo que 1000 es el máximo efectivo para traer el día completo.
    const SCOREBOARD_LIMIT = 1000;
    // En college-football ESPN interpreta limit=1000 de forma distinta y
    // devuelve sólo una página parcial. Con 100 entrega el calendario completo
    // (incluidos los juegos FCS/Southland que quedan fuera de los primeros 25).
    const NCAAF_SCOREBOARD_LIMIT = 100;
    const FLASHSCORE_SIGN = 'SW9D1eZo';
    const FLASHSCORE_TIME_ZONE = 'America/Santo_Domingo';
    const FLASHSCORE_BASKETBALL_ID = 3;
    const FLASHSCORE_BASEBALL_ID = 6;
    const FLASHSCORE_LEAGUES = {
        CFL: { sportId: 5, route: 'american-football', tournament: /^CANADA\s*:\s*CFL\b/i },
        IBB: {
            sportId: FLASHSCORE_BASKETBALL_ID, route: 'basketball', tournament: /^EUROPE\s*:\s*EUROLEAGUE(?:\s+-\s+.+)?$/i,
            roverTeamAliases: {
                ny4KlAOf: ['Anadolu Efes', '12374'],
                EDQLcAfL: ['Barcelona', '11984'],
                '8zQPdU9R': ['Baskonia Vitoria-Gas', 'Baskonia Vitoria-Gasteiz', '17251'],
                '6LstMRPo': ['Bayern Munich', '19274'],
                hE4Gkj9l: ['F Besiktas', '11555'],
                '6uAuZ6Pt': ['Crvena Zvezda', '16387'],
                b7EUA43e: ['BC Dubai', '16177'],
                rDhoZR1l: ['Fenerbahce', '12033'],
                x0WjVzjP: ['Hapoel Tel Aviv', '17902'],
                KrXB5aC1: ['Lyon-Villeurbanne', 'ASVEL', '11794'],
                nLuro05B: ['Maccabi Tel Aviv', '12413'],
                tUT82gR9: ['Olimpia Milano', '11734'],
                ptNXXDf6: ['Olympiacos', '16954'],
                bqRyXX9C: ['Panathinaikos', '12362'],
                CdCP6AWf: ['Paris Basketball', '14168'],
                GAiz1YL6: ['Partizan', '19587'],
                MP6gLUO7: ['Real Madrid', '16151'],
                '6w8lqYGE': ['Valencia Basket', '17992'],
                YwDFycYd: ['Virtus Bologna', '11252'],
                '6JbDYvUs': ['Zalgiris', '13551']
            }
        },
        LIDOM: {
            sportId: FLASHSCORE_BASEBALL_ID, route: 'baseball', tournament: /^DOMINICAN REPUBLIC\s*:\s*LIDOM(?:\s+-\s+.+)?$/i,
            roverTeamAliases: {
                IJANR5UH: ['Aguilas Cibaeñas', 'Aguilas', 'AC'],
                AFYjAwap: ['Estrellas Orientales', 'Estrellas', 'EO'],
                OIxe9cEj: ['Gigantes Cibao', 'Gigantes', 'Gigante Cibao', 'Gigante', 'GC'],
                UuunYtii: ['Leones Escogido', 'Escogido', 'LE'],
                '8WwjX06c': ['Tigres Licey', 'Licey', 'TL'],
                x6rfWKL3: ['Toros Este', 'Toros', 'TE']
            }
        },
        LMP: { sportId: FLASHSCORE_BASEBALL_ID, route: 'baseball', tournament: /^MEXICO\s*:\s*LMP(?:\s+-\s+.+)?$/i },
        LVBP: {
            sportId: FLASHSCORE_BASEBALL_ID, route: 'baseball', tournament: /^VENEZUELA\s*:\s*LVBP(?:\s+-\s+.+)?$/i,
            roverTeamAliases: { UmJG0WQf: ['La Guaria'] }
        }
    };
    const SOCCER_ALL_PATH = 'soccer/all';
    const LIDOM_GAME_PREFIX = /^g([12])(?:[\s_-]+|$)/i;
    const LIDOM_ABBREVIATIONS = new Set(Object.values(FLASHSCORE_LEAGUES.LIDOM.roverTeamAliases)
        .flat().filter(alias => /^[A-Z]{2}$/.test(alias)).map(textKey));
    const LINKED_REFRESH_DEDUPE_MS = 2000;
    // ESPN divide el football colegial en varios grupos. Consultarlos por
    // separado y deduplicar evita perder FBS, FCS o juegos de divisiones
    // adicionales que no aparecen juntos en una sola respuesta.
    const NCAAF_GROUPS = [80, 81, 99];
    const SPORTS_API = {
        CBB: 'basketball/mens-college-basketball',
        WNBA: 'basketball/wnba',
        NBA: 'basketball/nba',
        MLB: 'baseball/mlb',
        NHL: 'hockey/nhl',
        NFL: 'football/nfl',
        NCAAF: 'football/college-football',
        SOCCER: SOCCER_ALL_PATH
    };
    const ESPN_SLUG = {
        CBB: 'mens-college-basketball',
        WNBA: 'wnba',
        NBA: 'nba',
        MLB: 'mlb',
        NHL: 'nhl',
        NFL: 'nfl',
        NCAAF: 'college-football',
        SOCCER: 'soccer'
    };

    function normalizeName(str) {
        if (!str) return '';
        let s = textKey(str);
        // "St." al inicio suele significar Saint (St. Francis/St. Louis).
        // Fuera del inicio suele significar State (Illinois St/Penn St).
        s = s.replace(/^st\.?\s+/, 'saint ');
        s = s.replace(/\b(n|s|e|w)\.?\s+([a-z]+)/g, (_, dir, rest) => {
            const map = { n: 'north', s: 'south', e: 'east', w: 'west' };
            return `${map[dir]} ${rest}`;
        });
        s = s.replace(/\bst\.?(?=\s|$)/g, 'state');
        s = s.replace(/&/g, ' ');
        s = s.replace(/[^a-z0-9 ]/g, '');
        return s.trim();
    }
    function hasSingleEditOrLess(first, second) {
        if (first === second) return true;
        if (Math.abs(first.length - second.length) > 1) return false;
        let firstIndex = 0;
        let secondIndex = 0;
        let edits = 0;
        while (firstIndex < first.length && secondIndex < second.length) {
            if (first[firstIndex] === second[secondIndex]) {
                firstIndex++;
                secondIndex++;
                continue;
            }
            edits++;
            if (edits > 1) return false;
            if (first.length > second.length) firstIndex++;
            else if (second.length > first.length) secondIndex++;
            else {
                firstIndex++;
                secondIndex++;
            }
        }
        if (firstIndex < first.length || secondIndex < second.length) edits++;
        return edits <= 1;
    }
    function areNameTokensEquivalent(first, second) {
        if (first === second) return true;
        const shortestLength = Math.min(first.length, second.length);
        // Evitar falsos positivos como IL dentro de Illinois o LA dentro de
        // palabras largas. Las abreviaturas cortas sólo coinciden exactamente.
        if (shortestLength <= 2) return false;
        // Admitir un typo real en nombres suficientemente largos:
        // Ilinois/Illinois, Pittsburg/Pittsburgh, etc.
        if (shortestLength >= 5 && hasSingleEditOrLess(first, second)) return true;
        return shortestLength >= 4 && (first.includes(second) || second.includes(first));
    }

    function getNameMatchScore(firstNameRaw, secondNameRaw) {
        const tokens1 = normalizeName(firstNameRaw).split(/\s+/).filter(t => t.length > 1);
        const tokens2 = normalizeName(secondNameRaw).split(/\s+/).filter(t => t.length > 1);
        if (!tokens1.length || !tokens2.length) return 0;
        const matches = tokens1.filter(t => tokens2.some(t2 => areNameTokensEquivalent(t, t2))).length;
        // Rover suele abreviar ciudades (TB, NY, LA), mientras ESPN usa el
        // nombre completo. Medir contra el nombre más corto permite que el
        // apodo compartido identifique el equipo sin perder la comparación
        // relativa entre orientación normal e invertida.
        return Math.min(1, matches / Math.min(tokens1.length, tokens2.length));
    }

    function classifyTeamOrder(teams, game) {
        // La alerta moderna solo es válida si Rover expone roles semánticos.
        // Las columnas legacy sin etiquetas pueden cambiar de orden visual.
        if (!teams || !teams.away || !teams.home) return 'unknown';
        if (!game) return 'unknown';
        const score = (name, team) => {
            const roverName = game.sport === 'LIDOM' ? clean(name).replace(LIDOM_GAME_PREFIX, '') : name;
            const names = [team.displayName || team.shortDisplayName || team.name, team.alternativeName, ...(team.roverAliases ?? [])];
            return Math.max(...names.map(candidate => getNameMatchScore(roverName, candidate)));
        };
        const normalAwayScore = score(teams.away, game.awayObj);
        const normalHomeScore = score(teams.home, game.homeObj);
        const invertedAwayScore = score(teams.away, game.homeObj);
        const invertedHomeScore = score(teams.home, game.awayObj);
        const normalScore = normalAwayScore + normalHomeScore;
        const invertedScore = invertedAwayScore + invertedHomeScore;
        const minimumConfidence = 0.4;
        const decisionMargin = 0.15;

        if (normalAwayScore >= minimumConfidence && normalHomeScore >= minimumConfidence &&
            normalScore > invertedScore + decisionMargin) return 'normal';
        if (invertedAwayScore >= minimumConfidence && invertedHomeScore >= minimumConfidence &&
            invertedScore > normalScore + decisionMargin) return 'inverted';
        return 'unknown';
    }

    function extractProbablePitcherFromCompetitor(comp) {
        if (!comp) return null;
        // 1. Buscar en array probables
        const probables = comp.probables;
        if (probables && probables.length > 0) {
            const first = probables[0];
            if (first.athlete) {
                return first.athlete.displayName || first.athlete.shortName || null;
            }
        }
        // 2. Buscar en Leaders con type probablePitchers
        const leaders = comp.leaders;
        if (leaders && leaders.length > 0) {
            const pp = leaders.find(l => l.type === 'probablePitchers' || (l.name && l.name.toLowerCase().includes('pitcher')));
            if (pp && pp.leaders && pp.leaders.length > 0) {
                const athlete = pp.leaders[0].athlete;
                if (athlete) return athlete.displayName || athlete.shortName || null;
            }
        }
        // 3. Buscar en statistics
        const stats = comp.statistics;
        if (stats && stats.length > 0) {
            for (const stat of stats) {
                if (stat.athletes && stat.athletes.length > 0) {
                    const athlete = stat.athletes[0].athlete || stat.athletes[0];
                    if (athlete && athlete.displayName) return athlete.displayName;
                }
            }
        }
        return null;
    }

    function parseFlashscoreFeedBlock(block) {
        const fields = {};
        String(block || '').split('¬').forEach(part => {
            const separator = part.indexOf('÷');
            if (separator < 0) return;
            const key = part.slice(0, separator).replace(/^[^A-Z0-9]+/, '').trim();
            if (key) fields[key] = part.slice(separator + 1);
        });
        return fields;
    }
    function slugifyFlashscoreTeam(value) {
        return String(value || '')
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '');
    }
    function flashscoreTeamPath(name, slug, publicId) {
        const teamSlug = slugifyFlashscoreTeam(slug || name);
        return teamSlug && /^[a-z0-9]+$/i.test(publicId ?? '') ? teamSlug + '-' + publicId : '';
    }

    function buildFlashscoreLink(id, fields, route) {
        const away = flashscoreTeamPath(fields.AF, fields.WV, fields.PY);
        const home = flashscoreTeamPath(fields.AE, fields.WU, fields.PX);
        if (!away || !home) return '';
        const teams = route === 'american-football' ? [away, home] : [home, away];
        return `https://www.flashscore.com/match/${route}/${teams.join('/')}/?mid=${id}`;
    }

    function flashscoreTeam(name, slug, abbreviation, publicId, league) {
        return {
            displayName: name, publicId, alternativeName: clean(slug?.replace(/-/g, ' ')),
            abbreviation: clean(abbreviation), roverAliases: league.roverTeamAliases?.[publicId] ?? []
        };
    }

    function collectFlashscoreGames(feedText, sportId, targetMap) {
        const leagues = Object.entries(FLASHSCORE_LEAGUES).filter(([, league]) => league.sportId === sportId);
        let tournament;
        String(feedText || '').split('~').forEach(rawBlock => {
            const fields = parseFlashscoreFeedBlock(rawBlock);
            if (fields.ZA) tournament = leagues.find(([, league]) => league.tournament.test(clean(fields.ZA)));
            const id = clean(fields.AA);
            if (!tournament || !/^[a-z0-9]+$/i.test(id)) return;
            const timestamp = Number(fields.AD);
            if (!Number.isFinite(timestamp) || timestamp <= 0) return;
            const [sport, league] = tournament;
            const home = clean(fields.AE);
            const away = clean(fields.AF);
            const link = buildFlashscoreLink(id, fields, league.route);
            if (!home || !away || !link) return;
            const homeObj = flashscoreTeam(home, fields.WU, fields.WM, fields.PX, league);
            const awayObj = flashscoreTeam(away, fields.WV, fields.WN, fields.PY, league);
            targetMap.set(id, {
                id, sport,
                name: `${away} @ ${home}`,
                homeObj,
                awayObj,
                ...formatSchedule(new Date(timestamp * 1000)),
                timestamp,
                link,
                sourceLabel: 'Flashscore',
                awayPitcher: null,
                homePitcher: null
            });
        });
    }

    function markLidomDoubleheaders(games) {
        const series = new Map();
        for (const game of games) {
            if (game.sport !== 'LIDOM' || !game.dateKey) continue;
            const pair = [game.awayObj.publicId, game.homeObj.publicId].sort().join(':');
            const key = game.dateKey + ':' + pair;
            if (!series.has(key)) series.set(key, []);
            series.get(key).push(game);
        }
        for (const pair of series.values()) {
            if (pair.length === 1) continue;
            // El feed ya está ordenado por hora. Si hay empate o más de dos, conserva los IDs sin asignar G1/G2.
            if (pair.length === 2 && pair[0].timestamp < pair[1].timestamp) {
                pair[0].doubleheaderGame = 1;
                pair[1].doubleheaderGame = 2;
            } else {
                for (const game of pair) game.doubleheaderGame = 0;
            }
        }
    }

    function dateKeyInZone(date, timeZone) {
        if (!Number.isFinite(date.getTime())) return '';
        return new Intl.DateTimeFormat('sv-SE', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
    }

    function formatSchedule(date) {
        const dateKey = dateKeyInZone(date, ROVER_TIME_ZONE);
        if (!dateKey) return { dateKey: '', startTime: '' };
        const startTime = new Intl.DateTimeFormat('en-US', {
            timeZone: ROVER_TIME_ZONE, hour: 'numeric', minute: '2-digit', hour12: true
        }).format(date);
        return { dateKey, startTime: clean(startTime) };
    }

    function buildEspnGame(id, competition, date, status, sport) {
        const competitors = competition?.competitors ?? [];
        const away = competitors.find(item => item.homeAway === 'away');
        const home = competitors.find(item => item.homeAway === 'home');
        const awayName = clean(away?.team?.displayName || away?.team?.shortDisplayName || away?.team?.name);
        const homeName = clean(home?.team?.displayName || home?.team?.shortDisplayName || home?.team?.name);
        if (!/^\d+$/.test(id) || !awayName || !homeName) return null;
        const schedule = formatSchedule(new Date(date || ''));
        const detail = clean(status?.type?.shortDetail);
        const unconfirmed = /(?:^|\W)(?:TBA|TBD)(?:$|\W)/i.test(detail) ||
            /(?:tbd|tba)/i.test(status?.type?.name ?? '');
        return {
            id, name: awayName + ' @ ' + homeName, awayObj: away.team, homeObj: home.team,
            dateKey: schedule.dateKey, startTime: unconfirmed ? 'TBA' : schedule.startTime,
            status: status?.type?.state === 'pre' || unconfirmed ? '' : detail,
            link: 'https://www.espn.com/' + ESPN_SLUG[sport] + '/game/_/gameId/' + id,
            sourceLabel: 'ESPN',
            awayPitcher: sport === 'MLB' ? extractProbablePitcherFromCompetitor(away) : null,
            homePitcher: sport === 'MLB' ? extractProbablePitcherFromCompetitor(home) : null
        };
    }

    function requestText(url, headers) {
        return new Promise((resolve, reject) => {
            GM_xmlhttpRequest({
                method: 'GET', url, headers, timeout: 18000, anonymous: true,
                onload: response => {
                    if (response.status >= 200 && response.status < 300) resolve(response.responseText);
                    else reject(new Error('HTTP ' + response.status));
                },
                onerror: () => reject(new Error('Error de red')),
                ontimeout: () => reject(new Error('Tiempo de espera agotado')),
                onabort: () => reject(new Error('Consulta cancelada'))
            });
        });
    }

    async function fetchFlashscoreWindow(sportId, date) {
        const today = dateKeyInZone(new Date(), FLASHSCORE_TIME_ZONE);
        const days = Math.round((Date.parse(date) - Date.parse(today)) / 86400000);
        const feeds = await Promise.allSettled([days, days - 1, days + 1].map(day => requestText(
            'https://global.flashscore.ninja/2/x/feed/f_' + sportId + '_' + day + '_3_en_1',
            { 'x-fsign': FLASHSCORE_SIGN, Accept: '*/*' }
        )));
        const games = new Map();
        let failures = 0;
        for (const feed of feeds) {
            if (feed.status === 'fulfilled') collectFlashscoreGames(feed.value, sportId, games);
            else failures++;
        }
        if (failures === feeds.length) throw new Error('Flashscore no respondió');
        const ordered = [...games.values()].sort((a, b) => a.timestamp - b.timestamp);
        if (sportId === FLASHSCORE_BASEBALL_ID) markLidomDoubleheaders(ordered);
        return { games: ordered, partial: failures > 0 };
    }

    async function loadEspnDay(sport, date) {
        const limit = sport === 'NCAAF' ? NCAAF_SCOREBOARD_LIMIT : SCOREBOARD_LIMIT;
        const groups = sport === 'NCAAF' ? NCAAF_GROUPS : [sport === 'CBB' ? 50 : null];
        const url = ESPN_API + '/' + SPORTS_API[sport] + '/scoreboard?dates=' + date.replace(/-/g, '') + '&limit=' + limit;
        const responses = await Promise.allSettled(groups.map(async group => {
            const data = JSON.parse(await requestText(url + (group ? '&groups=' + group : '')));
            if (!Array.isArray(data.events)) throw new Error('Respuesta ESPN sin eventos');
            return data.events;
        }));
        if (responses.every(response => response.status === 'rejected')) throw new Error('ESPN no respondió');
        const games = new Map();
        let capped = false;
        for (const response of responses) {
            if (response.status !== 'fulfilled') continue;
            capped ||= response.value.length >= limit;
            for (const event of response.value) {
                const game = buildEspnGame(String(event?.id ?? ''), event?.competitions?.[0], event?.date, event?.status, sport);
                // ESPN puede devolver toda la temporada de bowls aunque se solicite un solo día.
                if (game?.dateKey === date && !games.has(game.id)) games.set(game.id, game);
            }
        }
        return { games: [...games.values()], partial: responses.some(response => response.status === 'rejected'), capped };
    }

    function addBoxscorePitchers(game, players) {
        for (const [side, team] of [['awayPitcher', game.awayObj], ['homePitcher', game.homeObj]]) {
            if (game[side]) continue;
            const matching = players.find(block => {
                const source = block.team ?? {};
                return (team.id && String(team.id) === String(source.id)) ||
                    (team.abbreviation && textKey(team.abbreviation) === textKey(source.abbreviation));
            });
            const pitching = matching?.statistics?.find(stat =>
                stat.labels?.includes('IP') || /pitch/i.test(stat.name ?? ''));
            const starter = pitching?.athletes?.find(player => player.starter) ?? pitching?.athletes?.[0];
            game[side] = clean(starter?.athlete?.displayName || starter?.athlete?.shortName) || null;
        }
    }

    async function loadSummary(sport, id) {
        const data = JSON.parse(await requestText(ESPN_API + '/' + SPORTS_API[sport] + '/summary?event=' + id));
        const header = data.header;
        const competition = header?.competitions?.[0];
        const receivedId = String(header?.id || competition?.id || '');
        if (receivedId !== id) return null;
        const game = buildEspnGame(id, competition, competition?.date || header?.date, competition?.status || header?.status, sport);
        if (game && sport === 'MLB') addBoxscorePitchers(game, data.boxscore?.players ?? []);
        return game;
    }

    function cachedRequest(cache, key, lifetime, load) {
        const now = Date.now();
        const previous = cache.get(key);
        if (previous && (previous.running || now < previous.expires)) return previous.promise;
        for (const [oldKey, entry] of cache) {
            if (!entry.running && entry.expires <= now) cache.delete(oldKey);
        }
        const entry = { running: true, expires: 0 };
        entry.promise = load().then(value => {
            entry.running = false;
            entry.expires = Date.now() + (value?.partial ? Math.min(lifetime, 5000) : lifetime);
            return value;
        }, error => {
            cache.delete(key);
            throw error;
        });
        cache.set(key, entry);
        return entry.promise;
    }

    const dayRequests = new Map();
    const summaries = new Map();
    const flashscoreWindows = new Map();
    const loadFlashscoreWindow = (sportId, date) => cachedRequest(flashscoreWindows, sportId + ':' + date, 60000,
        () => fetchFlashscoreWindow(sportId, date));
    const loadDay = (sport, date) => cachedRequest(dayRequests, sport + ':' + date, 60000, async () => {
        const league = FLASHSCORE_LEAGUES[sport];
        if (!league) return loadEspnDay(sport, date);
        const { games, partial } = await loadFlashscoreWindow(league.sportId, date);
        return { games: games.filter(game => game.sport === sport && game.dateKey === date), partial };
    });

    function readLink(value) {
        try {
            const url = new URL(clean(value));
            if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return null;
            if (/^(?:(?:www|espndeportes|africa|global)\.)?espn\.(?:com(?:\.(?:ar|au|br|co|mx|pe|ve))?|co\.uk|in|de|nl)$/i.test(url.hostname)) {
                const id = url.pathname.match(/\/(?:gameId|juegoId|jogoId)\/(\d+)(?:\/|$)/i)?.[1] ||
                    [...url.searchParams].find(([key, item]) => /^(?:gameId|juegoId|jogoId)$/i.test(key) && /^\d+$/.test(item))?.[1];
                const path = url.pathname.toLowerCase().split('/');
                const sport = Object.keys(ESPN_SLUG).find(code => path.includes(ESPN_SLUG[code])) ||
                    (path.includes('college-basketball') ? 'CBB' : '');
                return id ? { id, sport, provider: 'ESPN' } : null;
            }
            if (/^(?:www\.)?flashscore\.(?:com|ca|co\.uk|es|de|fr|pt|nl|pl)$/i.test(url.hostname)) {
                const id = url.searchParams.get('mid');
                if (!/^[a-z0-9]+$/i.test(id ?? '')) return null;
                if (/\/(?:american-football|football-americano|futbol-americano)\//i.test(url.pathname)) {
                    return { id, sport: 'CFL', provider: 'Flashscore', flashscoreSportId: FLASHSCORE_LEAGUES.CFL.sportId };
                }
                if (/^\/match\/(?:baseball|beisbol)\//i.test(url.pathname)) {
                    return { id, sport: '', provider: 'Flashscore', flashscoreSportId: FLASHSCORE_BASEBALL_ID };
                }
                if (/^\/(?:match|partido)\/(?:basketball|baloncesto)\//i.test(url.pathname)) {
                    return { id, sport: '', provider: 'Flashscore', flashscoreSportId: FLASHSCORE_BASKETBALL_ID };
                }
            }
        } catch {
            // El usuario puede estar pegando o editando una URL incompleta.
        }
        return null;
    }

    function parseDate(value) {
        const text = textKey(value);
        let date = text;
        if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) {
            const parts = text.match(/^(\d{1,2})\s+(?:de\s+)?([a-z]{3,10})\.?\s+(?:de\s+)?(\d{4})$/);
            const month = parts && SPANISH_MONTHS.indexOf(parts[2].slice(0, 3)) + 1;
            if (!month) return '';
            date = parts[3] + '-' + String(month).padStart(2, '0') + '-' + parts[1].padStart(2, '0');
        }
        const utc = new Date(date + 'T00:00:00Z');
        return Number.isFinite(utc.getTime()) && utc.toISOString().slice(0, 10) === date ? date : '';
    }

    function timeMinutes(value) {
        const match = clean(value).match(/^(\d{1,2}):(\d{2})\s*(?:(AM|PM))?$/i);
        if (!match) return null;
        const hour = Number(match[1]);
        const minute = Number(match[2]);
        const period = match[3]?.toUpperCase();
        if (minute > 59 || (period ? hour < 1 || hour > 12 : hour > 23)) return null;
        return (period ? hour % 12 + (period === 'PM' ? 12 : 0) : hour) * 60 + minute;
    }

    function leagueCode(value) {
        const key = textKey(value).replace(/[-_.]/g, ' ').replace(/\s+/g, ' ');
        if (/^(?:CBB|NCAAB|NCAAM|NCAA(?: MEN(?:'S)?)?|COLLEGE BASKETBALL|MEN'S COLLEGE BASKETBALL)$/i.test(key)) return 'CBB';
        if (/^(?:EURO ?LEAGUE|EUROLIGA)$/i.test(key)) return 'IBB';
        if (/^(?:CFB|NCAAF|COLLEGE FOOTBALL|FOOTBALL COLEGIAL|FUTBOL AMERICANO (?:COLEGIAL|UNIVERSITARIO))(?:\s+(?:FBS|FCS))?$/i.test(key)) return 'NCAAF';
        if (/^(?:CFL|CANADA CFL|CANADIAN FOOTBALL)$/i.test(key)) return 'CFL';
        if (/^(?:SOCCER|FUTBOL|(?:FOOTBALL|FUTBOL) SOCCER)$/i.test(key)) return 'SOCCER';
        const upper = key.toUpperCase();
        return Object.hasOwn(SPORT_LABELS, upper) ? upper : '';
    }

    function eventTable(row) {
        const table = row?.closest('table');
        const headers = [...(table?.tHead?.rows[0]?.cells ?? [])].map(cell => textKey(cell.textContent));
        return headers.some(header => /\bhora\b.*\bsn\b/.test(header)) &&
            headers.includes('visitante') && headers.includes('local') ? table : null;
    }

    function eventIdFromRow(row, table) {
        const column = [...table.tHead.rows[0].cells].findIndex(cell => /\bhora\b.*\bsn\b/.test(textKey(cell.textContent)));
        const cell = row.cells[column];
        if (!cell) return '';
        const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
        const ids = [];
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            if (!node.parentElement?.closest('button, a') && /^\d{5,}$/.test(clean(node.nodeValue))) {
                ids.push(clean(node.nodeValue));
            }
        }
        const values = unique(ids);
        return values.length === 1 ? values[0] : '';
    }

    function sportFromTable(table) {
        for (let group = table?.parentElement; group && !group.matches('main, body'); group = group.parentElement) {
            if (group.querySelectorAll('table').length !== 1) break;
            const walker = document.createTreeWalker(group, NodeFilter.SHOW_TEXT);
            const codes = [];
            for (let node = walker.nextNode(); node; node = walker.nextNode()) {
                const parent = node.parentElement;
                if (!parent || parent.closest('table, button, a, [role="dialog"]') || !visible(parent)) continue;
                const code = leagueCode(node.nodeValue);
                if (code) codes.push(code);
            }
            if (codes.length) return unique(codes).length === 1 ? codes[0] : '';
        }
        return '';
    }

    let lastEdit = null;
    function captureEdit(event) {
        if (!onCentral()) return;
        const button = event.target.closest?.('button, a');
        if (!button || ![button.getAttribute('aria-label'), button.title, button.textContent]
            .some(label => /^editar(?: evento)?$/i.test(clean(label)))) return;
        const row = button.closest('tr');
        const table = eventTable(row);
        if (table) lastEdit = { id: eventIdFromRow(row, table), table };
    }

    function sportFromEventId(id) {
        if (lastEdit?.id === id && lastEdit.table.isConnected) {
            const code = sportFromTable(lastEdit.table);
            if (code) return code;
        }
        const tables = new Set();
        for (const row of document.querySelectorAll('main table tbody tr')) {
            const table = eventTable(row);
            if (table && eventIdFromRow(row, table) === id) tables.add(table);
        }
        return tables.size === 1 ? sportFromTable([...tables][0]) : '';
    }

    function displayedTeams(scope) {
        const describedBy = clean(scope.getAttribute('aria-describedby')).split(/\s+/).filter(Boolean);
        const descriptions = describedBy.map(id => document.getElementById(id)).filter(node => scope.contains(node));
        for (const node of [...descriptions, ...scope.querySelectorAll('p')]) {
            const pair = clean(node.textContent).match(/^(.+?)\s+vs\.?\s+(.+)$/i);
            if (pair) return { away: pair[1], home: pair[2] };
        }

        const labels = [...scope.querySelectorAll('span, div, b, strong, label')];
        function teamFor(role) {
            const label = labels.find(node => clean(node.textContent).toUpperCase() === role && !node.children.length);
            const next = label?.nextElementSibling;
            return clean(next?.textContent);
        }
        const away = teamFor('AWAY');
        const home = teamFor('HOME');
        return away && home ? { away, home } : null;
    }

    function modalSchedule(scope) {
        const controls = [...scope.querySelectorAll('button, input[type="date"], input[type="time"]')]
            .filter(node => visible(node) && node.closest('[role="dialog"], dialog[open]') === scope);
        const values = controls.map(node => clean(node.value || node.textContent));
        const dates = unique(values.map(parseDate));
        const times = unique(values.filter(value => timeMinutes(value) !== null));
        return { date: dates.length === 1 ? dates[0] : '', time: times.length === 1 ? times[0] : '' };
    }

    function resultsUrlLabel(value) {
        return /^(?:url de resultados del evento|event[\s_-]*results?[\s_-]*url)$/i.test(clean(value));
    }

    function findResultsField(scope) {
        const fields = [...scope.querySelectorAll('input:not([type]), input[type="text"], input[type="url"], textarea')].filter(visible);
        const named = fields.filter(field => [
            field.id, field.name, field.getAttribute('aria-label'),
            ...[...(field.labels ?? [])].map(label => label.textContent),
            ...clean(field.getAttribute('aria-labelledby')).split(/\s+/).filter(Boolean)
                .map(id => document.getElementById(id)?.textContent)
        ].some(resultsUrlLabel));
        if (named.length) return named.length === 1 ? named[0] : null;

        const candidates = new Set();
        for (const label of scope.querySelectorAll('label, span, div, p')) {
            if (!resultsUrlLabel(label.textContent) || [...label.children].some(child => resultsUrlLabel(child.textContent))) continue;
            for (let group = label; group && group !== scope; group = group.parentElement) {
                const local = fields.filter(field => group.contains(field));
                if (!local.length) continue;
                if (local.length === 1 && /^https?:\/\//i.test(local[0].placeholder)) candidates.add(local[0]);
                break;
            }
        }
        return candidates.size === 1 ? [...candidates][0] : null;
    }

    function readActual(scope) {
        const links = [...scope.querySelectorAll('a[href]')].filter(link => {
            const surrounding = clean(link.parentElement?.textContent);
            return /^actual\s*:/i.test(surrounding);
        });
        const supported = unique(links.map(link => clean(link.getAttribute('href'))).filter(readLink));
        return supported.length === 1 ? supported[0] : '';
    }

    function readEditor() {
        if (!onCentral()) return null;
        const matches = [];
        for (const scope of document.querySelectorAll('[role="dialog"], dialog[open]')) {
            if (!visible(scope)) continue;
            const heading = [...scope.querySelectorAll('h1, h2, h3, [role="heading"]')].find(node =>
                EDIT_TITLE.test(clean(node.textContent)));
            const title = clean(heading?.textContent).match(EDIT_TITLE);
            if (title) matches.push({ scope, title });
        }
        if (matches.length !== 1) return null;
        const { scope, title } = matches[0];
        const field = findResultsField(scope);
        if (!field) return null;
        return {
            scope, field, id: title[2], category: title[1], actual: readActual(scope),
            teams: displayedTeams(scope), ...modalSchedule(scope)
        };
    }

    function chooseSport(editor, tableSport) {
        if (tableSport) return tableSport;
        const category = textKey(editor.category);
        const linked = (readLink(editor.field.value) || readLink(editor.actual))?.sport;
        return leagueCode(category) || linked ||
            ({ futbol: 'SOCCER', soccer: 'SOCCER', hockey: 'NHL' })[category] || '';
    }

    function onCentral() {
        return location.origin === 'https://central.roversport.net' && location.pathname === CENTRAL_PATH;
    }

    function setReactValue(field, value) {
        const win = field.ownerDocument.defaultView;
        const prototype = field.tagName === 'TEXTAREA' ? win.HTMLTextAreaElement.prototype : win.HTMLInputElement.prototype;
        const setter = Object.getOwnPropertyDescriptor(prototype, 'value')?.set;
        if (!setter || field.disabled || field.readOnly || !field.isConnected) return false;
        setter.call(field, value);
        field.dispatchEvent(new win.Event('input', { bubbles: true }));
        return field.isConnected && field.value === value;
    }

    function createPanel() {
        const panel = document.createElement('section');
        panel.id = TOOL_ID;
        panel.setAttribute('aria-label', 'Link Events ESPN React');
        panel.innerHTML = `
            <div class="les-controls">
                <select aria-label="Liga para buscar eventos"></select>
                <input type="search" aria-label="Buscar equipo" placeholder="Buscar equipo en ESPN o Flashscore" autocomplete="off">
            </div>
            <div class="les-results" id="les-game-results" role="listbox" aria-label="Partidos encontrados" hidden></div>
            <div class="les-current" hidden>
                <div class="les-linked-loading" role="status" hidden>
                    <span class="les-spinner" aria-hidden="true"></span>
                    <span class="les-screen-reader">Consultando el enlace…</span>
                </div>
                <div class="les-linked-info">
                    <strong class="les-game"></strong>
                    <span class="les-schedule" hidden></span>
                    <small class="les-verification" role="status"></small>
                </div>
                <button type="button" data-les-clear aria-label="Quitar enlace" title="Quitar enlace">×</button>
            </div>
            <div class="les-status" role="status" aria-live="polite"></div>
            <div class="les-warning" role="status" hidden></div>
            <div class="les-pitchers" hidden></div>
        `.trim();
        const sport = panel.querySelector('select');
        sport.append(new Option('Elige la liga', ''));
        for (const [code, label] of Object.entries(SPORT_LABELS)) sport.append(new Option(label, code));
        const search = panel.querySelector('input');
        search.setAttribute('role', 'combobox');
        search.setAttribute('aria-autocomplete', 'list');
        search.setAttribute('aria-controls', 'les-game-results');
        search.setAttribute('aria-expanded', 'false');
        return {
            panel, sport, search, list: panel.querySelector('.les-results'), status: panel.querySelector('.les-status'),
            detail: panel.querySelector('.les-current'), game: panel.querySelector('.les-game'),
            loading: panel.querySelector('.les-linked-loading'), linkedInfo: panel.querySelector('.les-linked-info'),
            schedule: panel.querySelector('.les-schedule'), verification: panel.querySelector('.les-verification'),
            clear: panel.querySelector('[data-les-clear]'), warning: panel.querySelector('.les-warning'),
            pitchers: panel.querySelector('.les-pitchers')
        };
    }

    function installStyles() {
        const style = document.createElement('style');
        style.id = TOOL_ID + '-style';
        if (document.getElementById(style.id)) return;
        style.textContent = `
            #link-events-espn-react { box-sizing:border-box; width:100%; margin:0 0 8px;
                padding:8px; border:1px solid #6389ce; border-radius:8px; color:inherit;
                position:relative; font:400 12px/1.35 system-ui,sans-serif; text-transform:none; }
            #link-events-espn-react [hidden] { display:none !important; }
            #link-events-espn-react .les-controls { display:grid; grid-template-columns: minmax(90px, 28%) minmax(0,1fr); gap:6px; }
            #link-events-espn-react :is(input, select, button) { margin:0; box-sizing:border-box;
                border:1px solid #8797b0; border-radius:5px; padding:5px 7px; background:Canvas;
                color:CanvasText; font:inherit; min-width:0; }
            #link-events-espn-react .les-results { position:absolute; z-index:10; inset-inline:8px;
                max-height:min(220px, 34vh); overflow:auto; background:Canvas; color:CanvasText;
                border:1px solid #6389ce; border-radius:5px; box-shadow:0 4px 12px #0004; }
            #link-events-espn-react .les-option { display:flex; justify-content:space-between; gap:8px;
                padding:6px 8px; cursor:pointer; font:inherit; }
            #link-events-espn-react .les-option[aria-selected="true"] { background:#1d56a8; color:white; }
            #link-events-espn-react .les-option + .les-option { border-top:1px solid #8797b055; }
            #link-events-espn-react .les-option small { flex-shrink:0; font:inherit; font-size:11px; }
            #link-events-espn-react .les-status { margin-top:5px; min-height:1lh; }
            #link-events-espn-react .les-current { display:flex; gap:6px; justify-content:space-between;
                align-items:center; margin-top:6px; padding:4px 5px 4px 8px; border:1px solid #8797b0;
                border-radius:4px; }
            #link-events-espn-react .les-current[data-linked="true"] { background:#e8f5e9;
                border-color:#b8d4be; color:#245d30; }
            #link-events-espn-react .les-current[data-loading="true"] { padding-inline:5px; }
            #link-events-espn-react .les-linked-loading { display:grid; place-items:center; flex:1; min-block-size:26px; }
            #link-events-espn-react .les-spinner { box-sizing:border-box; inline-size:18px; block-size:18px;
                border:2px solid #bcd5c2; border-block-start-color:currentColor; border-radius:50%;
                animation:les-spin .75s linear infinite; }
            #link-events-espn-react .les-screen-reader { position:absolute; inline-size:1px; block-size:1px;
                clip-path:inset(50%); overflow:hidden; white-space:nowrap; }
            @keyframes les-spin { to { transform:rotate(1turn); } }
            @media (prefers-reduced-motion:reduce) { #link-events-espn-react .les-spinner { animation:none; } }
            #link-events-espn-react .les-linked-info { display:flex; flex-wrap:wrap; align-items:baseline;
                gap:2px 6px; min-width:0; overflow-wrap:anywhere; }
            #link-events-espn-react .les-schedule { border-inline-start:1px solid #9cb5a1;
                padding-inline-start:6px; color:#374b3b; font-variant-numeric:tabular-nums; }
            #link-events-espn-react .les-verification { color:#374b3b; font-size:11px; }
            #link-events-espn-react [data-les-clear] { display:grid; place-items:center; inline-size:26px;
                block-size:26px; flex:none; padding:0; border:0; background:transparent; color:#a51e35;
                font:bold 18px/1 system-ui,sans-serif; cursor:pointer; }
            #link-events-espn-react [data-les-clear]:not(:disabled):hover { background:#f9dfe5; }
            #link-events-espn-react [data-les-clear]:focus-visible { outline:2px solid #a51e35; }
            #link-events-espn-react [data-les-clear]:disabled { opacity:.5; cursor:default; }
            #link-events-espn-react .les-warning { margin-top:4px; padding:4px 6px; color:#8a3310;
                background:#fff0d6; border-radius:4px; }
            #link-events-espn-react .les-warning[data-inverted="true"] { color:#9a1b13; background:#fee1de; }
            #link-events-espn-react .les-pitchers { margin-top:4px; }
        `.trim();
        document.head.append(style);
    }

    let active = null;

    function createSession(editor) {
        installStyles();
        const ui = createPanel();
        const session = {
            ...ui, editor, tableSport: sportFromEventId(editor.id), manualSport: '',
            dayKey: '', games: [], filtered: [], index: -1, listOpen: false, dayLoad: null, linkKey: '',
            linkedGame: null, selection: null, cleared: false
        };
        ui.search.addEventListener('focus', () => openSearch(session));
        ui.search.addEventListener('click', () => openSearch(session));
        ui.search.addEventListener('input', () => {
            session.index = -1;
            openSearch(session);
        });
        ui.sport.addEventListener('change', () => {
            session.manualSport = ui.sport.value;
            closeSearch(session);
            syncSession(session, readEditor());
        });
        ui.list.addEventListener('mousedown', event => event.preventDefault());
        ui.list.addEventListener('click', event => {
            const item = event.target.closest('[data-game-index]');
            if (item) selectGame(session, session.filtered[Number(item.dataset.gameIndex)]);
        });
        ui.clear.addEventListener('click', () => writeLink(session, ''));
        return session;
    }

    function setText(node, text) {
        if (node.textContent !== text) node.textContent = text;
    }

    function closeSearch(session) {
        session.listOpen = false;
        session.list.hidden = true;
        session.index = -1;
        session.search.setAttribute('aria-expanded', 'false');
        session.search.removeAttribute('aria-activedescendant');
    }

    function teamAliases(team) {
        return [team.displayName, team.shortDisplayName, team.name, team.abbreviation, team.location, team.nickname,
            team.alternativeName, ...(team.roverAliases ?? [])]
            .filter(Boolean).map(textKey);
    }

    function filteredGames(games, input, sport) {
        const query = textKey(input);
        if (!query) return games;
        const prefix = sport === 'LIDOM' ? query.match(LIDOM_GAME_PREFIX) : null;
        const slot = prefix ? Number(prefix[1]) : null;
        const terms = (prefix ? query.slice(prefix[0].length) : query).split(/\s+/).filter(Boolean);
        return games.filter(game => {
            if (slot && game.doubleheaderGame !== slot) return false;
            const names = teamAliases(game.awayObj).concat(teamAliases(game.homeObj));
            return terms.every(token => sport === 'LIDOM' && LIDOM_ABBREVIATIONS.has(token)
                ? names.includes(token) : names.some(name => name.includes(token)));
        });
    }

    function doubleheaderLabel(game) {
        if (game.doubleheaderGame === 0) return 'ID ' + game.id;
        return game.doubleheaderGame ? 'G' + game.doubleheaderGame : '';
    }

    function gameTime(game) {
        return [game.startTime, doubleheaderLabel(game), game.status].filter(Boolean).join(' · ');
    }

    function linkedSchedule(dateKey, startTime, status, gameLabel) {
        const [, month, day] = (dateKey || '').split('-');
        const shortDate = month && day ? Number(month) + '/' + Number(day) : '';
        const dateAndTime = [shortDate, startTime].filter(Boolean).join(', ');
        return [dateAndTime, gameLabel, status].filter(Boolean).join(' · ');
    }

    function renderList(session) {
        if (!session.listOpen) return;
        session.filtered = filteredGames(session.games, session.search.value, session.sport.value);
        if (session.index >= session.filtered.length) session.index = -1;
        const fragment = document.createDocumentFragment();
        session.filtered.forEach((game, index) => {
            const item = document.createElement('div');
            item.id = 'les-game-' + index;
            item.className = 'les-option';
            item.dataset.gameIndex = String(index);
            item.setAttribute('role', 'option');
            const name = document.createElement('span');
            name.textContent = game.name;
            const time = document.createElement('small');
            time.textContent = gameTime(game);
            item.append(name, time);
            fragment.append(item);
        });
        if (!session.filtered.length) {
            const empty = document.createElement('div');
            empty.className = 'les-option';
            empty.textContent = session.dayLoad ? 'Cargando…' : 'Sin resultados';
            fragment.append(empty);
        }
        session.list.replaceChildren(fragment);
        session.list.hidden = false;
        session.search.setAttribute('aria-expanded', 'true');
        highlight(session);
    }

    function highlight(session) {
        [...session.list.querySelectorAll('[role="option"]')].forEach((item, index) => {
            item.setAttribute('aria-selected', String(index === session.index));
        });
        const option = session.list.children[session.index];
        if (option) {
            session.search.setAttribute('aria-activedescendant', option.id);
            option.scrollIntoView({ block: 'nearest' });
        } else {
            session.search.removeAttribute('aria-activedescendant');
        }
    }

    function openSearch(session) {
        if (active !== session || !session.sport.value || !session.editor.date) return;
        session.listOpen = true;
        updateDay(session);
        renderList(session);
    }

    function handleKey(session, event) {
        if (!['ArrowDown', 'ArrowUp', 'Enter', 'Escape'].includes(event.key) || event.isComposing) return;
        if (event.key === 'Escape' && !session.listOpen) return;
        event.preventDefault();
        event.stopPropagation();
        if (event.key === 'Escape') {
            closeSearch(session);
            return;
        }
        if (!session.listOpen) openSearch(session);
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            if (!session.filtered.length) return;
            const last = session.filtered.length - 1;
            session.index = event.key === 'ArrowDown' ? Math.min(last, session.index + 1) :
                (session.index < 0 ? last : Math.max(0, session.index - 1));
            highlight(session);
            return;
        }
        const query = textKey(session.search.value);
        const exact = query ? session.filtered.filter(game =>
            [game.awayObj, game.homeObj].some(team => teamAliases(team).includes(query))) : [];
        const game = session.filtered[session.index] ||
            ((event.ctrlKey || event.metaKey || (query && session.filtered.length === 1)) ? session.filtered[0] : null) ||
            (exact.length === 1 ? exact[0] : null);
        if (game) selectGame(session, game);
    }

    function selectGame(session, game) {
        if (!game || !session.games.includes(game) || !writeLink(session, game.link, game)) return;
        session.search.value = '';
        closeSearch(session);
    }

    function liveEditorFor(session) {
        const editor = readEditor();
        return active === session && editor?.scope === session.editor.scope &&
            editor.id === session.editor.id && editor.field === session.editor.field &&
            editor.date === session.editor.date ? editor : null;
    }

    function writeLink(session, value, game = null) {
        const editor = liveEditorFor(session);
        if (!editor || !setReactValue(editor.field, value)) {
            setText(session.status, 'Central cambió el formulario. Vuelve a seleccionar el enlace.');
            scheduleSync();
            return false;
        }
        session.selection = game;
        session.cleared = !value;
        if (!value) {
            session.search.value = '';
            closeSearch(session);
        }
        syncSession(session, readEditor());
        return true;
    }

    function updateDay(session) {
        const { date } = session.editor;
        const sport = session.sport.value;
        const key = sport && date ? sport + ':' + date : '';
        if (session.dayKey !== key) {
            session.dayKey = key;
            session.dayLoad = null;
            session.dayLoaded = false;
            session.games = [];
            session.filtered = [];
            session.index = -1;
            session.selection = null;
        }
        if (!key) {
            setText(session.status, sport ? 'Selecciona la fecha del evento.' : 'Selecciona la liga para buscar partidos.');
            return;
        }
        if (session.dayLoad || (session.dayLoaded && Date.now() - session.dayLoaded < 60000)) return;
        const request = loadDay(sport, date);
        session.dayLoad = request;
        setText(session.status, 'Cargando ' + SPORT_LABELS[sport] + '…');
        request.then(({ games, partial, capped }) => {
            if (active !== session || session.dayLoad !== request || session.dayKey !== key) return;
            session.dayLoad = null;
            session.dayLoaded = Date.now() - (partial ? 55000 : 0);
            session.games = games;
            const note = partial ? ' · datos parciales de la fuente' : capped ? ' · límite de ESPN alcanzado' : '';
            setText(session.status, games.length + ' partidos · ' + date + note);
            renderList(session);
            renderLinked(session);
        }, error => {
            if (active !== session || session.dayLoad !== request || session.dayKey !== key) return;
            session.dayLoad = null;
            session.dayLoaded = Date.now() - 55000;
            setText(session.status, error.message);
            renderList(session);
            renderLinked(session);
        });
    }

    function effectiveLink(session, editor) {
        const value = clean(editor.field.value);
        return readLink(value) || (session.cleared ? null : readLink(editor.actual));
    }

    function linkedSport(session, link) {
        return link.sport || (link.provider === 'ESPN' && Object.hasOwn(SPORTS_API, session.sport.value) ? session.sport.value : '');
    }

    function renderLinked(session) {
        const editor = session.editor;
        const link = effectiveLink(session, editor);
        const inferredSport = link && linkedSport(session, link);
        const sameSource = inferredSport === session.sport.value || Boolean(link?.flashscoreSportId &&
            link.flashscoreSportId === FLASHSCORE_LEAGUES[session.sport.value]?.sportId);
        const cached = link && sameSource ? session.games.find(game => game.id === link.id) : null;
        const game = link && [session.linkedGame, session.selection, cached].find(candidate =>
            candidate?.id === link.id && candidate.sourceLabel === link.provider);
        const sourceSport = game?.sport || inferredSport;
        const pending = session.summaryRequest || (sameSource && session.dayLoad);
        const loading = Boolean(link && !game && pending);
        session.detail.hidden = !link && !clean(editor.field.value);
        session.detail.dataset.linked = String(Boolean(link));
        session.detail.dataset.loading = String(loading);
        session.loading.hidden = !loading;
        session.linkedInfo.hidden = loading;
        session.clear.hidden = loading;
        const teams = editor.teams;
        const editorName = teams && teams.away + ' @ ' + teams.home;
        const title = link ? game?.name || editorName || link.provider + ' #' + link.id : 'Enlace en el formulario';
        const prefix = link && !readLink(editor.field.value) ? 'Actual · ' : '';
        setText(session.game, prefix + title);
        const schedule = game ? linkedSchedule(game.dateKey, game.startTime, game.status, doubleheaderLabel(game)) :
            (link ? linkedSchedule(editor.date, editor.time) : '');
        session.schedule.hidden = !schedule;
        setText(session.schedule, schedule);
        const verification = link && !game && !loading ? 'Central · sin confirmar' : '';
        setText(session.verification, verification);
        const warnings = [];
        if (sourceSport && session.sport.value && sourceSport !== session.sport.value) {
            warnings.push('El enlace corresponde a ' + SPORT_LABELS[sourceSport] + '.');
        }
        const order = classifyTeamOrder(editor.teams, game);
        if (order === 'inverted') warnings.push('Orden invertido: visitante y local no coinciden con ' + game.sourceLabel + '.');
        if (game?.doubleheaderGame && order !== 'unknown' && game.dateKey === editor.date) {
            const roverSlot = [teams.away, teams.home].some(name => clean(name).match(LIDOM_GAME_PREFIX)?.[1] === '2') ? 2 : 1;
            if (roverSlot !== game.doubleheaderGame) {
                warnings.push('Juego distinto: Central G' + roverSlot + ' · Flashscore G' + game.doubleheaderGame + '.');
            }
        }
        if (game?.dateKey && editor.date && game.dateKey !== editor.date) {
            warnings.push('Fecha distinta: Central ' + editor.date + ' · ' + game.sourceLabel + ' ' + game.dateKey + '.');
        }
        const centralTime = timeMinutes(editor.time);
        const sourceTime = timeMinutes(game?.startTime);
        if (centralTime !== null && (game?.startTime === 'TBA' || (sourceTime !== null && sourceTime !== centralTime))) {
            warnings.push('Hora distinta: Central ' + editor.time + ' · ' + game.sourceLabel + ' ' + game.startTime + '.');
        }
        session.warning.hidden = !warnings.length;
        session.warning.dataset.inverted = String(order === 'inverted');
        setText(session.warning, warnings.join(' '));
        const pitchers = [
            game?.awayPitcher && 'Visitante: ' + game.awayPitcher,
            game?.homePitcher && 'Local: ' + game.homePitcher
        ].filter(Boolean);
        session.pitchers.hidden = !pitchers.length;
        setText(session.pitchers, pitchers.length ? 'Lanzadores probables · ' + pitchers.join(' · ') : '');
    }

    function updateLinked(session) {
        const link = effectiveLink(session, session.editor);
        const sport = link && linkedSport(session, link);
        const { date } = session.editor;
        const flashscoreId = link?.flashscoreSportId;
        const key = flashscoreId ? 'Flashscore:' + flashscoreId + ':' + date + ':' + link.id :
            (sport ? sport + ':' + link.id : '');
        if (key !== session.linkKey) {
            session.linkKey = key;
            session.linkedGame = null;
            let request = null;
            if (flashscoreId && date) {
                request = loadFlashscoreWindow(flashscoreId, date).then(({ games }) => games.find(game => game.id === link.id));
            } else if (!flashscoreId && sport) {
                request = cachedRequest(summaries, key, LINKED_REFRESH_DEDUPE_MS, () => loadSummary(sport, link.id));
            }
            session.summaryRequest = request;
            const finish = game => {
                if (active !== session || session.linkKey !== key || session.summaryRequest !== request) return;
                session.summaryRequest = null;
                session.linkedGame = game ?? null;
                renderLinked(session);
            };
            request?.then(finish, () => finish(null));
        }
        renderLinked(session);
    }

    function syncSession(session, editor) {
        if (!editor || editor.id !== session.editor.id || editor.scope !== session.editor.scope) {
            scheduleSync();
            return;
        }
        session.editor = editor;
        const sport = session.manualSport || chooseSport(editor, session.tableSport);
        if (session.sport.value !== sport) {
            session.sport.value = sport;
            closeSearch(session);
        }
        session.search.disabled = !sport || !editor.date || editor.field.disabled || editor.field.readOnly;
        session.clear.disabled = editor.field.disabled || editor.field.readOnly;
        const anchor = editor.field.closest('label') || editor.field;
        const parent = anchor.parentElement;
        if (session.panel.parentElement !== parent) parent.insertBefore(session.panel, anchor);
        updateDay(session);
        updateLinked(session);
    }

    function sync() {
        const editor = readEditor();
        if (active && (!editor || active.editor.scope !== editor.scope || active.editor.id !== editor.id)) {
            active.panel.remove();
            active = null;
        }
        if (!editor) return;
        if (!active) active = createSession(editor);
        syncSession(active, editor);
    }

    let scheduled = false;
    function scheduleSync() {
        if (scheduled || (!onCentral() && !active)) return;
        scheduled = true;
        requestAnimationFrame(() => {
            scheduled = false;
            sync();
        });
    }

    function ownNode(node) {
        const element = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
        return Boolean(element?.id === TOOL_ID || element?.closest('#' + TOOL_ID));
    }

    // El editor se monta en un portal. Observamos el DOM y los cambios de ruta sin usar el estado interno de React.
    if (document.documentElement.dataset.linkEventsEspnReact !== 'active') {
        document.documentElement.dataset.linkEventsEspnReact = 'active';
        window.addEventListener('keydown', event => {
            if (active && event.target === active.search) handleKey(active, event);
        }, true);
        document.addEventListener('click', event => {
            if (!onCentral()) return;
            captureEdit(event);
            if (active && !active.panel.contains(event.target)) closeSearch(active);
            scheduleSync();
        }, true);
        for (const type of ['input', 'change']) {
            document.addEventListener(type, event => {
                if (!onCentral()) return;
                if (active && event.target === active.editor.field && event.isTrusted && clean(event.target.value)) {
                    active.cleared = false;
                    active.selection = null;
                }
                if (!ownNode(event.target)) scheduleSync();
            }, true);
        }
        const editorObserver = new MutationObserver(records => {
            if (records.some(record => {
                if (ownNode(record.target)) return false;
                const nodes = [...record.addedNodes, ...record.removedNodes];
                return !nodes.length || nodes.some(node => !ownNode(node));
            })) scheduleSync();
        });
        const editorObserverOptions = {
            subtree: true, childList: true, characterData: true, attributes: true,
            attributeFilter: ['href', 'hidden', 'aria-hidden', 'data-state', 'disabled', 'readonly', 'style', 'class']
        };
        let observingEditor = false;
        function updateRoute() {
            if (!onCentral()) {
                if (observingEditor) editorObserver.disconnect();
                observingEditor = false;
                active?.panel.remove();
                active = null;
                lastEdit = null;
                return;
            }
            if (!observingEditor) {
                editorObserver.observe(document.body, editorObserverOptions);
                observingEditor = true;
            }
            scheduleSync();
        }

        // @include permite escuchar la navegación interna aunque se abra otra pantalla primero.
        window.addEventListener('urlchange', updateRoute);
        window.addEventListener('popstate', updateRoute);
        updateRoute();
    }
})();
