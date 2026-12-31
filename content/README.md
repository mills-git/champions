# What goes in Champions

This folder is the source of truth for every fact on the site. These rules say who and what belongs in it. If you're still unsure, open an issue before doing the work. [CONTRIBUTING.md](../CONTRIBUTING.md) shows how to make a change.

## What's here

| Path | Holds |
|---|---|
| `people/`, `teams/` | Players and teams |
| `wins/` | Who won what, and when. Every profile has its own `wins/<id>.yaml`, which the site links to |
| `honours/` | Competitions and awards, with their tiers |
| `sources/` | Where each fact comes from |
| `editions/`, `highlights/` | The day each edition was decided, and highlight videos |
| `portraits.yaml`, `assets/` | Rights records for photos and trophy models |
| `sports.yaml` | The sports |
| `allowed-warnings.yaml` | The only warnings `pnpm content:check` accepts |

## Who gets a profile

A profile (`featured: true`) is for an **adult professional player or a professional team with at least one tier 1 honour**.

- Women's and men's champions meet the same bar.
- Clubs, franchises and national teams all count.
- Retired and historic champions count, including those from a sport's amateur era who played at its top level.
- A player must be 18 or over when the profile is added.
- A profile needs at least one citable source and a country for its flag.

The roster is curated, so meeting the bar doesn't guarantee a profile. Open an issue to propose one.

### Players and teams without a profile

Some people and teams are recorded only so that a win is complete: a national side, a club a player won with, or the other winners of an event, such as Murray at Wimbledon. The bar above doesn't apply to them, and they aren't marked `featured`.

## Which honours belong

An honour already listed in `honours/` belongs, and you can add wins of it. The list is selective.

**In:**

- major competitions, national leagues and cups, and super cups
- recognised individual awards and season rankings

**Out:**

- regional championships within a country, friendly trophies and invitational tournaments
- runner-up finishes
- lower-level tour events, such as ATP 500 and 250 titles, World Golf Championships and other golf tour wins
- conference and division titles
- All-Star style selections, such as the Pro Bowl, All-NBA or a team of the season
- monthly awards
- statistical titles, such as scoring titles
- youth competitions and awards
- national chess championships
- the Pan American Games

**The exceptions**, which are in:

- Olympic silver and bronze medals, and chess Olympiad board medals
- three chess invitationals: Tata Steel, Linares and Norway Chess
- two darts invitationals: Premier League Darts and the PDC Masters (the World Masters from 2025)
- golden boots and top-scorer awards
- youth honours on an adult champion's record: the FIFA U-20 World Cup, the World Junior Chess Championship and Golden Boy

A new honour, sport, region or trophy model starts with an issue. A new honour uses one of the stand-in trophies, so nobody needs Blender.

## Tiers

A tier says how big an honour is within its sport. It groups and orders profiles and cabinets:

| Tier | Shown as | Meaning |
|---|---|---|
| 1 | Major honours | The titles a career or a club is measured by. One of these earns a profile |
| 2 | Other honours | Significant competitions and awards below that level |
| 3 | Minor honours | Super cups, lower divisions and lesser awards |

A maintainer sets the tier of a new honour on its issue. Today's tiers are below.

### Football

| Tier | Honours |
|---|---|
| 1 | FIFA World Cup, UEFA European Championship, Copa América, Olympic Games football tournament, European Cup / UEFA Champions League, FIFA Club World Cup, Intercontinental Cup, FIFA Intercontinental Cup, First Division, Premier League, La Liga, Serie A, German championship, Bundesliga, Ligue 1, Saudi Pro League, MLS Cup, Ballon d'Or, FIFA World Player of the Year, The Best FIFA Men's Player |
| 2 | FA Cup, EFL Cup, Copa del Rey, Coppa Italia, DFB-Pokal, Coupe de France, UEFA Europa League, UEFA Conference League, UEFA Cup Winners' Cup, UEFA Super Cup, UEFA Nations League, Inter-Cities Fairs Cup, Latin Cup, Arab Club Champions Cup, Ibero-American Cup, Finalissima, FIFA U-20 World Cup, Leagues Cup, Supporters' Shield, UEFA Men's Player of the Year, European Golden Shoe, FIFA World Cup Golden Ball, FIFA World Cup Golden Boot, Premier League Golden Boot |
| 3 | FA Community Shield, Second Division, Football League Super Cup, Full Members' Cup, Football League Centenary Trophy, Supercopa de España, Copa de la Liga, Copa Eva Duarte, Supercoppa Italiana, Franz Beckenbauer Supercup, DFL-Ligapokal, Trophée des Champions, Coupe de la Ligue, Ligue 2, Supertaça Cândido de Oliveira, UEFA Intertoto Cup, Campeones Cup, Golden Boy, FIFA Puskás Award, Bundesliga top scorer |

