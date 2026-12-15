// Full 78-card tarot deck with upright and reversed meanings.
const MAJOR = [
  ["The Fool", "☉", "new beginnings, leap of faith, innocence, free spirit", "Step off the edge with trust. A fresh path opens; curiosity is your guide.", "Recklessness, hesitation, or fear holding you back from a beginning that wants to happen."],
  ["The Magician", "✦", "willpower, manifestation, skill, focus", "You have every tool you need. Root your intention and act — as above, so below.", "Scattered energy, manipulation, or talent left untapped. Re-align will with purpose."],
  ["The High Priestess", "☾", "intuition, mystery, inner knowing, the veil", "Hecate's own card. Go quiet and listen; the answer is already within you.", "Ignoring intuition, secrets surfacing, or disconnection from your inner voice."],
  ["The Empress", "♀", "abundance, fertility, nature, nurturing", "Lush growth and creative fertility. Tend what you love and it flourishes.", "Creative block, over-giving, or neglecting your own care and growth."],
  ["The Emperor", "♈", "structure, authority, stability, boundaries", "Build the container. Clear structure lets your vision stand strong.", "Rigidity, control issues, or a lack of discipline and foundation."],
  ["The Hierophant", "⚷", "tradition, teaching, ritual, belonging", "Wisdom from lineage and practice. Ritual and teachers support you now.", "Breaking from convention; questioning rules that no longer fit your path."],
  ["The Lovers", "⚭", "union, alignment, choice, values", "A heart-aligned choice. Choose what honors your deepest values.", "Misalignment, imbalance in relationship, or avoiding a meaningful choice."],
  ["The Chariot", "⛬", "determination, victory, direction, momentum", "Harness opposing forces and drive forward. Victory through focus.", "Lack of direction, scattered momentum, or forcing what needs steering."],
  ["Strength", "∞", "courage, compassion, inner power, gentleness", "Quiet courage tames the wild. Lead with a soft, unshakable heart.", "Self-doubt, low energy, or raw emotion overpowering your center."],
  ["The Hermit", "✧", "solitude, inner guidance, the lantern, reflection", "Withdraw to the inner grove. Your lantern lights the next step.", "Isolation, loneliness, or refusing the inward journey you need."],
  ["Wheel of Fortune", "⊗", "cycles, fate, turning point, luck", "The great wheel turns in your favor. Ride the cycle; change is here.", "Resisting change, a downturn in the cycle, or feeling out of control."],
  ["Justice", "⚖", "truth, fairness, cause and effect, clarity", "Truth and balance. What you sow returns; act with integrity.", "Unfairness, dishonesty, or avoiding accountability."],
  ["The Hanged Man", "⊥", "surrender, pause, new perspective, letting go", "Hang upside down from the World Tree like Odin. Pause, surrender, see anew.", "Stalling, resisting a needed pause, or sacrifice without purpose."],
  ["Death", "♱", "endings, transformation, transition, release", "Compost the old so the new can root. A sacred ending clears the ground.", "Clinging to what is over; resisting the transformation already underway."],
  ["Temperance", "▽", "balance, patience, alchemy, moderation", "Blend the elements slowly. Patience is the alchemy that heals.", "Excess, imbalance, or haste disturbing the mix."],
  ["The Devil", "⛧", "attachment, shadow, temptation, bondage", "Look at the chains — they are looser than they seem. Face the shadow.", "Breaking free, reclaiming power, releasing an unhealthy attachment."],
  ["The Tower", "⚡", "upheaval, revelation, sudden change, awakening", "Lightning clears false structures. What falls was not built on truth.", "Avoiding necessary collapse, or a disruption that is gentler than feared."],
  ["The Star", "★", "hope, renewal, healing, inspiration", "After the storm, the waters of hope. You are guided and renewed.", "Discouragement, lost faith, or disconnection from your light."],
  ["The Moon", "☽", "illusion, dreams, the unconscious, the crossroads at night", "Hecate walks this road with torches. Trust instinct through the uncertain dark.", "Confusion lifting, fears released, or truths emerging from shadow."],
  ["The Sun", "☀", "joy, success, vitality, visibility", "Radiant yes. Be seen, be warm, be fully yourself.", "Temporary clouds, dimmed joy, or holding back your shine."],
  ["Judgement", "♆", "awakening, calling, rebirth, reckoning", "Answer the call. Rise into who you are becoming.", "Self-doubt, ignoring the call, or harsh self-judgment."],
  ["The World", "⊕", "completion, wholeness, integration, the cosmic tree", "A cycle is complete. Roots, trunk and crown are whole — celebrate.", "Unfinished business, delays, or seeking closure before moving on."]
];

const SUITS = {
  Wands:     { element: "Fire",  symbol: "🜂", domain: "passion, creativity, action" },
  Cups:      { element: "Water", symbol: "🜄", domain: "emotion, love, intuition" },
  Swords:    { element: "Air",   symbol: "🜁", domain: "mind, truth, communication" },
  Pentacles: { element: "Earth", symbol: "🜃", domain: "body, money, home, the material" }
};

