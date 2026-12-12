// Voice direction: the same narration lines as the films, with ElevenLabs audio tags
// (square brackets) that steer the delivery. Tags are performed, not spoken, and never
// appear in the captions. voice.mjs checks that each entry, with its tags removed,
// still equals the film's line, so the two cannot drift apart.
//
// Films without an entry are read plainly, at a higher stability.

export const DIRECTION = {
  // Empty on purpose. David reviewed tagged narration on 2026-12-11 and asked for a plain,
  // steady read with no tags in every film. To direct a line again, add it like this:
  //   stay: { "intro-1": "[warmly] Sophie and I have two apartments. ..." },
};