### Tennis

| Tier | Honours |
|---|---|
| 1 | Australian Open, French Open, Wimbledon, US Open, ATP Finals, Olympic Games men's singles, Olympic Games men's doubles, ATP year-end No. 1 |
| 2 | Davis Cup, Indian Wells Masters, Miami Open, Monte-Carlo Masters, Hamburg Masters, Madrid Open, Italian Open, Canadian Open, Cincinnati Open, Shanghai Masters, Paris Masters |
| 3 | ATP Cup |

### Basketball

| Tier | Honours |
|---|---|
| 1 | NBA championship, Olympic Games men's basketball, NBA Finals MVP, NBA Most Valuable Player |
| 2 | NBL championship, NBA Cup, NBA Defensive Player of the Year, NBA Rookie of the Year |
| 3 | NBA All-Star Game MVP, NBA Cup MVP, Olympic basketball MVP |

### American football

| Tier | Honours |
|---|---|
| 1 | Super Bowl, Super Bowl MVP, NFL Most Valuable Player |
| 2 | PFWA NFL MVP, NFL Offensive Player of the Year |
| 3 | NFL Comeback Player of the Year |

### Golf

| Tier | Honours |
|---|---|
| 1 | Masters Tournament, PGA Championship, U.S. Open, The Open Championship |
| 2 | The Players Championship, FedEx Cup, Race to Dubai, Ryder Cup |
| 3 | PGA Tour Player of the Year |

### Chess

| Tier | Honours |
|---|---|
| 1 | World Chess Championship, World Rapid Chess Championship, World Blitz Chess Championship |
| 2 | Chess Olympiad, Chess Olympiad board medal, FIDE World Cup, Candidates Tournament, World Junior Chess Championship, Tata Steel Chess Tournament, Linares International Chess Tournament, Norway Chess, Chess Oscar |

### Darts

| Tier | Honours |
|---|---|
| 1 | PDC World Darts Championship, BDO World Darts Championship, World Matchplay, Premier League Darts |
| 2 | World Grand Prix, UK Open, Grand Slam of Darts, European Championship, Players Championship Finals, PDC Masters, BDO World Masters, World Cup of Darts |
| 3 | World Series of Darts Finals, PDC Player of the Year |

### Rugby union

| Tier | Honours |
|---|---|
| 1 | Rugby World Cup, Six Nations Championship, Tri Nations / The Rugby Championship, Heineken Cup / European Rugby Champions Cup, Super Rugby, Premiership, Top 14, World Rugby Player of the Year |
| 2 | RFU Knockout Cup, National Provincial Championship (New Zealand), Top League (Japan), European Player of the Year |

Two-nation series such as the Bledisloe Cup, and feats within a competition such as a Grand Slam or Triple Crown, are left out.

## Shared, disputed and vacated titles

Show these with a note rather than leaving them out. Word the note neutrally: say what happened, not who was right. A change of status needs a source like any other fact.

| Status | Listed | Counted |
|---|---|---|
| `shared` | Yes, marked | Yes |
| `disputed` | Yes, marked | Yes |
| `vacated`, or replaced by another win (`supersededBy`) | Yes, marked | No |

In a wins file, a plain year or season is enough for an ordinary win. A Super Bowl is labelled by the season it concludes, not the year it was played, with the game named in a note: `{ label: "2001", note: Super Bowl XXXVI }`. Give an edition more detail when it needs it:

```yaml
editions:
  - { label: "2024", status: shared, note: Shared with Ian Nepomniachtchi }
```

A vacated win must also say when it was vacated and why. This example is made up:

```yaml
editions:
  - label: "1999"
    status: vacated
    note: Vacated by the governing body
    statusEvents:
      - { status: vacated, on: 2001-05-01, reason: Vacated by the governing body after a review }
```

If the title went to someone else, add their win and name it on the old one as `supersededBy: recipient:honour:label`.

## Split, renamed and merged competitions

These are set on the honour, in `honours/`:

- **Renamed:** give one honour several `names`, each with its years, so old wins keep the old name. The European Cup and the Champions League are one honour.
- **Merged into a successor:** add `lineage` with `countsToward: true`. First Division titles count with the Premier League and keep their own name.
- **Split:** where one line of a title broke away and was later reunited, name it by period, as with the Classical World Chess Championship. Where two bodies give separate awards, record two honours, as with the NFL and PFWA MVPs.

## Sources

Every published fact needs at least one citable source, and a second, independent one is encouraged. Cite it, but don't copy its text, and don't scrape in bulk. Run `pnpm content:check` after any edit.