const RANKS = ["Ace","Two","Three","Four","Five","Six","Seven","Eight","Nine","Ten","Page","Knight","Queen","King"];

// [keywords, upright, reversed] per suit per rank
const MINOR = {
  Wands: [
    ["spark, inspiration, potential", "A burst of creative fire. Say yes to the new idea.", "Delays, lack of direction, a spark not yet caught."],
    ["planning, decisions, horizons", "You hold the world in your hand; plan your next move.", "Fear of the unknown, poor planning, playing it safe."],
    ["expansion, foresight, progress", "Ships are coming in. Your efforts are expanding outward.", "Obstacles, delays, or limited vision."],
    ["celebration, home, harmony", "A joyful milestone. Celebrate with your community.", "Instability at home, or celebration postponed."],
    ["conflict, competition, friction", "Clashing energies. Healthy competition sharpens you.", "Avoiding conflict, or tension finally resolving."],
    ["victory, recognition, confidence", "Public recognition. Ride proudly — you've earned it.", "Ego, fear of failure, or recognition delayed."],
    ["defense, perseverance, standing ground", "Hold your ground. Defend what matters.", "Overwhelm, giving up, or feeling attacked."],
    ["speed, movement, swift news", "Things move fast now. Messages arrive quickly.", "Delays, frustration, or scattered energy."],
    ["resilience, persistence, last stand", "Battle-worn but standing. One more push.", "Exhaustion, paranoia, or refusing to rest."],
    ["burden, responsibility, overload", "Carrying too much. Set some down.", "Releasing burdens, delegating, or collapse from overload."],
    ["enthusiasm, exploration, free spirit", "Curious fire. Explore a new passion.", "Hasty ideas, lack of follow-through."],
    ["energy, adventure, impulsiveness", "Bold action. Charge toward your desire.", "Recklessness, haste, or scattered pursuits."],
    ["confidence, charisma, warmth", "Magnetic, sunny, self-assured. Own your fire.", "Jealousy, insecurity, or dimming yourself."],
    ["vision, leadership, entrepreneurship", "A visionary leader. Create the path others follow.", "Impulsiveness, overbearing, or unmet vision."]
  ],
  Cups: [
    ["love, new feelings, overflowing heart", "The heart overflows. New love or emotional renewal.", "Blocked emotions, emptiness, or self-love needed."],
    ["partnership, connection, mutual attraction", "A meaningful bond. Two hearts meet.", "Imbalance, disconnection, or a broken bond."],
    ["friendship, celebration, community", "Joy among friends. Gather your circle.", "Overindulgence, gossip, or isolation."],
    ["contemplation, apathy, reevaluation", "Something is offered — are you noticing?", "Renewed motivation, seizing the opportunity."],
    ["loss, grief, regret", "Mourning what spilled. Two cups still stand.", "Acceptance, moving on, forgiveness."],
    ["nostalgia, innocence, memories", "Sweet memories and inner-child joy.", "Stuck in the past, or leaving childhood patterns."],
    ["fantasy, choices, illusion", "Many dreams; choose wisely and ground them.", "Clarity, decisiveness, or illusion fading."],
    ["walking away, seeking deeper meaning", "Leave what no longer fulfills you.", "Fear of leaving, aimless drifting."],
    ["contentment, wishes fulfilled", "The wish card. Satisfaction is yours.", "Smugness, materialism, or unmet wishes."],
    ["harmony, family, emotional fulfillment", "A rainbow of belonging and lasting joy.", "Disharmony, misaligned values at home."],
    ["intuition, creative messages, curiosity", "A gentle, dreamy message from the heart.", "Emotional immaturity, creative block."],
    ["romance, charm, following the heart", "An offer of the heart arrives.", "Moodiness, unrealistic romance."],
    ["compassion, intuition, emotional depth", "Deeply intuitive and nurturing. Trust what you feel.", "Martyrdom, emotional overwhelm, poor boundaries."],
    ["emotional balance, diplomacy, calm", "Calm waters in a storm. Steady wisdom.", "Volatility, repressed feelings, manipulation."]
  ],
  Swords: [
    ["clarity, breakthrough, truth", "A sharp new insight cuts through confusion.", "Confusion, unclear message, or misused words."],
    ["indecision, stalemate, blocked emotions", "A choice avoided. Remove the blindfold.", "Information overload, or the stalemate breaks."],
    ["heartbreak, grief, painful truth", "A painful truth pierces — and begins healing.", "Recovery, releasing pain, forgiveness."],
    ["rest, recovery, contemplation", "Sacred rest. Restore before the next move.", "Restlessness, burnout, forced pause."],
    ["conflict, winning at a cost", "A hollow victory. Is the fight worth it?", "Reconciliation, making amends."],
    ["transition, moving on, calmer waters", "Crossing toward calmer shores.", "Resisting transition, unfinished business."],
    ["strategy, stealth, deception", "Be strategic — or watch for trickery.", "Coming clean, conscience, being caught."],
    ["restriction, self-imprisonment, fear", "The bindings are loose; you can walk free.", "Release, new perspective, freedom."],
    ["anxiety, worry, sleepless nights", "Night fears loom larger than reality.", "Hope returning, reaching out for help."],
    ["ending, rock bottom, release", "The worst is over. Dawn follows.", "Recovery, regeneration, resisting the end."],
    ["curiosity, new ideas, vigilance", "A sharp, curious mind. Ask questions.", "Gossip, all talk and no action."],
    ["ambition, fast thinking, drive", "Charge forward with conviction.", "Impulsiveness, burnout, scattered aims."],
    ["clear boundaries, independence, honesty", "Truth spoken with clarity and grace.", "Coldness, bitterness, harsh words."],
    ["intellect, authority, truth", "Clear-headed authority and fair judgment.", "Misused power, manipulation, cruelty."]
  ],
  Pentacles: [
    ["opportunity, prosperity, a seed planted", "A golden seed. A real-world opportunity begins.", "Missed chance, poor planning, scarcity mindset."],
    ["balance, adaptability, juggling", "Juggle gracefully; flexibility keeps it flowing.", "Overcommitment, disorganization."],
    ["teamwork, craft, collaboration", "Skilled work recognized. Build together.", "Disharmony, working alone, sloppy work."],
    ["security, saving, holding tight", "Stable ground — but don't grip too hard.", "Greed, or letting go of control."],
    ["hardship, scarcity, feeling left out", "Hard times; help is near if you look.", "Recovery, help received, improving finances."],
    ["generosity, giving and receiving", "Abundance flows both ways. Share and receive.", "Strings attached, debt, one-sided giving."],
    ["patience, long-term vision, harvest awaits", "Your garden is growing. Be patient.", "Impatience, poor returns, rethinking investment."],
    ["mastery, diligence, skill building", "Dedicated practice builds mastery.", "Perfectionism, lack of focus, uninspired work."],
    ["abundance, self-sufficiency, luxury", "Your own lush garden. Enjoy the fruits.", "Overwork, financial setback, hustle culture."],
    ["legacy, wealth, family roots", "Lasting abundance and deep roots.", "Family conflict, financial loss, broken legacy."],
    ["ambition, study, new venture", "A diligent student of a new craft.", "Lack of progress, procrastination."],
    ["routine, reliability, hard work", "Slow and steady wins.", "Stagnation, boredom, laziness."],
    ["nurturing, practical, earth mother", "Grounded abundance. Care for body, home and craft.", "Self-neglect, work-home imbalance."],
    ["wealth, security, discipline", "The steady earth king. Prosperity through wisdom.", "Greed, stubbornness, materialism."]
  ]
};

