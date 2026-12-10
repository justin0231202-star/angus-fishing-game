-- Existing living branch summons keep their identity and HP; defeated summons stay defeated.
UPDATE room_fish SET data=json_remove(data,'$.expires') WHERE gone=0 AND json_extract(data,'$.summoned')=1;
