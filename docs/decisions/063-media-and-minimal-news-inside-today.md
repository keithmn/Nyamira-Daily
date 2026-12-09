# Decision 63: Media and minimal news inside Today

**Decision.** **Media and minimal news inside Today** (29 Oct 2026, owner-approved). Gusii Daily adds a daily show on YouTube (curated stories of daily life, several hosts) and NY Watch as a podcast: one-on-one conversations with decision makers and others with a stake about the site's data and the week's highlighted figures (it replaces the earlier nightly-show wording). Both live in Today, with news briefs: two to four sentences, dated, sourced, each linked to the dataset it changes, at most three on the home page, below the data. Episodes are a content collection (`src/content/episodes/`) with pages at `/show/<id>/` and `/ny-watch/<id>/`; video loads only when tapped (YouTube's privacy-enhanced player) and audio uses the browser's player. Claims about figures are checked on the episode page; the NY Watch page lists the offices that have appeared. `/learn/episodes/` redirects to `/ny-watch/`. All three pages are Planned until real entries exist; channel links go in `media` in `src/config.js`.

**Why.** The site's purpose is the data; media and news point people to it rather than compete with it.

[Back to the decisions index](../DECISIONS.md)
