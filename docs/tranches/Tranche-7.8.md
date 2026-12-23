# TRANCHE 7.8 — Leveling, Perks & Tarot Faculties

## Goal
Add XP/level progression (levels grant Editorial Calibrations + Perk Points), double-edged Perks (boon + detractor) linked to the 7 Faculties, effective Faculty values (base + perk mods) used by Dialectic checks, and a Tarot-card-esque Faculty presentation in Consierge64 (7th tab TAROT) with a PerkSelectionPanel.

## 1. Experience & Perks modules
- XP_REWARDS: clue 10, recipe 10, encounter 15, puzzle 10, boss 25, finale 30.
- LEVEL_THRESHOLDS: [0, 60, 140, 250, 400].
- 7 perks (one per faculty) each +1 boon effective faculty / -1 detractor effective other faculty (as listed in prompt).
- TAROT_META arcana numerals/names/gang/turf per faculty.

## 2. GameState
- experience, level, perkPoints, perks.
- addExperience -> level ups grant +1 calibration and +1 perkPoint; events experienceChanged, levelUp.
- addPerk validates/spends perkPoints; events perkSelected.
- getFacultyModifiers, getEffectiveFaculty (clamp 0..4), getEffectiveFaculties.
- Snapshot/restore includes new fields.

## 3. Dialectic
- resolveTake uses getEffectiveFaculty when available; no-perk behaviour identical.

## 4. UI
- Consierge64 7th tab TAROT (after STATUS; keys 1-6 preserved, key 7 TAROT), 7 Tarot cards showing arcana/gang/turf/effective pips/bias/perk boon+detractor; SPEND PERK POINT button opens PerkSelectionPanel; STATUS adds LEVEL/XP/PERK POINTS line.
- PerkSelectionPanel modal for choosing unowned perk; shows boon/detractor; handles 0 points.

## 5. XP hooks
- Live events in main.js (clueDiscovered, clueLinked, puzzleSolved, encounterResolved success, stage 3 boss, stage 4 finale); guard against double-award on restore.

## 6. Tests & verification
- Experience/Perks/Dialectic effective faculty/PerkSelectionPanel/Consierge64 TAROT/SaveSystem round-trip.
- All 373 existing tests green (minimal documented adjustments); lint 0.
- CHANGESET — Tranche 7.8; commit: feat: tranche 7.8 leveling perks and tarot faculties

## Out of scope
- Accusation rework & variants (7.9), generative dialogue/daemon (7.10/7.11), visual polish, assets, audio.
