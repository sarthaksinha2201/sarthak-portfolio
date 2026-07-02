const router = require('express').Router();
const https  = require('https');
const cache  = require('../lib/cache');

const USERNAME = process.env.GITHUB_USERNAME || 'sarthaksinha2201';
const TOKEN    = process.env.GITHUB_TOKEN || '';

function ghFetch(path) {
  return new Promise((resolve, reject) => {
    const opts = {
      hostname: 'api.github.com',
      path,
      headers: {
        'User-Agent': 'portfolio-server/1.0',
        Accept: 'application/vnd.github.v3+json',
        ...(TOKEN ? { Authorization: `token ${TOKEN}` } : {}),
      },
    };
    https.get(opts, res => {
      let raw = '';
      res.on('data', c => raw += c);
      res.on('end', () => {
        try { resolve(JSON.parse(raw)); }
        catch { reject(new Error('Invalid JSON from GitHub')); }
      });
    }).on('error', reject);
  });
}

/* GET /api/github/stats — user profile + aggregated repo stats */
router.get('/stats', async (req, res) => {
  const cacheKey = `gh-stats-${USERNAME}`;
  const cached   = cache.get(cacheKey);
  if (cached) return res.json(cached);

  try {
    const [user, repos] = await Promise.all([
      ghFetch(`/users/${USERNAME}`),
      ghFetch(`/users/${USERNAME}/repos?per_page=100&sort=updated`),
    ]);

    if (user.message) return res.status(404).json({ error: user.message });

    const totalStars = Array.isArray(repos) ? repos.reduce((s, r) => s + r.stargazers_count, 0) : 0;
    const languages  = Array.isArray(repos)
      ? [...new Set(repos.filter(r => r.language).map(r => r.language))].slice(0, 8)
      : [];

    const payload = {
      login:      user.login,
      name:       user.name,
      bio:        user.bio,
      avatar:     user.avatar_url,
      followers:  user.followers,
      following:  user.following,
      publicRepos: user.public_repos,
      totalStars,
      languages,
      url:        user.html_url,
    };

    cache.set(cacheKey, payload, 3_600_000); /* 1 hour */
    res.json(payload);
  } catch (err) {
    console.error('[github] stats error:', err.message);
    res.status(502).json({ error: 'Could not reach GitHub API' });
  }
});

/* GET /api/github/repos — public repos list (top 6 by stars) */
router.get('/repos', async (req, res) => {
  const cacheKey = `gh-repos-${USERNAME}`;
  const cached   = cache.get(cacheKey);
  if (cached) return res.json(cached);

  try {
    const repos = await ghFetch(`/users/${USERNAME}/repos?per_page=100&sort=pushed`);
    if (!Array.isArray(repos)) return res.status(502).json({ error: 'Unexpected GitHub response' });

    const top = repos
      .filter(r => !r.fork)
      .sort((a, b) => b.stargazers_count - a.stargazers_count)
      .slice(0, 6)
      .map(r => ({
        name:        r.name,
        description: r.description,
        url:         r.html_url,
        language:    r.language,
        stars:       r.stargazers_count,
        forks:       r.forks_count,
        updatedAt:   r.pushed_at,
      }));

    cache.set(cacheKey, top, 3_600_000);
    res.json(top);
  } catch (err) {
    console.error('[github] repos error:', err.message);
    res.status(502).json({ error: 'Could not reach GitHub API' });
  }
});

module.exports = router;
