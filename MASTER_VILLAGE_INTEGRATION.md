Build 27: illustrated village in the full RPG

The root RPG loads master-village.js before boot, uses the master illustration with a separately traced RPG floor mask, retains the existing RPG sprite actor, HUD, inventory, progression, quests, dialogues and battles. /classic/ is byte-identical. /village/ remains the map study.

New floor mask routes are reproducible with python3 qa/build-master-mask.py (Pillow). Real RPG movement/save/combat tests: node qa/master-rpg.cjs. The unchanged old RPG save key remains math-quest-willowmere-v3. Classic world coordinates stay in their original fields; illustratedVillage is an additive position field.

All eleven POI targets and their walking routes are tested. The map does not permit walking through the river. Swim-bank registration for this new illustration, improved actor animation and more detailed foreground masks remain future work. Baked illustration lighting cannot be dynamically relit; existing weather particles remain available.
