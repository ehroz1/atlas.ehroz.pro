---
title: "GTA and Cyberpunk UI: what game interfaces teach web design"
description: "GTA VI launched on 19 November keeping its font and wanted stars, and Cyberpunk 2077's UI is still studied screen by screen. Six lessons for web designers."
type: howto
primaryKeyword: "gta 6 ui"
secondaryKeywords: ["gta 6 hud", "cyberpunk 2077 ui", "game ui design", "hud design"]
tools: ["interface-in-game", "laws-of-ux", "mobbin", "rive", "codrops"]
categories: ["design", "inspiration"]
published: 2026-11-29T16:00:00+05:00
updated: 2026-11-29
trendSource: "Google Trends, Kazakhstan, 7 days: cyberpunk 2 +1000%, rockstar games gta vi +600%"
sources: ["https://www.rockstargames.com/newswire/article/ak3ak31a49a221/grand-theft-auto-vi-is-now-set-to-launch-november-19-2026", "https://kotaku.com/fans-online-are-debating-if-gta-6s-ui-is-too-simple-and-boring-looks-undercooked-2000729307", "https://freeyork.org/design/gta-6-pricedown-font/", "https://interfaceingame.com/games/cyberpunk-2077/", "https://www.gameshub.com/news/article/cyberpunk-2-team-grows-cdpr-parallel-development-2932836/"]
cover: "./cover.jpg"
coverAlt: "A risograph-style collage of a game interface taken apart: a round minimap, a weapon wheel made of rectangles, a health bar and a glitchy reticle on black with coral accents"
---

On 27 August 2026 Rockstar showed almost half an hour of GTA VI gameplay, and by the next day the argument wasn't about graphics but about the interface. The weapon wheel was called "circular, but made up of rectangles", the health and focus bars ugly, the whole HUD "undercooked". Nearly everyone liked the minimap.

The game came out on 19 November on PS5 and Xbox Series, and the argument goes on. For a web designer it's more useful than any trends roundup: these are the decisions we make every day, just with lower stakes. Cyberpunk 2077 makes a good companion: its interface has been studied screen by screen for six years, and Cyberpunk 2 is back in the news this week.

## Lesson 1. Keep what people recognise, refresh the rest

Rockstar kept what makes GTA recognisable from the first frame: the Pricedown font, the wanted stars, the minimap and the Wasted screen. The icons sit where they always have, only sharper. The brief, the developers said, was for the interface to feel fresh and contemporary for a new generation.

**On a website:** before a redesign, write down the three or four things people know you by. The button colour, the logo typeface, the shape of a card. Leave those alone. Change everything else boldly; regular users will barely notice.

## Lesson 2. One shape language for the whole interface

The most concrete complaint about GTA VI: the weapon wheel is round but built from hard-edged rectangles, while the minimap next to it is curved. Two parts speak different languages, and the eye catches it before you can say why.

**On a website:** corner radius, line weight and icon style should match everywhere. Cards with 16px corners next to sharp-cornered buttons look like two products. The check is easy: put screenshots of five different screens side by side and look at the corners.

## Lesson 3. Minimalism splits the audience

Defenders of GTA VI's HUD say a simple interface keeps you immersed and keeps the series' game-like feel. Critics see no character. Both are right, and that's the point: "simple" and "empty" are different things, and where the line falls depends on the audience.

**On a website:** test a minimalist redesign with long-time users. Newcomers like a clean screen; regulars go looking for the button you "moved into the menu". Jakob's law on [Laws of UX](/tool/laws-of-ux/) is exactly about this: people expect your interface to work like the ones they know.

![Laws of UX: principles with examples, handy in redesign debates](shot:laws-of-ux)

## Lesson 4. The interface inside the world

In GTA VI the phone is now in the character's hand rather than a flat panel over the screen. One of Rockstar's interface designers called it a big shift for the phone interface. Cyberpunk 2077 goes further: the scanner, prompts and hacking interface are explained in the game by the hero's implants, so glitches and interference read as part of the world rather than decoration.

**On a website:** show the interface in context. An app screenshot on a phone in someone's hand explains a product faster than the same screenshot on white. [Mobbin](/tool/mobbin/) is a good place to see how live apps do it.

## Lesson 5. Dense screens rely on hierarchy

On [Interface In Game](/tool/interface-in-game/), Cyberpunk 2077 has more than a hundred screens sorted by type: menus, inventory, stats, map, tutorials. Cyberware and hacking are among the biggest collections. These are dense screens: dozens of stats, item rarity, side-by-side comparisons. And you can still find your way around them.

![Interface In Game: menus, HUDs and inventories, searchable by game and element](shot:interface-in-game)

Three things hold them together: colour encodes a category instead of decorating; the most important number is bigger than the rest; comparisons sit side by side, not on another screen.

**On a website:** the same works for dashboards, pricing tables and account pages. Open Cyberpunk's inventory on Interface In Game next to your own admin panel. The comparison is useful and a bit awkward.

## Lesson 6. Motion should tell you something

In Cyberpunk a glitch appears when the hero is being hacked or an implant malfunctions. It's a signal, not a backdrop. If the screen shook all the time, the signal would stop working.

**On a website:** animation earns its place when it reports a state: pressed, loading, error, done. Interactive animations with states that respond to the user are easy to build in [Rive](/tool/rive/), and [Codrops](/tool/codrops/) breaks down specific effects with code.

![Rive: state-machine animations for the web and apps](shot:rive)

## What about Cyberpunk 2

According to CD Projekt, 199 people were working on Cyberpunk 2 as of 31 October 2026. The game hasn't entered full production, there's no release date, and the studio's main project now is The Witcher 4. So Cyberpunk 2's interface is a long way off, and the 2077 screens on Interface In Game remain the best textbook for that world.

Interface In Game has no GTA VI page yet. When it does, we'll see who was right in August: in finished games, the interface often looks different from the trailer.

More examples of games solving interface problems are in [Laws of UX in video games](/blog/ux-laws-in-games/) and the [Inspiration](/category/inspiration/) category.