const DECK = [];
MAJOR.forEach(([name, glyph, keywords, upright, reversed], i) => {
  DECK.push({ id: `M${i}`, name, arcana: "Major", number: i, glyph, keywords, upright, reversed });
});
Object.entries(MINOR).forEach(([suit, cards]) => {
  cards.forEach(([keywords, upright, reversed], i) => {
    DECK.push({
      id: `${suit[0]}${i}`, name: `${RANKS[i]} of ${suit}`, arcana: "Minor",
      suit, rank: RANKS[i], number: i + 1, glyph: SUITS[suit].symbol,
      keywords, upright, reversed
    });
  });
});

const SPREADS = {
  single:   { name: "One Card · Daily Torch", positions: ["The message"] },
  three:    { name: "Past · Present · Future", positions: ["Past", "Present", "Future"] },
  triple:   { name: "Hecate's Triple Moon", positions: ["Maiden — the spark", "Mother — what to nurture", "Crone — the wisdom"] },
  crossroads: { name: "Hecate's Crossroads", positions: ["Where you stand", "The left road", "The right road", "Hecate's torch — the key"] },
  grove:    { name: "The Grove (5 cards, roots to crown)", positions: ["Roots — where this comes from", "Trunk — where you stand now", "Left branch — what to release", "Right branch — what is growing", "Crown — the trees' guidance"] },
  tree:     { name: "Tree of Life (10 Sephiroth)", positions: [
    "Kether — Crown: highest purpose", "Chokmah — Wisdom: the spark", "Binah — Understanding: the form",
    "Chesed — Mercy: what expands", "Geburah — Severity: what to cut", "Tiphareth — Beauty: the heart",
    "Netzach — Victory: desire & feeling", "Hod — Splendor: the mind", "Yesod — Foundation: dreams & the unseen",
    "Malkuth — Kingdom: the outcome in the world"
  ]}
};
