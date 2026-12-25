/** Ton de chaque réplique de campagne, « mission.dialogue » → un ton par voix. Court : le guide du TTS demande trois ou quatre mots. */
export const SCENE_MOODS: Readonly<Record<string, readonly string[]>> = {
  'm01.intro': ['welcoming, slightly embarrassed'], 'm01.guild': ['proud, confiding'], 'm01.flag': ['delighted, conspiratorial'], 'm01.blot': ['baffled, alarmed'], 'm01.outro': ['triumphant, then uneasy'],
  'm02.intro': ['amused, ceremonious', 'offended, frightened'], 'm02.depart': ['resigned, shaky'], 'm02.ambush1': ['panicked, indignant'], 'm02.ambush2': ['shrieking, outraged'], 'm02.outro': ['breathless, proud, then hushed', 'suddenly guilty, evasive'],
  'm03.intro': ['embarrassed, flustered', 'icily polite'], 'm03.knight': ['alarmed, urgent'], 'm03.knight_falls': ['weary, reproachful'], 'm03.outro': ['defeated, sincere', 'astonished, then fussy'],
  'm04.intro': ['grave, melancholic'], 'm04.wave2': ['tense, disdainful'], 'm04.scribe': ['cutting, bureaucratic, slow'], 'm04.last': ['urgent, imploring'], 'm04.outro': ['relieved, mocking', 'vexed, threatening, quiet'],
  'm05.intro': ['mysterious, condescending', 'proud, quarrelsome'], 'm05.seal1': ['satisfied, dreamy'], 'm05.rival': ['gloating, laughing'], 'm05.taunt': ['mocking, detached'], 'm05.outro': ['reluctant, dignified', 'jovial, blunt'],
  'm06.intro': ['worldly, amused', 'proud as an author'], 'm06.lead': ['dismayed, pedantic'], 'm06.behind': ['gloating, cheerful'], 'm06.ink': ['cold, bitter, smiling'], 'm06.outro': ['quiet, thoughtful', 'solemn, decided', 'rousing, warm'],
  'm07.intro': ['worried, hurried'], 'm07.post3': ['proud, warning'], 'm07.sneeze': ['shouting, amazed'], 'm07.half': ['moved, then stern'], 'm07.outro': ['satisfied, fatherly', 'grateful, trembling'],
  'm08.intro': ['eager, sizing up', 'haughty, cutting'], 'm08.tower1': ['jubilant'], 'm08.towers': ['incredulous, almost touched, then curt'], 'm08.outro': ['commanding, then frightened whisper', 'stunned, low voice'],
  'm09.intro': ['whispering, conspiratorial'], 'm09.spotted': ['listening, then outraged'], 'm09.grabbed': ['running, breathless, thrilled'], 'm09.lost': ['icy, fastidious'], 'm09.outro': ['sheepish, then grave', 'offended, then resolute'],
  'm10.intro': ['like a job advertisement'], 'm10.first': ['deadpan, pleased'], 'm10.assault2': ['calm, ominous'], 'm10.assault3': ['desperate, frightened', 'imperturbable, almost kind'], 'm10.outro': ['ashamed, very quiet, sincere', 'gentle, sober'],
  'm11.intro': ['formal, reading a contract', 'hesitant, then brave'], 'm11.well1': ['overjoyed'], 'm11.well2': ['precise, urgent, helpful'], 'm11.ally': ['panicked, still formal'], 'm11.outro': ['joyful, then worried', 'grave, unhurried'],
  'm12.intro': ['solemn, moved', 'lofty, sublime', 'thunderous, cheerful', 'measured, final'], 'm12.boss': ['tense, humble, pleading at the end'], 'm12.phase2': ['shouting instructions, urgent'], 'm12.phase3': ['shouting, fired up', 'reluctant, determined'], 'm12.outro': ['whispering, wonderstruck, moved', 'solemn, tender, dry'],
  'm12.epilogue': ['sincere, contrite', 'soft, secretly happy', 'warm, generous', 'ceremonious, tender'],
};
