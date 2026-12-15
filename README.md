# fim27
Football Imperium Manager – Web-App

## Social Reward

Das Spiel läuft auch in der Social-Reward-App (Spieleplattform mit der virtuellen Währung SRC).

- `social-reward-sdk.js` ist das Game SDK, unverändert aus `paradoksfinans/social-reward`.
- `social-reward.js` hängt sich nach dem Spielcode an `endMatch`, `endSeason`, `xOwned`, `xCard` und `ACT.xTog`.
- Wird das Spiel direkt geöffnet (Browser, PWA), ist die Plattform aus und alles läuft wie bisher.
- In der Plattform meldet das Spiel Siege (`match_win`), abgeschlossene Saisons (`season_complete`) und Titel (`trophy`). Wie viele SRC es dafür gibt, legt der Server fest (Admin → Spiele → Belohnungsregeln). Jede Meldung hat einen festen Schlüssel pro Karriere, damit nichts doppelt gutgeschrieben wird.
- Die Zahl der Titel geht an die Rangliste der Plattform.
- Die Erweiterungen „Volle Ligen“ (`fim_full_leagues`) und „30 Ligen“ (`fim_30_leagues`) werden in der Plattform einmal mit SRC freigeschaltet. Außerhalb der Plattform bleibt der Testschalter.
